package com.geipsa.sgn;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * Lo pequeño que la parte nativa guarda entre aperturas: el token de Firebase del celular y el
 * origen del servidor (para el «Rechazar» del timbre, que se manda aunque la App esté cerrada).
 */
final class SgnPrefs {
    static final String DEFAULT_ORIGIN = "https://sgnsystem-production.up.railway.app";
    private static final String FILE = "sgn_native";
    private static final String KEY_ORIGIN = "origin";
    private static final String KEY_TOKEN = "token";

    private SgnPrefs() {}

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    /** El servidor al que se manda el «Rechazar»: solo https; si lo guardado no sirve, el de siempre. */
    static String origin(Context ctx) {
        String origin = prefs(ctx).getString(KEY_ORIGIN, DEFAULT_ORIGIN);
        if (origin == null || !origin.startsWith("https://")) {
            return DEFAULT_ORIGIN;
        }
        return origin;
    }

    static void setOrigin(Context ctx, String origin) {
        if (origin == null) {
            return;
        }
        String clean = origin.trim();
        while (clean.endsWith("/")) {
            clean = clean.substring(0, clean.length() - 1);
        }
        if (!clean.startsWith("https://") || clean.length() < 12 || clean.length() > 200) {
            return;
        }
        prefs(ctx).edit().putString(KEY_ORIGIN, clean).apply();
    }

    static void saveToken(Context ctx, String token) {
        if (token != null) {
            prefs(ctx).edit().putString(KEY_TOKEN, token).apply();
        }
    }

    static String token(Context ctx) {
        return prefs(ctx).getString(KEY_TOKEN, "");
    }
}
