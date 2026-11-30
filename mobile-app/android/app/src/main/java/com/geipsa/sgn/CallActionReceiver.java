package com.geipsa.sgn;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * El «Rechazar» del timbre (botón de la notificación o de la pantalla de llamada): apaga el timbre y le avisa al servidor, aunque la App esté cerrada.
 */
public class CallActionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(final Context context, Intent intent) {
        if (intent == null || !CallRing.ACTION_DECLINE.equals(intent.getAction())) {
            return;
        }
        final String callId = intent.getStringExtra(CallRing.EXTRA_CALL_ID);
        final String token = intent.getStringExtra(CallRing.EXTRA_TOKEN);
        CallRing.cancel(context, callId);
        if (token == null || token.isEmpty()) {
            return;
        }
        final PendingResult pending = goAsync(); // el aviso al servidor tarda un poco: se mantiene vivo el receptor hasta que termine
        final Context app = context.getApplicationContext();
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    CallRing.postDecline(app, token);
                } finally {
                    pending.finish();
                }
            }
        }).start();
    }
}
