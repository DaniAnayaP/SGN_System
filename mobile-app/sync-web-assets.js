// Copies the exact set of files the native app actually uses from ../public
// into ./www, which Capacitor then bundles straight into the .apk (see
// capacitor.config.json -- no more "server.url" pointing at the live site,
// so this www folder is now the only thing the app opens with). Run this
// any time one of these files changes on the web side, then `npx cap sync
// android` to push the refreshed www/ into the Android project, then
// rebuild the app in Android Studio.
//
// This list is intentionally NOT "everything in public/" -- the native app
// only ever opens Login.html and the App*.html screens, never the desktop
// Admin-*/Business-*/Dashboard.js pages, so there's no reason to bloat the
// .apk with web-only code that can't be reached from inside it.
const fs = require('fs');
const path = require('path');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const WWW_DIR = path.join(__dirname, 'www');

const FILES = [
    'Login.html', 'Login.css', 'login.js', 'access-screen.js', 'AppClientBrand.js',
    'AppConfig.js', 'AppBookmarks.js', 'SessionGuard.js', 'AccountSecurity.js', 'LegalAccept.js', 'ColorPalette.js', 'ColorDialog.js', 'AppOfflineSync.js', 'AccessRules.js', 'PermissionTree.js',
    'AppInicio.html', 'AppInicio.css', 'AppInicio.js',
    'AppCargaCombustible.html', 'AppCargaCombustible.js',
    'AppTiposUnidad.html', 'AppTiposUnidad.js',
    'AppNuestrasUnidades.html', 'AppNuestrasUnidades.js',
    'AppRoles.html', 'AppRoles.js', 'Admin.css',
    // Pantallas de SGN (SaaS) de la App: los mismos archivos de la Web (antes congelados). Admin-ArbolMaestroSaaS.js y MobileTreeNav.js NO van aqui: tienen partes propias de la App.
    'SaasAdminCatalog.js', 'PermissionCostTree.js', 'BusinessSectorIcons.js',
    'AppNuestrosArticulos.html', 'AppNuestrosArticulos.js', 'AppNuestrosArticulosPlantilla.js', 'SimpleXlsx.js', 'SkuTemplate.js',
    'AppRelacionCodigo.html', 'AppRelacionCodigo.js',
    'AppVerificador.html', 'AppVerificador.js',
    'AppPedirAltaCodigo.html', 'AppPedirAltaCodigo.js',
    'AppCategoriaArticulo.js',
    // Historial de cambios de este registro (reloj del encabezado) en las 7 pantallas de formulario de la App 1.
    'AppRowHistory.js',
    'AppCategoriasInventario.html',
    'AppCategoriasCompra.html',
    'AppCategoriasAlmacenamiento.html',
    'AppCategoriasRotacion.html',
    'AppCategoriasManejoEspecial.html',
    'AppCategoriasRiesgo.html',
    'AppCategoriasVidaUtil.html',
    'AppUnidadMedida.html',
    'AppCotizaciones.html', 'AppCotizaciones.js',
    'AppTraslados.html', 'AppTraslados.js',
    'AppPedidoManual.html', 'AppPedidoManual.js', 'SearchSyntax.js',
    'AppIncidentes.html', 'AppIncidentes.js',
    'AppAgendaCitas.html', 'AppAgendaCitas.js',
    'AppAdelantos.html', 'AppAdelantos.js', 'AppVideos.html', 'AppVideos.js', 'AppCapacitacion.html', 'AppCapacitacion.js', 'AppCapacitacion.css', 'AppChecador.html', 'AppChecador.js', 'ChkMine.js', 'Chk.css', 'AppMensajes.html', 'AppMensajes.js', 'AppBizCommon.js',
    'AppFechasEspeciales.html', 'AppFechasEspeciales.js', 'AppDatesCommon.js', 'AppFestiveHeader.js', 'AppFestiveAuto.js',
    'AppSeguridad.html', 'AppSeguridad.js',
    'AppLimpieza.html', 'AppLimpieza.js',
    'AppTemperaturas.html', 'AppTemperaturas.js',
    'AppActividadesActivos.html', 'AppActividadesActivos.js', 'AssetSchedule.js',
    'AppCalibraciones.html', 'AppCalibraciones.js',
    'AppMttoCorrectivo.html', 'AppMttoCorrectivo.js',
    'AppSoporte.html', 'AppSoporte.js', 'SupportRules.js',
    'AppSoportesCerrados.html', 'AppSoportesCerrados.js',
    'AppCasosSoporte.html', 'AppCasosSoporte.js',
    'AppRegistros.html', 'AppRegistros.js', 'FlexFormat.js', 'TotalsCalc.js', 'SearchApply.js',
    'AppPlanesTrabajo.html', 'AppPlanesTrabajo.js',
    'AppEquipoTrabajo.html', 'AppEquipoTrabajo.js',
    'AppCapacidadAlmacenamiento.html', 'AppCapacidadAlmacenamiento.js',
    'AppLayout.html', 'AppLayout.js', 'LayoutCalc.js', 'LayoutScene3D.js', 'HelpMode.js',
    // Nombre completo al sobreponer el ratón: Login.html y las pantallas App*.html lo cargan (sin él daba 404 silencioso en la App).
    'HoverNames.js',
    // Pie legal del Login (Aviso de privacidad · Términos): Login.html lo carga; sin él daría 404 en la App. En la App no hace nada (queda oculto) hasta la pieza de la App móvil.
    'legal-links.js',
    path.join('vendor', 'three', 'three.min.js'),
    // Conecta, etapa 6: la página de llamada de la App (se abre al contestar el timbre), su módulo de llamadas y la sala de Daily; y el puente de avisos por Firebase
    'AppLlamada.html', 'AppLlamada.js', 'AppNativePush.js', 'Calls.js', 'Calls.css',
    'AppWidget.js',
    path.join('vendor', 'daily-js', 'daily.js'), path.join('vendor', 'daily-js', 'LICENSE'),
    'manifest.json', 'sw.js', 'PushSettings.js', 'PushSettings.css',
    // Lector de códigos de reserva (para el aparato cuyo navegador no trae BarcodeDetector): lo cargan Login.html y las pantallas con cámara; la librería solo se baja si hace falta.
    'BarcodeDetectorFallback.js', path.join('vendor', 'zxing', 'zxing-library.min.js'), path.join('vendor', 'zxing', 'LICENSE'),
    path.join('icons', 'icon-512.png'), path.join('icons', 'apple-touch-icon.png'),
    path.join('data', 'menu.json'),
    path.join('i18n', 'en.json'),
    path.join('i18n', 'es.json'),
];

// check-www-edits.js (la protección del build) lee FILES desde aquí sin copiar nada: por eso la copia solo corre cuando este archivo se ejecuta directamente.
module.exports = { FILES };

if (require.main === module) {
    for (const rel of FILES) {
        const src = path.join(PUBLIC_DIR, rel);
        const dest = path.join(WWW_DIR, rel);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(src, dest);
        console.log('copied', rel);
    }
    console.log(`\nDone -- ${FILES.length} files copied into mobile-app/www.`);
    console.log('Next: npx cap sync android, then rebuild the app in Android Studio.');
}
