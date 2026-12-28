package com.geipsa.sgn;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    // Las páginas de la App viven dentro del APK (capacitor.config.json: androidScheme https, servidor local «localhost»)
    private static final String LOCAL_ORIGIN = "https://localhost";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SgnPushPlugin.class); // el puente de los avisos por Firebase (antes de super.onCreate, como pide Capacitor)
        registerPlugin(SgnWidgetPlugin.class); // el puente del widget de «Mi checador»
        super.onCreate(savedInstanceState);
    }

    /**
     * Contestar un timbre (desde la notificación o desde la pantalla de llamada) abre la App directo en la página de la llamada; tocar el widget, en «Mi checador».
     * Capacitor llama a onNewIntent con el intent de arranque al terminar de cargar (BridgeActivity.load) y otra vez con cada intent nuevo (la App ya abierta).
     */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openCallPage(intent);
        openFromWidget(intent);
    }

    private void openCallPage(Intent intent) {
        if (intent == null || !CallRing.ACTION_ANSWER.equals(intent.getAction())) {
            return;
        }
        final String callId = intent.getStringExtra(CallRing.EXTRA_CALL_ID);
        if (callId == null || !callId.matches("\\d{1,12}") || getBridge() == null) {
            return;
        }
        intent.setAction(Intent.ACTION_MAIN); // para que girar la pantalla o volver a abrir no repita la llamada
        loadPage("/AppLlamada.html?call=" + callId + "&answer=1");
    }

    /**
     * El widget NO se salta la pantalla de entrada: si la App está cerrada o en el acceso, solo se anota «al entrar, a Mi checador»
     * (AppInicio lo cumple después de Face ID / contraseña). Si ya se estaba dentro, se cambia de página de una vez.
     */
    private void openFromWidget(Intent intent) {
        if (intent == null || !SgnWidgets.ACTION_OPEN_CHECADOR.equals(intent.getAction())) {
            return;
        }
        intent.setAction(Intent.ACTION_MAIN);
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) {
            return; // se volvió a abrir desde «recientes»: no fue un toque al widget
        }
        final WebView webView = getBridge() == null ? null : getBridge().getWebView();
        final String url = webView == null ? null : webView.getUrl();
        if (url != null && url.startsWith(LOCAL_ORIGIN + "/App")) {
            // en una llamada no se le quita la pantalla a la persona, y en Mi checador ya está
            if (url.contains("/AppLlamada.html") || url.contains("/AppChecador.html") || url.contains("/AppAdmin")) {
                return;
            }
            loadPage("/AppChecador.html");
            return;
        }
        SgnWidgets.setPending(this);
    }

    private void loadPage(final String path) {
        final WebView webView = getBridge() == null ? null : getBridge().getWebView();
        if (webView == null) {
            return;
        }
        webView.post(new Runnable() {
            @Override
            public void run() {
                webView.loadUrl(LOCAL_ORIGIN + path);
            }
        });
    }
}
