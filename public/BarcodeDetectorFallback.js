// BarcodeDetector de reserva para los aparatos que no lo traen (iPhone / Safari, Firefox y otros).
//
// Las pantallas con cámara (Alta de Nuestros Artículos, Relación Código, Verificador y el lector del código de empresa del
// inicio de sesión) usan el BarcodeDetector del navegador: `'BarcodeDetector' in window` decide si se ofrece el botón de la
// cámara y `new BarcodeDetector({ formats }).detect(video)` lee cada cuadro. Safari de iPhone no lo trae, así que ahí el botón
// no salía. Este archivo define un BarcodeDetector con la MISMA interfaz solo cuando el navegador no tiene uno, y lee los
// cuadros con la librería ZXing (public/vendor/zxing, Apache-2.0), que se baja solo cuando hace falta (y, en aparatos
// táctiles, un momento después de abrir la página, para que quede en la copia guardada y la cámara abra sin esperar).
// Donde el navegador ya trae el suyo (Chrome/Android y el APK) este archivo no hace nada.
//
// Nada sale del aparato: la lectura es local y la imagen de la cámara nunca se envía a ningún lado.
(function () {
    'use strict';
    if (typeof window === 'undefined' || 'BarcodeDetector' in window) return;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') return; // sin cámara no hay nada que leer

    // La librería vive junto a este archivo (así funciona igual en /, en /c/<clave> y dentro del APK).
    const selfSrc = (document.currentScript && document.currentScript.src) || '';
    const LIB_URL = selfSrc ? new URL('vendor/zxing/zxing-library.min.js', selfSrc).href : '/vendor/zxing/zxing-library.min.js';

    // Formato del BarcodeDetector → nombre en ZXing.
    const FORMATS = {
        aztec: 'AZTEC', codabar: 'CODABAR', code_39: 'CODE_39', code_93: 'CODE_93', code_128: 'CODE_128', data_matrix: 'DATA_MATRIX',
        ean_8: 'EAN_8', ean_13: 'EAN_13', itf: 'ITF', pdf417: 'PDF_417', qr_code: 'QR_CODE', upc_a: 'UPC_A', upc_e: 'UPC_E',
    };
    const MAX_SIDE = 1024;        // se reduce el cuadro a este lado mayor antes de leerlo (rápido y suficiente para códigos de tienda)
    const MIN_GAP_MS = 120;       // entre una lectura y la siguiente: la pantalla que llama lo hace en cada cuadro de animación
    const RETRY_LOAD_MS = 5000;   // si la librería no pudo bajar (sin señal la primera vez), no se vuelve a pedir en cada cuadro

    let libPromise = null;
    let libFailedAt = 0;
    function loadLib() {
        if (window.ZXing) return Promise.resolve(window.ZXing);
        if (libPromise) return libPromise;
        if (libFailedAt && Date.now() - libFailedAt < RETRY_LOAD_MS) return Promise.reject(new Error('zxing not available'));
        libPromise = new Promise(function (resolve, reject) {
            const el = document.createElement('script');
            el.src = LIB_URL;
            el.async = true;
            el.onload = function () { if (window.ZXing) resolve(window.ZXing); else { libFailedAt = Date.now(); libPromise = null; reject(new Error('zxing missing')); } };
            el.onerror = function () { libFailedAt = Date.now(); libPromise = null; el.remove(); reject(new Error('zxing load failed')); };
            document.head.appendChild(el);
        });
        return libPromise;
    }

    let scratch = null; // el lienzo donde se copia cada cuadro
    function frameFrom(source) {
        let width = 0;
        let height = 0;
        if (source && source.videoWidth) { width = source.videoWidth; height = source.videoHeight; }
        else if (source && source.naturalWidth) { width = source.naturalWidth; height = source.naturalHeight; }
        else if (source && source.width) { width = source.width; height = source.height; }
        if (!width || !height) return null; // el video todavía no tiene imagen
        const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
        const w = Math.max(1, Math.round(width * scale));
        const h = Math.max(1, Math.round(height * scale));
        if (!scratch) scratch = document.createElement('canvas');
        if (scratch.width !== w) scratch.width = w;
        if (scratch.height !== h) scratch.height = h;
        const ctx = scratch.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(source, 0, 0, w, h);
        return scratch;
    }

    class BarcodeDetector {
        constructor(options) {
            const asked = options && Array.isArray(options.formats) && options.formats.length ? options.formats : Object.keys(FORMATS);
            const known = asked.filter(function (name) { return Object.prototype.hasOwnProperty.call(FORMATS, name); });
            if (!known.length) throw new TypeError('Unsupported barcode formats');
            this._formats = known;
            this._reader = null;
            this._last = 0;
        }

        static getSupportedFormats() { return Promise.resolve(Object.keys(FORMATS)); }

        async detect(source) {
            const now = Date.now();
            if (now - this._last < MIN_GAP_MS) return [];
            this._last = now;
            const ZX = await loadLib();
            if (!this._reader) {
                const hints = new Map();
                hints.set(ZX.DecodeHintType.POSSIBLE_FORMATS, this._formats.map(function (name) { return ZX.BarcodeFormat[FORMATS[name]]; }));
                hints.set(ZX.DecodeHintType.TRY_HARDER, true);
                this._reader = new ZX.MultiFormatReader();
                this._reader.setHints(hints);
            }
            const canvas = frameFrom(source);
            if (!canvas) return [];
            let result;
            try {
                const bitmap = new ZX.BinaryBitmap(new ZX.HybridBinarizer(new ZX.HTMLCanvasElementLuminanceSource(canvas)));
                result = this._reader.decodeWithState(bitmap);
            } catch (err) {
                return []; // este cuadro no trae un código legible: es lo normal mientras se apunta
            }
            if (!result) return [];
            const nameByCode = {};
            Object.keys(FORMATS).forEach(function (name) { nameByCode[ZX.BarcodeFormat[FORMATS[name]]] = name; });
            return [{ rawValue: String(result.getText()), format: nameByCode[result.getBarcodeFormat()] || 'unknown', boundingBox: null, cornerPoints: [] }];
        }
    }
    BarcodeDetector.sgnFallback = true; // para saber (y probar) que este es el de reserva y no el del navegador
    window.BarcodeDetector = BarcodeDetector;

    // En un aparato táctil la librería se baja en cuanto la página queda quieta: así la cámara abre sin esperar y queda guardada para usarla sin señal.
    if (navigator.maxTouchPoints > 0) {
        const warm = function () { loadLib().catch(function () { /* sin señal: se intentará al abrir la cámara */ }); };
        if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(warm, { timeout: 4000 });
        else window.setTimeout(warm, 2500);
    }
})();
