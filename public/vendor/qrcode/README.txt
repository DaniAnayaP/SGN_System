qrcode 1.5.4 (MIT) + dijkstrajs 1.0.3 (MIT), empaquetados para el navegador con esbuild (formato IIFE, global QRCode, es2017) desde node_modules/qrcode/lib/browser.js: la misma version que usa el servidor.
Por que: el paquete de npm no trae un archivo para el navegador y la direccion https://unpkg.com/qrcode@1.5.3/build/qrcode.min.js responde 404 (ademas la politica de seguridad solo deja cargar scripts propios).
Lo usa public/OpCentroDistAltaArticulos.js (QRCode.toDataURL) para el QR de cada articulo.
Para rehacerlo: esbuild node_modules/qrcode/lib/browser.js --bundle --minify --format=iife --global-name=QRCode --target=es2017 --legal-comments=none
