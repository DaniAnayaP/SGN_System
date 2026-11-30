package com.geipsa.sgn;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.util.Locale;
import java.util.Map;

/**
 * Los avisos normales (mensajes, comunicados, alertas…) que llegan por Firebase como mensaje de datos (type = notice): aquí se arma la notificación.
 * Los urgentes (alertas de activos y lo marcado «urgente») van a un canal con sonido; los demás a un canal normal. El mismo «tag» reemplaza el aviso anterior.
 */
final class Notices {
    static final String TAG = "SGN-Notices";
    static final String CHANNEL_NORMAL = "sgn_notices_v1";
    static final String CHANNEL_URGENT = "sgn_urgent_v1";

    private Notices() {}

    private static String nz(String value) {
        return value == null ? "" : value;
    }

    private static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) {
            return;
        }
        NotificationManager manager = ctx.getSystemService(NotificationManager.class);
        if (manager == null) {
            return;
        }
        boolean english = "en".equals(Locale.getDefault().getLanguage());
        NotificationChannel normal = new NotificationChannel(CHANNEL_NORMAL, english ? "Notifications" : "Avisos", NotificationManager.IMPORTANCE_DEFAULT);
        normal.setDescription(english ? "Messages, announcements and other notifications" : "Mensajes, comunicados y otros avisos");
        manager.createNotificationChannel(normal);
        NotificationChannel urgent = new NotificationChannel(CHANNEL_URGENT, english ? "Urgent notifications" : "Avisos urgentes", NotificationManager.IMPORTANCE_HIGH);
        urgent.setDescription(english ? "Asset alerts and urgent notices" : "Alertas de activos y avisos urgentes");
        manager.createNotificationChannel(urgent);
    }

    static void show(Context ctx, Map<String, String> data) {
        String title = nz(data.get("title"));
        String body = nz(data.get("body"));
        if (title.isEmpty() && body.isEmpty()) {
            return;
        }
        Context app = ctx.getApplicationContext();
        ensureChannels(app);
        boolean urgent = "1".equals(data.get("urgent"));
        String tag = nz(data.get("tag"));

        Intent open = new Intent(app, MainActivity.class);
        open.setAction(Intent.ACTION_MAIN);
        open.addCategory(Intent.CATEGORY_LAUNCHER);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int id = tag.isEmpty() ? (int) (System.currentTimeMillis() & 0x7fffffff) : tag.hashCode();
        PendingIntent pending = PendingIntent.getActivity(app, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(app, urgent ? CHANNEL_URGENT : CHANNEL_NORMAL)
            .setSmallIcon(android.R.drawable.stat_notify_chat)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(urgent ? NotificationCompat.PRIORITY_HIGH : NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setContentIntent(pending);
        try {
            NotificationManagerCompat.from(app).notify(tag.isEmpty() ? null : tag, id, builder.build());
        } catch (SecurityException e) {
            Log.w(TAG, "sin permiso de avisos: " + e.getMessage());
        }
    }
}
