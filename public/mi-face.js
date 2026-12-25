// UMBRAL (/mi) · Confirmar la checada con Face ID o huella (Daniel, 2026-12-24). Opcional: cada quien lo activa en SU celular.
// El celular revisa la cara o la huella (o su código) y firma un reto; el servidor comprueba la firma (endMiFaceDb.js). Nada de cara ni huella sale del celular.
// Nunca impide checar: si se cancela o falla, la checada se manda igual, sin la marca. Este archivo no hace nada al cargarse: solo define window.MiFace.
(function () {
    'use strict';
    const LOCAL = 'mi.face.cred'; // la llave que ESTE celular activó (el servidor dice si es de quien tiene la sesión abierta)
    const FRESH_MS = 20 * 60 * 1000; // el reto del servidor vive 30 minutos
    const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const unb = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const sha = (text) => window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    let api = null; let cache = null; let can = null; let asking = null;

    const local = () => { try { return localStorage.getItem(LOCAL) || ''; } catch { return ''; } };
    const keep = (id) => { try { if (id) localStorage.setItem(LOCAL, id); else localStorage.removeItem(LOCAL); } catch { /* sin guardar: queda apagado */ } };

    // ¿Este celular tiene Face ID, huella o desbloqueo que sirva? (se pregunta una vez)
    async function probe() {
        if (can !== null) return can;
        try { can = !!(window.PublicKeyCredential && navigator.credentials && window.crypto && window.crypto.subtle && await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { can = false; }
        return can;
    }
    const supported = () => can === true;

    // el reto y las llaves de quien tiene la sesión; se pide al entrar al Checador para que al tocar el botón ya esté
    function prepare(force) {
        if (!api) return Promise.resolve(null);
        if (!force && cache && Date.now() - cache.at < FRESH_MS) return Promise.resolve(cache);
        if (!asking) asking = api('GET', '/face').then((r) => { cache = { nonce: r.nonce, keys: r.keys || [], at: Date.now() }; asking = null; return cache; }, () => { asking = null; return null; });
        return asking;
    }
    const isOn = () => !!(local() && cache && cache.keys.includes(local()));

    async function activate(name) {
        const c = await prepare(false); if (!c) return false; // la pantalla ya lo pidió: entre el toque y el desbloqueo no hay espera de red
        const challenge = await sha(`${c.nonce}|register`);
        const made = await navigator.credentials.create({ publicKey: {
            challenge, rp: { name: 'Umbral' },
            user: { id: window.crypto.getRandomValues(new Uint8Array(16)), name: String(name || 'Umbral'), displayName: String(name || 'Umbral') },
            pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
            authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
            attestation: 'none', timeout: 60000,
        } });
        const res = made.response;
        const spki = res.getPublicKey && res.getPublicKey(); if (!spki) return false;
        const out = await api('POST', '/face', { id: b64u(made.rawId), nonce: c.nonce, clientDataJSON: b64u(res.clientDataJSON), authenticatorData: b64u(res.getAuthenticatorData()), publicKey: b64u(spki), alg: res.getPublicKeyAlgorithm() });
        keep(b64u(made.rawId)); cache = { nonce: out.nonce, keys: out.keys || [], at: Date.now() };
        return isOn();
    }
    async function deactivate() {
        const id = local(); keep('');
        if (!id || !api) return;
        const out = await api('DELETE', '/face', { id });
        cache = { nonce: out.nonce, keys: out.keys || [], at: Date.now() };
    }

    // Al checar: null = no lo tiene activado · { failed: true } = no se pudo (se checa sin la marca) · si no, la firma para mandar con la checada
    async function confirm(actionId) {
        if (!local()) return null;
        const c = await prepare(false);
        if (!c || !c.keys.includes(local())) return null;
        try {
            const challenge = await sha(`${c.nonce}|${actionId}`);
            const a = await navigator.credentials.get({ publicKey: { challenge, allowCredentials: [{ type: 'public-key', id: unb(local()) }], userVerification: 'required', timeout: 60000 } });
            return { id: b64u(a.rawId), nonce: c.nonce, clientDataJSON: b64u(a.response.clientDataJSON), authenticatorData: b64u(a.response.authenticatorData), signature: b64u(a.response.signature) };
        } catch { return { failed: true }; }
    }

    // se arma una vez desde mi-chk.js (con cómo hablarle al servidor); `done` avisa cuando ya se sabe si el celular sirve
    function init(call, done) { api = call; probe().then((ok) => { if (ok && local()) prepare(false); if (done) done(ok); }); }
    const forget = () => { cache = null; }; // al cambiar de cuenta se vuelve a preguntar

    window.MiFace = { init, supported, prepare, isOn, activate, deactivate, confirm, forget };
}());
