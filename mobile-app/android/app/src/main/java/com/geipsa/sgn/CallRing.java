package com.geipsa.sgn;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;

/**
 * El timbre de una llamada entrante (Conecta, etapa 6): una notificación de llamada a pantalla completa con «Contestar» y «Rechazar» que suena aunque la App esté cerrada.
 * El servidor manda un mensaje de datos de Firebase (type = call) con quién llama, cuánto debe sonar y un permiso de un solo uso para rechazar sin abrir la App.
 */
final class CallRing {
    static final String TAG = "SGN-CallRing";
    static final String CHANNEL_CALLS = "sgn_calls_v1";
    static final String ACTION_ANSWER = "com.geipsa.sgn.CALL_ANSWER";
    static final String ACTION_DECLINE = "com.geipsa.sgn.CALL_DECLINE";
    static final String EXTRA_CALL_ID = "sgn_call_id";
    static final String EXTRA_TOKEN = "sgn_decline_token";
    static final String EXTRA_TITLE = "sgn_call_title";
    static final String EXTRA_BODY = "sgn_call_body";
    static final String EXTRA_CALLER = "sgn_call_caller";
    static final String EXTRA_RING_SECONDS = "sgn_call_ring_seconds";
    static final String EXTRA_STARTED_AT = "sgn_call_started_at";
    private static final int NOTIFICATION_ID = 7001;
    private static final int DEFAULT_RING_SECONDS = 45;

    private CallRing() {}

    static boolean isEnglish() {
        return "en".equals(Locale.getDefault().getLanguage());
    }

    private static String nz(String value) {
        return value == null ? "" : value;
    }

    private static int parseRingSeconds(String value) {
        try {
            int seconds = Integer.parseInt(nz(value).trim());
            return Math.min(Math.max(seconds, 5), 120);
        } catch (NumberFormatException e) {
            return DEFAULT_RING_SECONDS;
        }
    }

    private static String tagOf(String callId) {
        return "sgn_call_" + callId;
    }

    private static int flags() {
        return PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
    }

    private static int requestCode(String callId, int kind) {
        return (callId + ":" + kind).hashCode();
    }

    static void ensureChannel(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) {
            return;
        }
        NotificationManager manager = ctx.getSystemService(NotificationManager.class);
        if (manager == null) {
            return;
        }
        NotificationChannel channel = new NotificationChannel(CHANNEL_CALLS, isEnglish() ? "Calls" : "Llamadas", NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription(isEnglish() ? "Incoming calls" : "Llamadas entrantes");
        Uri ringtone = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        AudioAttributes attributes = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        channel.setSound(ringtone, attributes);
        channel.enableVibration(true);
        channel.setVibrationPattern(new long[] { 0, 900, 700, 900, 700 });
        channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        manager.createNotificationChannel(channel);
    }

    /** La notificación al abrir: sin permiso de avisos no se ve nada, pero tampoco truena. */
    @SuppressWarnings("deprecation")
    static void show(Context ctx, Map<String, String> data) {
        String callId = nz(data.get("callId"));
        if (callId.isEmpty()) {
            return;
        }
        Context app = ctx.getApplicationContext();
        int ringSeconds = parseRingSeconds(data.get("ringSeconds"));
        String caller = nz(data.get("caller"));
        String title = nz(data.get("title"));
        String body = nz(data.get("body"));
        String token = nz(data.get("declineToken"));
        boolean english = isEnglish();
        ensureChannel(app);

        Intent ring = new Intent(app, IncomingCallActivity.class);
        ring.putExtra(EXTRA_CALL_ID, callId);
        ring.putExtra(EXTRA_TOKEN, token);
        ring.putExtra(EXTRA_TITLE, title);
        ring.putExtra(EXTRA_BODY, body);
        ring.putExtra(EXTRA_CALLER, caller);
        ring.putExtra(EXTRA_RING_SECONDS, ringSeconds);
        ring.putExtra(EXTRA_STARTED_AT, System.currentTimeMillis());
        ring.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);

        PendingIntent ringPending = PendingIntent.getActivity(app, requestCode(callId, 1), ring, flags());
        PendingIntent answerPending = PendingIntent.getActivity(app, requestCode(callId, 2), answerIntent(app, callId), flags());
        PendingIntent declinePending = PendingIntent.getBroadcast(app, requestCode(callId, 3), declineIntent(app, callId, token), flags());

        NotificationCompat.Builder builder = new NotificationCompat.Builder(app, CHANNEL_CALLS)
            .setSmallIcon(android.R.drawable.sym_call_incoming)
            .setContentTitle(title.isEmpty() ? caller : title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setContentIntent(ringPending)
            .setFullScreenIntent(ringPending, true)
            .setTimeoutAfter(ringSeconds * 1000L)
            .addAction(0, english ? "Decline" : "Rechazar", declinePending)
            .addAction(0, english ? "Answer" : "Contestar", answerPending);
        if (Build.VERSION.SDK_INT < 26) {
            // antes de Android 8 el sonido y la vibración van en la notificación y no en el canal
            builder.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), AudioManager.STREAM_RING);
            builder.setVibrate(new long[] { 0, 900, 700, 900, 700 });
        }
        Notification notification = builder.build();
        notification.flags |= Notification.FLAG_INSISTENT; // repite el timbre hasta que se conteste, se rechace o venza
        try {
            NotificationManagerCompat.from(app).notify(tagOf(callId), NOTIFICATION_ID, notification);
        } catch (SecurityException e) {
            Log.w(TAG, "sin permiso de avisos: " + e.getMessage());
        }
    }

    static Intent answerIntent(Context ctx, String callId) {
        Intent intent = new Intent(ctx, MainActivity.class);
        intent.setAction(ACTION_ANSWER);
        intent.putExtra(EXTRA_CALL_ID, callId);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return intent;
    }

    static Intent declineIntent(Context ctx, String callId, String token) {
        Intent intent = new Intent(ctx, CallActionReceiver.class);
        intent.setAction(ACTION_DECLINE);
        intent.putExtra(EXTRA_CALL_ID, callId);
        intent.putExtra(EXTRA_TOKEN, token);
        return intent;
    }

    /** Apaga el timbre de esa llamada: quita la notificación y cierra la pantalla de llamada si está abierta. */
    static void cancel(Context ctx, String callId) {
        if (callId == null || callId.isEmpty()) {
            return;
        }
        try {
            NotificationManagerCompat.from(ctx.getApplicationContext()).cancel(tagOf(callId), NOTIFICATION_ID);
        } catch (RuntimeException e) {
            Log.w(TAG, "no se pudo quitar el timbre: " + e.getMessage());
        }
        IncomingCallActivity.close(callId);
    }

    /** Le dice al servidor que esta persona rechazó la llamada (se hace en un hilo; sin sesión, con el permiso del timbre). */
    static void postDecline(Context ctx, String token) {
        if (token == null || token.isEmpty()) {
            return;
        }
        HttpURLConnection connection = null;
        try {
            URL url = new URL(SgnPrefs.origin(ctx) + "/api/native/calls/decline");
            connection = (HttpURLConnection) url.openConnection();
            connection.setConnectTimeout(6000);
            connection.setReadTimeout(6000);
            connection.setRequestMethod("POST");
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            byte[] payload = ("{\"token\":\"" + token.replace("\\", "\\\\").replace("\"", "\\\"") + "\"}").getBytes(StandardCharsets.UTF_8);
            connection.setFixedLengthStreamingMode(payload.length);
            OutputStream out = connection.getOutputStream();
            try {
                out.write(payload);
            } finally {
                out.close();
            }
            Log.i(TAG, "rechazar: el servidor respondió " + connection.getResponseCode());
        } catch (Exception e) {
            Log.w(TAG, "no se pudo avisar el rechazo: " + e.getMessage());
        } finally {
            if (connection != null) {
                connection.disconnect();
            }
        }
    }
}
