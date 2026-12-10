'use strict';
// ---------------------------------------------------------------------------
// «Explicar este análisis» en VIDEO con voz (Daniel, 2026-12-10, pieza 2.3 de la maqueta aprobada «Sí a las recomendaciones»).
// Arma un .mp4 de 1920×1080 a partir de las MISMAS láminas del PowerPoint (analysisPptx.buildScenes): cada lámina se dibuja con sharp, su guion (las notas del orador) se parte en trozos cortos,
// cada trozo se lee con la voz elegida (voiceTts.js, con el mismo caché en disco) y se muestra como subtítulo abajo; ffmpeg pega cada trozo (imagen + audio) y al final los une.
//   · Corre en SEGUNDO PLANO, un trabajo a la vez en todo el servidor (dibujar y codificar gasta mucho procesador): quien lo pide sigue trabajando y recibe un aviso en la campana al terminar.
//   · Sin voz (no hay proveedor, o el idioma no tiene voces) sale igual, con subtítulos y el tiempo de lectura de cada trozo: nunca se ofrece una voz que no suena.
//   · Si el servidor no tiene ffmpeg o no puede dibujar texto (explainFonts.canary), el video simplemente NO se ofrece.
//   · El archivo queda en la carpeta `explain` del disco y se borra a los 14 días; al arrancar, los trabajos que se quedaron a medias se marcan como interrumpidos.
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const explainFonts = require('./explainFonts');
const draw = require('./explainDraw');

const W_PX = 1920;
const H_PX = 1080;
const SCENE_W = 1728; // la lámina va al 90 %, centrada; la franja de abajo es de los subtítulos
const SCENE_H = 972;
const SCENE_X = 96;
const FPS = 15;
const PAUSE_AFTER_S = 0.45; // silencio al terminar cada trozo
const MAX_CHUNK_CHARS = 170; // lo que cabe en dos renglones de subtítulo
const READ_WORDS_PER_S = 2.6; // sin voz: ~155 palabras por minuto
const RETENTION_DAYS = 14;
const SWEEP_EVERY_MS = 6 * 60 * 60 * 1000;
const MAX_QUEUE = 12;
const FFMPEG_TIMEOUT_MS = 180000;

// ---------- ffmpeg ----------
let ffmpegCache; // undefined = no se ha buscado; null = no hay
function ffmpegBin() {
    if (ffmpegCache !== undefined) return ffmpegCache;
    const candidates = [];
    if (process.env.FFMPEG_PATH) candidates.push(process.env.FFMPEG_PATH);
    try { const p = require('ffmpeg-static'); if (p) candidates.push(p); } catch { /* el paquete no está instalado */ }
    ffmpegCache = candidates.find((p) => { try { return fs.existsSync(p); } catch { return false; } }) || null;
    return ffmpegCache;
}
function run(bin, args, { timeoutMs = FFMPEG_TIMEOUT_MS } = {}) {
    return new Promise((resolve, reject) => {
        const child = spawn(bin, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
        let stderr = '';
        child.stderr.on('data', (d) => { if (stderr.length < 8000) stderr += d.toString(); });
        const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('ffmpeg took too long')); }, timeoutMs);
        child.on('error', (err) => { clearTimeout(timer); reject(err); });
        child.on('close', (code) => { clearTimeout(timer); resolve({ code, stderr }); });
    });
}
// Duración de un archivo (segundos), leída de lo que ffmpeg imprime al abrirlo.
async function probeSeconds(bin, file) {
    const { stderr } = await run(bin, ['-hide_banner', '-i', file], { timeoutMs: 30000 }).catch(() => ({ stderr: '' }));
    const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr);
    return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
}

// ---------- el guion: de las notas de cada lámina a trozos para leer y subtitular ----------
function splitLong(sentence, max) {
    const out = [];
    let rest = sentence.trim();
    while (rest.length > max) {
        let cut = Math.max(rest.lastIndexOf(', ', max), rest.lastIndexOf(' ', max));
        if (cut < max * 0.4) cut = rest.indexOf(' ', max);
        if (cut <= 0) cut = max;
        out.push(rest.slice(0, cut + (rest[cut] === ',' ? 1 : 0)).trim());
        rest = rest.slice(cut + 1).trim();
    }
    if (rest) out.push(rest);
    return out;
}
function chunkNarration(raw, max = MAX_CHUNK_CHARS) {
    const text = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
    if (!text) return [];
    const sentences = text.split(/(?<=[.!?;:…])\s+/).flatMap((s) => splitLong(s, max));
    const chunks = [];
    let cur = '';
    sentences.forEach((s) => {
        if (cur && cur.length + 1 + s.length > max) { chunks.push(cur); cur = s; } else cur = cur ? `${cur} ${s}` : s;
    });
    if (cur) chunks.push(cur);
    return chunks;
}
const readSeconds = (text) => Math.max(2.2, String(text).split(/\s+/).filter(Boolean).length / READ_WORDS_PER_S + 0.5);

// ---------- los cuadros ----------
// La lámina (como en el PowerPoint) al 90 % arriba y, abajo, la franja con el subtítulo.
async function sceneBuffer(sharp, scene) {
    const svg = await draw.toSvg(scene.prims, scene.bg);
    return sharp(Buffer.from(svg)).resize(SCENE_W, SCENE_H).png().toBuffer();
}
async function writeFrame(sharp, sceneBuf, subtitle, outFile) {
    const strip = [draw.rect(0, 0, draw.W, draw.H, { fill: draw.C.plum })];
    if (subtitle) strip.push(draw.text(0.7, 6.78, draw.W - 1.4, 0.66, [subtitle], { size: 17, color: draw.C.white, align: 'center', valign: 'middle', lh: 1.12 }));
    const base = Buffer.from(await draw.toSvg(strip, draw.C.plum));
    await sharp(base).composite([{ input: sceneBuf, left: SCENE_X, top: 0 }]).png({ compressionLevel: 3 }).toFile(outFile);
}

// ---------- el servicio ----------
// deps: { dir, updateJob(id, patch), getJob(id), notify({ userId, payload }), voice (voiceTts.createVoiceService), allJobIds(), interrupted?() , listExpired(days), deleteJob(id), log? }
function createExplainVideoService(deps) {
    const log = deps.log || ((...a) => console.log('[explain-video]', ...a));
    const queue = [];
    const cancelled = new Set();
    let running = null;
    let sweepTimer = null;

    const jobFile = (id) => path.join(deps.dir, `${id}.mp4`);
    const workDir = (id) => path.join(deps.dir, `work-${id}`);
    const rmQuiet = (p) => { try { fs.rmSync(p, { recursive: true, force: true }); } catch { /* sin borrar */ } };

    // ¿Se puede armar un video en este servidor? (ffmpeg y texto) — se calcula una vez.
    let availability = null;
    async function available() {
        if (availability) return availability;
        availability = (async () => {
            const bin = ffmpegBin();
            if (!bin) return { ok: false, reason: 'no-ffmpeg' };
            if (!(await explainFonts.canary())) return { ok: false, reason: 'no-fonts' };
            return { ok: true, reason: '' };
        })();
        return availability;
    }
    // Para la ventana: si hay video y si hay voces en ese idioma.
    async function status(lang) {
        const av = await available();
        const v = deps.voice ? deps.voice.status(lang === 'en' ? 'en' : 'es') : { available: false, voices: [] };
        return { available: av.ok, reason: av.reason, voice: { available: !!v.available, voices: v.available ? v.voices : [] }, retentionDays: RETENTION_DAYS };
    }

    function finishError(job, code, userId) {
        deps.updateJob(job.id, { status: 'error', errorCode: code, step: '', finishedAt: new Date().toISOString().slice(0, 19).replace('T', ' ') });
        deps.notify({ userId, payload: { jobId: job.id, analysisId: job.analysisId, name: job.analysisName, mode: job.mode, event: 'error', errorCode: code } });
    }

    async function process(item) {
        const sharp = require('sharp');
        const bin = ffmpegBin();
        const job = deps.getJob(item.jobId);
        if (!job) return; // lo borraron antes de empezar
        deps.updateJob(job.id, { status: 'running', progress: 2, step: 'render', startedAt: new Date().toISOString().slice(0, 19).replace('T', ' ') });
        const dir = workDir(job.id);
        rmQuiet(dir);
        fs.mkdirSync(dir, { recursive: true });
        try {
            // el plan: cada lámina trae su guion; cada trozo del guion será un pedazo del video
            const plan = [];
            item.scenes.forEach((scene, si) => {
                const parts = chunkNarration(scene.notes);
                (parts.length ? parts : ['']).forEach((text) => plan.push({ si, text }));
            });
            const voiceOn = !!(item.voiceId && deps.voice && deps.voice.provider() && deps.voice.voicesFor(item.lang).some((v) => v.id === item.voiceId));
            const sceneBufs = new Map();
            const segments = [];
            for (let i = 0; i < plan.length; i += 1) {
                if (cancelled.has(job.id) || !deps.getJob(job.id)) throw Object.assign(new Error('cancelled'), { code: 'CANCELLED' });
                const { si, text } = plan[i];
                if (!sceneBufs.has(si)) sceneBufs.set(si, await sceneBuffer(sharp, item.scenes[si]));
                const frame = path.join(dir, `f${String(i).padStart(3, '0')}.png`);
                await writeFrame(sharp, sceneBufs.get(si), text, frame);
                const seg = path.join(dir, `s${String(i).padStart(3, '0')}.mp4`);
                const common = ['-y', '-hide_banner', '-loglevel', 'error', '-threads', '2', '-loop', '1', '-framerate', String(FPS), '-i', frame];
                const codecs = ['-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-g', String(FPS * 2), '-c:a', 'aac', '-b:a', '96k', '-ac', '1', '-ar', '24000', '-movflags', '+faststart'];
                let args;
                if (voiceOn && text) {
                    const out = await deps.voice.speak({ text, voiceId: item.voiceId, lang: item.lang, who: { userId: item.userId, clientId: item.clientId } });
                    const audio = path.join(dir, `a${String(i).padStart(3, '0')}${out.mime === 'audio/wav' ? '.wav' : '.mp3'}`);
                    fs.writeFileSync(audio, out.buffer);
                    args = [...common, '-i', audio, '-af', `aresample=24000,apad=pad_dur=${PAUSE_AFTER_S}`, ...codecs, '-shortest', seg];
                } else {
                    args = [...common, '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', ...codecs, '-t', readSeconds(text).toFixed(2), seg];
                }
                const r = await run(bin, args);
                if (r.code !== 0 || !fs.existsSync(seg)) throw Object.assign(new Error(`ffmpeg segment failed: ${r.stderr.slice(-300)}`), { code: 'EXPLAIN_VIDEO_FAILED' });
                segments.push(seg);
                deps.updateJob(job.id, { progress: Math.min(94, 3 + Math.floor(((i + 1) / plan.length) * 91)), step: 'render' });
            }
            deps.updateJob(job.id, { progress: 95, step: 'join' });
            const list = path.join(dir, 'list.txt');
            fs.writeFileSync(list, segments.map((s) => `file '${s.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');
            const out = path.join(dir, 'final.mp4');
            const r = await run(bin, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', out]);
            if (r.code !== 0 || !fs.existsSync(out)) throw Object.assign(new Error(`ffmpeg concat failed: ${r.stderr.slice(-300)}`), { code: 'EXPLAIN_VIDEO_FAILED' });
            if (cancelled.has(job.id) || !deps.getJob(job.id)) throw Object.assign(new Error('cancelled'), { code: 'CANCELLED' });
            fs.mkdirSync(deps.dir, { recursive: true });
            fs.renameSync(out, jobFile(job.id));
            const seconds = await probeSeconds(bin, jobFile(job.id));
            const bytes = fs.statSync(jobFile(job.id)).size;
            deps.updateJob(job.id, { status: 'done', progress: 100, step: '', bytes, seconds, finishedAt: new Date().toISOString().slice(0, 19).replace('T', ' ') });
            deps.notify({ userId: item.userId, payload: { jobId: job.id, analysisId: job.analysisId, name: job.analysisName, mode: job.mode, event: 'done', seconds, bytes } });
        } catch (err) {
            if ((err && err.code === 'CANCELLED') || !deps.getJob(job.id)) { deps.deleteJob(job.id); rmQuiet(jobFile(job.id)); return; } // lo cancelaron o lo borraron: no hay a quién avisar
            let code = 'EXPLAIN_VIDEO_FAILED';
            if (err && err.code === 'VOICE_LIMIT') code = 'EXPLAIN_VIDEO_VOICE_LIMIT';
            else if (err && (err.code === 'VOICE_FAILED' || err.code === 'VOICE_UNAVAILABLE')) code = 'EXPLAIN_VIDEO_VOICE';
            log(`el trabajo ${job.id} falló:`, err && err.message);
            finishError(job, code, item.userId);
        } finally {
            rmQuiet(dir);
        }
    }

    async function pump() {
        if (running || !queue.length) return;
        const item = queue.shift();
        running = item.jobId;
        try { await process(item); } catch (err) { log('error inesperado:', err && err.message); } finally { running = null; cancelled.delete(item.jobId); setImmediate(pump); }
    }

    // item = { jobId, userId, clientId, scenes, lang, voiceId }. Devuelve false si la cola está llena.
    function enqueue(item) {
        if (queue.length >= MAX_QUEUE) return false;
        queue.push(item);
        setImmediate(pump);
        return true;
    }
    // Cancelar o borrar un trabajo: si está en la cola se saca; si va corriendo, se avisa y termina en el siguiente paso.
    function cancel(jobId) {
        const at = queue.findIndex((q) => q.jobId === jobId);
        if (at >= 0) queue.splice(at, 1);
        else if (running === jobId) cancelled.add(jobId);
    }
    const isActive = (jobId) => running === jobId || queue.some((q) => q.jobId === jobId);
    const filePath = (jobId) => jobFile(jobId);

    // Al arrancar y cada 6 horas: borrar lo viejo y lo huérfano; lo que se quedó «en curso» por un reinicio se marca interrumpido.
    function sweep() {
        try {
            fs.mkdirSync(deps.dir, { recursive: true });
            deps.listExpired(RETENTION_DAYS).forEach((j) => { rmQuiet(jobFile(j.id)); deps.deleteJob(j.id); });
            const known = new Set(deps.allJobIds().map(String));
            fs.readdirSync(deps.dir).forEach((name) => {
                if (name.startsWith('work-') && !(running && name === `work-${running}`)) rmQuiet(path.join(deps.dir, name));
                else { const m = /^(\d+)\.mp4$/.exec(name); if (m && !known.has(m[1])) rmQuiet(path.join(deps.dir, name)); }
            });
        } catch (err) { log('limpieza:', err && err.message); }
    }
    function start() {
        try {
            (deps.interrupted ? deps.interrupted() : []).forEach((job) => deps.notify({ userId: job.userId, payload: { jobId: job.id, analysisId: job.analysisId, name: job.analysisName, mode: job.mode, event: 'error', errorCode: 'EXPLAIN_VIDEO_INTERRUPTED' } }));
        } catch (err) { log('interrumpidos:', err && err.message); }
        sweep();
        if (!sweepTimer) { sweepTimer = setInterval(sweep, SWEEP_EVERY_MS); if (sweepTimer.unref) sweepTimer.unref(); }
    }

    return { available, status, enqueue, cancel, isActive, filePath, start, sweep, queueLength: () => queue.length, RETENTION_DAYS };
}

module.exports = { createExplainVideoService, chunkNarration, readSeconds, ffmpegBin, MAX_QUEUE };
