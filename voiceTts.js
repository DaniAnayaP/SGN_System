// ---------------------------------------------------------------------------
// «Voz en los recorridos» (Daniel, 2026-12-10, maqueta «Explicar todo el sistema, con voz»: «a los recorridos agregarles voz, y selección de cuál de las 3 escuchar»).
//   · Tres voces neuronales en español: Dalia (mujer, México), Jorge (hombre, México) y Elvira (mujer, España). El inglés se suma después (decisión 7 de la maqueta: primero la Web en español).
//   · El audio se genera UNA vez por (proveedor + voz + texto) y se guarda en el disco del servidor (carpeta `voice` junto a la base); cada burbuja del recorrido pide un clip por bloque de texto
//     (título, «Qué es», cada elemento de la lista, «Ejemplo») para poder resaltar lo que se está diciendo. Lo ya generado no se vuelve a pagar ni a pedir al proveedor.
//   · Proveedor oficial: Azure Speech (REST). Se enciende solo cuando existen AZURE_SPEECH_KEY y AZURE_SPEECH_REGION en el servidor; sin ellas la voz NO aparece en ninguna pantalla (no hay botón que no sirva).
//     La llave la pone Daniel en Railway; este código nunca la guarda ni la manda al navegador.
//   · Solo para pruebas en la computadora de desarrollo: VOICE_TTS_TEST=sapi usa la voz de Windows (Sabina) con distinta velocidad por voz; se ignora en producción y fuera de Windows.
//   · Topes: 900 caracteres por clip y un tope diario de caracteres sintetizados por cliente (VOICE_DAILY_CHARS, 60,000 por omisión). Lo que ya está guardado no cuenta contra el tope.
//   · Cada síntesis nueva deja una fila en voice_audio_log (quién, de qué cliente, cuántos caracteres) por si después se cobra como consumo.
// ---------------------------------------------------------------------------
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const VOICES = [
    { id: 'dalia', name: 'Dalia', gender: 'f', region: 'MX', lang: 'es', locale: 'es-MX', azure: 'es-MX-DaliaNeural', testRate: 0 },
    { id: 'jorge', name: 'Jorge', gender: 'm', region: 'MX', lang: 'es', locale: 'es-MX', azure: 'es-MX-JorgeNeural', testRate: 2 },
    { id: 'elvira', name: 'Elvira', gender: 'f', region: 'ES', lang: 'es', locale: 'es-ES', azure: 'es-ES-ElviraNeural', testRate: -2 },
];
const MAX_CLIP_CHARS = 900;
const DEFAULT_DAILY_CHARS = 60000;
const AZURE_TIMEOUT_MS = 20000;

class VoiceError extends Error {
    constructor(code, status, message) { super(message); this.code = code; this.status = status; }
}

const escapeXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
// Texto limpio para sintetizar: sin caracteres de control, con los espacios y saltos de línea en uno solo.
const cleanText = (raw) => String(raw == null ? '' : raw).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();

// deps: { voiceDir, getAudio(hash), saveAudio(row, who), charsToday(clientId), env?, platform? , fetchImpl? }
function createVoiceService(deps) {
    const env = deps.env || process.env;
    const platform = deps.platform || process.platform;
    const fetchImpl = deps.fetchImpl || (typeof fetch === 'function' ? fetch : null);
    const dailyCap = Math.max(1000, Number(env.VOICE_DAILY_CHARS) || DEFAULT_DAILY_CHARS);
    const inflight = new Map();
    let testScript = null;

    function provider() {
        const key = String(env.AZURE_SPEECH_KEY || '').trim();
        const region = String(env.AZURE_SPEECH_REGION || '').trim().toLowerCase();
        if (key && /^[a-z0-9-]{3,30}$/.test(region)) return 'azure';
        if (env.VOICE_TTS_TEST === 'sapi' && platform === 'win32' && env.NODE_ENV !== 'production') return 'sapi-test';
        return null;
    }
    const voicesFor = (lang) => VOICES.filter((v) => v.lang === lang);
    const publicVoice = (v) => ({ id: v.id, name: v.name, gender: v.gender, region: v.region });

    // ¿Hay voz para este idioma? Si no hay proveedor configurado o no hay voces en ese idioma, no se ofrece nada.
    function status(lang) {
        const list = voicesFor(lang);
        return { available: !!provider() && list.length > 0, voices: list.map(publicVoice) };
    }

    async function synthAzure(voice, text) {
        if (!fetchImpl) throw new VoiceError('VOICE_FAILED', 502, 'fetch is not available.');
        const region = String(env.AZURE_SPEECH_REGION).trim().toLowerCase();
        const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${voice.locale}"><voice name="${voice.azure}">${escapeXml(text)}</voice></speak>`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), AZURE_TIMEOUT_MS);
        try {
            const res = await fetchImpl(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
                method: 'POST',
                headers: {
                    'Ocp-Apim-Subscription-Key': String(env.AZURE_SPEECH_KEY).trim(),
                    'Content-Type': 'application/ssml+xml',
                    'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
                    'User-Agent': 'SGN-voice',
                },
                body: ssml,
                signal: controller.signal,
            });
            if (!res.ok) throw new VoiceError('VOICE_FAILED', 502, `The voice provider answered ${res.status}.`);
            const buffer = Buffer.from(await res.arrayBuffer());
            if (buffer.length < 200) throw new VoiceError('VOICE_FAILED', 502, 'The voice provider returned no audio.');
            return { buffer, mime: 'audio/mpeg', ext: '.mp3' };
        } catch (err) {
            if (err instanceof VoiceError) throw err;
            throw new VoiceError('VOICE_FAILED', 502, err && err.name === 'AbortError' ? 'The voice provider took too long.' : 'The voice provider could not be reached.');
        } finally {
            clearTimeout(timer);
        }
    }

    // Solo pruebas en Windows: la voz Sabina del sistema, con una velocidad distinta por cada voz para poder oír que el cambio de voz funciona.
    function synthSapi(voice, text) {
        return new Promise((resolve, reject) => {
            const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sgn-voz-'));
            const textFile = path.join(tmp, 'texto.txt');
            const outFile = path.join(tmp, 'audio.wav');
            if (!testScript) {
                testScript = path.join(os.tmpdir(), 'sgn-voz-prueba.ps1');
                fs.writeFileSync(testScript, [
                    'param($TextFile, $OutFile, $Rate)',
                    'Add-Type -AssemblyName System.Speech',
                    '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
                    "try { $s.SelectVoice('Microsoft Sabina Desktop') } catch { }",
                    '$s.Rate = [int]$Rate',
                    '$s.SetOutputToWaveFile($OutFile)',
                    '$s.Speak([IO.File]::ReadAllText($TextFile, [Text.Encoding]::UTF8))',
                    '$s.Dispose()',
                ].join('\r\n'), 'utf8');
            }
            fs.writeFileSync(textFile, text, 'utf8');
            const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', testScript, textFile, outFile, String(voice.testRate)], { windowsHide: true });
            const timer = setTimeout(() => child.kill(), 30000);
            const cleanup = () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* sin limpiar */ } };
            child.on('error', () => { clearTimeout(timer); cleanup(); reject(new VoiceError('VOICE_FAILED', 502, 'The test voice could not start.')); });
            child.on('close', (code) => {
                clearTimeout(timer);
                let buffer = null;
                try { buffer = fs.readFileSync(outFile); } catch { /* sin audio */ }
                cleanup();
                if (code !== 0 || !buffer || buffer.length < 200) return reject(new VoiceError('VOICE_FAILED', 502, 'The test voice returned no audio.'));
                resolve({ buffer, mime: 'audio/wav', ext: '.wav' });
            });
        });
    }

    const fileFor = (hash, ext) => path.join(deps.voiceDir, hash.slice(0, 2), hash + ext);

    // Devuelve { buffer, mime, cached } con el audio de ese texto en esa voz (de lo guardado, o recién generado y guardado).
    async function speak({ text, voiceId, lang, who }) {
        const prov = provider();
        if (!prov) throw new VoiceError('VOICE_UNAVAILABLE', 503, 'Voice is not configured.');
        const voice = voicesFor(lang).find((v) => v.id === voiceId);
        if (!voice) throw new VoiceError('VOICE_INVALID', 400, 'That voice does not exist for this language.');
        const clean = cleanText(text);
        if (!clean) throw new VoiceError('VOICE_INVALID', 400, 'There is no text to read.');
        if (clean.length > MAX_CLIP_CHARS) throw new VoiceError('VOICE_INVALID', 400, `The text is longer than ${MAX_CLIP_CHARS} characters.`);
        const hash = crypto.createHash('sha256').update(`v1|${prov}|${voice.id}|${lang}|${clean}`).digest('hex');
        const row = deps.getAudio(hash);
        if (row) {
            try { return { buffer: await fs.promises.readFile(fileFor(hash, row.mime === 'audio/wav' ? '.wav' : '.mp3')), mime: row.mime, cached: true }; } catch { /* el archivo se perdió: se vuelve a generar */ }
        }
        if (inflight.has(hash)) return inflight.get(hash);
        const job = (async () => {
            const clientId = who && who.clientId != null ? who.clientId : null;
            if (deps.charsToday(clientId) + clean.length > dailyCap) throw new VoiceError('VOICE_LIMIT', 429, 'The daily voice limit was reached.');
            const out = prov === 'azure' ? await synthAzure(voice, clean) : await synthSapi(voice, clean);
            const file = fileFor(hash, out.ext);
            await fs.promises.mkdir(path.dirname(file), { recursive: true });
            const tmpFile = `${file}.${process.pid}.tmp`;
            await fs.promises.writeFile(tmpFile, out.buffer);
            await fs.promises.rename(tmpFile, file);
            deps.saveAudio({ hash, voice: voice.id, lang, chars: clean.length, bytes: out.buffer.length, provider: prov, mime: out.mime }, who || {});
            return { buffer: out.buffer, mime: out.mime, cached: false };
        })();
        inflight.set(hash, job);
        try { return await job; } finally { inflight.delete(hash); }
    }

    return { status, speak, provider, voicesFor, MAX_CLIP_CHARS, dailyCap };
}

module.exports = { createVoiceService, VoiceError, VOICES, MAX_CLIP_CHARS, cleanText };
