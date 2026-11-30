package com.geipsa.sgn;

import android.util.Log;
import androidx.annotation.NonNull;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/**
 * Recibe los mensajes de Firebase aunque la App esté cerrada. Son solo de datos (el servidor arma el texto ya en el idioma de la persona):
 *   type = call      → suena el timbre de llamada (CallRing)
 *   type = call-end  → la llamada ya no suena (la contestaron, la cortaron, se acabó el tiempo): se apaga el timbre
 *   type = notice    → un aviso normal (Notices)
 */
public class SgnMessagingService extends FirebaseMessagingService {
    private static final String TAG = "SGN-FCM";

    @Override
    public void onNewToken(@NonNull String token) {
        super.onNewToken(token);
        SgnPrefs.saveToken(getApplicationContext(), token); // la App lo vuelve a registrar en el servidor la próxima vez que se abre
    }

    @Override
    public void onMessageReceived(@NonNull RemoteMessage message) {
        super.onMessageReceived(message);
        try {
            Map<String, String> data = message.getData();
            String type = data.get("type");
            if (type == null) {
                return;
            }
            if ("call".equals(type)) {
                CallRing.show(getApplicationContext(), data);
            } else if ("call-end".equals(type)) {
                CallRing.cancel(getApplicationContext(), data.get("callId"));
            } else if ("notice".equals(type)) {
                Notices.show(getApplicationContext(), data);
            }
        } catch (Exception e) {
            Log.e(TAG, "no se pudo mostrar el aviso", e);
        }
    }
}
