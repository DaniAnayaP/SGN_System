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
        super.onCreate(savedInstanceState);
    }

    /**
     * Contestar un timbre (desde la notificación o desde la pantalla de llamada) abre la App directo en la página de la llamada.
     * Capacitor llama a onNewIntent con el intent de arranque al terminar de cargar (BridgeActivity.load) y otra vez con cada intent nuevo (la App ya abierta).
     */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openCallPage(intent);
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
        final WebView webView = getBridge().getWebView();
        if (webView == null) {
            return;
        }
        webView.post(new Runnable() {
            @Override
            public void run() {
                webView.loadUrl(LOCAL_ORIGIN + "/AppLlamada.html?call=" + callId + "&answer=1");
            }
        });
    }
}
