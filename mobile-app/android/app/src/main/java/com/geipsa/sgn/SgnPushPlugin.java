package com.geipsa.sgn;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.firebase.messaging.FirebaseMessaging;

/**
 * El puente entre las páginas de la App y los avisos por Firebase (Conecta, etapa 6): saber si el celular puede recibirlos, pedir el permiso de notificaciones, dar el token de Firebase
 * del celular y abrir los ajustes del sistema. Todo está protegido: una App armada SIN google-services.json (por ejemplo la de un cliente) no tiene Firebase y aquí solo dice «configured: false».
 * Desde las páginas: window.Capacitor.Plugins.SgnPush.status() / requestPermission() / getToken() / setOrigin({ origin }) / openNotificationSettings() / openFullScreenSettings().
 */
@CapacitorPlugin(
    name = "SgnPush",
    permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class SgnPushPlugin extends Plugin {

    private FirebaseMessaging messaging() {
        try {
            return FirebaseMessaging.getInstance(); // sin google-services.json no hay Firebase y esto lanza una excepción
        } catch (Throwable t) {
            return null;
        }
    }

    private String permissionText() {
        if (NotificationManagerCompat.from(getContext()).areNotificationsEnabled()) {
            return "granted";
        }
        if (Build.VERSION.SDK_INT >= 33) {
            PermissionState state = getPermissionState("notifications");
            if (state == PermissionState.PROMPT || state == PermissionState.PROMPT_WITH_RATIONALE) {
                return "prompt";
            }
        }
        return "denied";
    }

    private boolean fullScreenAllowed() {
        if (Build.VERSION.SDK_INT >= 34) {
            try {
                NotificationManager manager = getContext().getSystemService(NotificationManager.class);
                return manager == null || manager.canUseFullScreenIntent();
            } catch (Throwable t) {
                return true;
            }
        }
        return true;
    }

    private void resolveStatus(PluginCall call) {
        JSObject out = new JSObject();
        out.put("configured", messaging() != null);
        out.put("permission", permissionText());
        out.put("fullScreen", fullScreenAllowed());
        call.resolve(out);
    }

    @PluginMethod
    public void status(PluginCall call) {
        resolveStatus(call);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
            resolveStatus(call);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsPermsCallback");
    }

    @PermissionCallback
    private void notificationsPermsCallback(PluginCall call) {
        resolveStatus(call);
    }

    @PluginMethod
    public void getToken(final PluginCall call) {
        FirebaseMessaging firebase = messaging();
        if (firebase == null) {
            call.reject("Firebase no está configurado en esta App", "not-configured");
            return;
        }
        try {
            firebase.getToken().addOnCompleteListener(task -> {
                if (task.isSuccessful() && task.getResult() != null) {
                    SgnPrefs.saveToken(getContext(), task.getResult());
                    JSObject out = new JSObject();
                    out.put("token", task.getResult());
                    call.resolve(out);
                } else {
                    call.reject("No se pudo obtener el token de Firebase", "token-failed");
                }
            });
        } catch (Throwable t) {
            call.reject("No se pudo obtener el token de Firebase", "token-failed");
        }
    }

    /** El servidor al que el timbre manda el «Rechazar» (solo https). La página lo da: es el mismo que usa para todo lo demás. */
    @PluginMethod
    public void setOrigin(PluginCall call) {
        SgnPrefs.setOrigin(getContext(), call.getString("origin"));
        call.resolve();
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Throwable t) {
            call.reject("No se pudieron abrir los ajustes", "settings-failed");
        }
    }

    /** Android 14 en adelante: el timbre a pantalla completa lo permite una opción del sistema; si está apagada, esto la abre. */
    @PluginMethod
    public void openFullScreenSettings(PluginCall call) {
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= 34) {
                intent = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + getContext().getPackageName()));
            } else {
                intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                intent.putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Throwable t) {
            call.reject("No se pudieron abrir los ajustes", "settings-failed");
        }
    }
}
