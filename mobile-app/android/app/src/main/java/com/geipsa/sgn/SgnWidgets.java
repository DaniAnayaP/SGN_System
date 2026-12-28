package com.geipsa.sgn;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Iterator;
import java.util.Locale;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Widget de «Mi checador» (App 1) en la pantalla de inicio del teléfono. Pinta lo ÚLTIMO que la App le pasó (public/AppWidget.js por SgnWidgetPlugin):
 * el turno de hoy y el número de la campana, sin importes ni nombres. El widget NUNCA checa: al tocarlo se abre «Mi checador» y ahí se confirma,
 * con los avisos y la ubicación de siempre.
 */
final class SgnWidgets {
    static final String ACTION_OPEN_CHECADOR = "com.geipsa.sgn.OPEN_CHECADOR";
    private static final String PREFS = "sgn_widget";
    private static final String DATA = "data";
    private static final String PENDING = "open_checador_at";
    private static final long PENDING_MS = 5 * 60 * 1000L; // lo que dura el «al entrar, llévame a Mi checador»
    private static final long FORGOT_MS = 16 * 3600 * 1000L; // una entrada de hace más de 16 h es un olvido: no se cuenta sola
    private static final int COMPACT_DP = 156; // más bajo que esto, el tamaño mediano no enseña las tres casillas

    private enum Kind { SIGNED_OUT, DENIED, CLOSED, UNKNOWN, BEFORE, WORKING, BACK, MEAL, BREAK, DONE, FORGOT }

    private SgnWidgets() {}

    // ------------------------------------------------------------------ lo guardado en el teléfono

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static JSONObject read(Context context) {
        try {
            return new JSONObject(prefs(context).getString(DATA, "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    /** La App manda solo lo que cambió (el turno, o el número de la campana): se junta con lo que ya había. */
    static void merge(Context context, JSONObject changes) {
        if (changes == null) {
            return;
        }
        JSONObject data = read(context);
        Iterator<String> keys = changes.keys();
        while (keys.hasNext()) {
            String key = keys.next();
            try {
                data.put(key, changes.get(key));
            } catch (JSONException ignored) {
                // una llave que no se pudo leer no detiene las demás
            }
        }
        prefs(context).edit().putString(DATA, data.toString()).apply();
    }

    static void clear(Context context) {
        prefs(context).edit().remove(DATA).remove(PENDING).apply();
    }

    static void setPending(Context context) {
        prefs(context).edit().putLong(PENDING, System.currentTimeMillis()).apply();
    }

    static boolean takePending(Context context) {
        long at = prefs(context).getLong(PENDING, 0L);
        if (at == 0L) {
            return false;
        }
        prefs(context).edit().remove(PENDING).apply();
        long age = System.currentTimeMillis() - at;
        return age >= 0 && age < PENDING_MS;
    }

    // ------------------------------------------------------------------ pintar

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null) {
            return;
        }
        JSONObject data = read(context);
        for (int id : manager.getAppWidgetIds(new ComponentName(context, SgnWidgetProvider.class))) {
            Bundle options = manager.getAppWidgetOptions(id);
            int height = options == null ? 0 : options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
            manager.updateAppWidget(id, medium(context, data, height));
        }
        for (int id : manager.getAppWidgetIds(new ComponentName(context, SgnWidgetSmallProvider.class))) {
            manager.updateAppWidget(id, small(context, data));
        }
    }

    private static PendingIntent openChecador(Context context) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction(ACTION_OPEN_CHECADOR);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(context, 7401, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static boolean spanish(JSONObject data) {
        String lang = data.optString("lang", Locale.getDefault().getLanguage());
        return !"en".equals(lang);
    }

    private static String today() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    private static Kind kindOf(JSONObject data) {
        if (!data.optBoolean("session", false)) {
            return Kind.SIGNED_OUT;
        }
        String access = data.optString("access", "");
        if ("denied".equals(access)) {
            return Kind.DENIED;
        }
        if ("closed".equals(access)) {
            return Kind.CLOSED;
        }
        if (!data.has("open")) {
            return Kind.UNKNOWN;
        }
        if (data.optBoolean("open", false)) {
            long since = data.optLong("inAtMs", data.optLong("savedAt", 0L));
            if (since > 0 && System.currentTimeMillis() - since > FORGOT_MS) {
                return Kind.FORGOT;
            }
            if (data.optBoolean("onBreak", false)) {
                return data.optBoolean("onMeal", false) ? Kind.MEAL : Kind.BREAK;
            }
            return data.optBoolean("mealMarked", false) ? Kind.BACK : Kind.WORKING;
        }
        return today().equals(data.optString("date")) && data.optInt("workedMin", 0) > 0 ? Kind.DONE : Kind.BEFORE;
    }

    private static String hours(int minutes) {
        return String.format(Locale.US, "%d:%02d", minutes / 60, minutes % 60);
    }

    /** Lo que ya corría cuando la App guardó más lo que ha pasado desde entonces, puesto en el reloj del Chronometer. */
    private static long chronoBase(JSONObject data, Kind kind) {
        long now = System.currentTimeMillis();
        long ran;
        if (kind == Kind.MEAL || kind == Kind.BREAK) {
            long since = data.optLong("sinceAt", 0L);
            ran = since > 0 ? now - since : 0L;
        } else {
            long savedAt = data.optLong("savedAt", now);
            ran = data.optInt("workedMin", 0) * 60000L + Math.max(0L, now - savedAt);
        }
        return SystemClock.elapsedRealtime() - Math.max(0L, ran);
    }

    private static boolean runs(Kind kind) {
        return kind == Kind.WORKING || kind == Kind.BACK || kind == Kind.MEAL || kind == Kind.BREAK;
    }

    /** El renglón grande: «Trabajando», «Estás comiendo», «Tu turno: 8:00 a 17:00»… */
    private static String stateText(JSONObject data, Kind kind, boolean es) {
        switch (kind) {
            case WORKING:
            case BACK:
                return es ? "Trabajando" : "Working";
            case MEAL:
                return es ? "Estás comiendo" : "On your meal";
            case BREAK:
                return es ? "En descanso" : "On break";
            case DONE:
                return es ? "Jornada terminada" : "Shift done";
            case FORGOT:
                return es ? "Revisa tu jornada" : "Check your shift";
            case BEFORE:
                if (!today().equals(data.optString("date"))) {
                    return es ? "Sin checadas hoy" : "No punches today";
                }
                String from = data.optString("shiftFrom", "");
                String to = data.optString("shiftTo", "");
                if (data.optBoolean("isShiftDay", false) && !from.isEmpty()) {
                    return (es ? "Tu turno: " + from + " a " : "Your shift: " + from + " to ") + to;
                }
                return es ? "Hoy no tienes turno" : "No shift today";
            default:
                return es ? "Toca para ver tu jornada" : "Tap to see your shift";
        }
    }

    private static String centerText(Kind kind, boolean es) {
        if (kind == Kind.DENIED) {
            return es ? "Tu acceso no incluye Checar" : "Your access does not include punching";
        }
        if (kind == Kind.CLOSED) {
            return es ? "El Checador todavía no está disponible" : "Time clock is not available yet";
        }
        return es ? "Toca para entrar a SGN" : "Tap to sign in to SGN";
    }

    private static String buttonText(Kind kind, boolean es, boolean small) {
        switch (kind) {
            case BEFORE:
                return es ? "Entrada" : "Clock in";
            case WORKING:
                return small ? (es ? "A comer" : "Meal") : (es ? "Salida a comer" : "Start meal");
            case BACK:
                return es ? "Salida" : "Clock out";
            case MEAL:
                return small ? (es ? "Regresé" : "I'm back") : (es ? "Regresé de comer" : "Back from meal");
            case BREAK:
                return small ? (es ? "Regresé" : "I'm back") : (es ? "Terminar descanso" : "End break");
            default:
                return "";
        }
    }

    private static String pendingText(int pending, boolean es) {
        if (es) {
            return "Sin señal · " + pending + (pending == 1 ? " checada por enviar" : " checadas por enviar");
        }
        return "Offline · " + pending + (pending == 1 ? " punch to send" : " punches to send");
    }

    private static void show(RemoteViews views, int id, boolean visible) {
        views.setViewVisibility(id, visible ? View.VISIBLE : View.GONE);
    }

    private static void text(RemoteViews views, int id, String value) {
        views.setTextViewText(id, value);
        show(views, id, !value.isEmpty());
    }

    private static void bell(RemoteViews views, JSONObject data, Kind kind) {
        int count = kind == Kind.SIGNED_OUT ? 0 : data.optInt("avisos", 0);
        text(views, R.id.w_bell, count > 0 ? (count > 99 ? "99+" : String.valueOf(count)) : "");
    }

    private static boolean centered(Kind kind) {
        return kind == Kind.SIGNED_OUT || kind == Kind.DENIED || kind == Kind.CLOSED;
    }

    private static RemoteViews medium(Context context, JSONObject data, int heightDp) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_checador);
        boolean es = spanish(data);
        Kind kind = kindOf(data);
        views.setOnClickPendingIntent(R.id.w_root, openChecador(context));
        views.setTextViewText(R.id.w_title, es ? "Mi checador" : "My time clock");
        bell(views, data, kind);

        boolean center = centered(kind);
        show(views, R.id.w_body, !center);
        text(views, R.id.w_center, center && kind != Kind.DENIED ? centerText(kind, es) : "");
        text(views, R.id.w_center_lock, kind == Kind.DENIED ? centerText(kind, es) : "");
        if (center) {
            return views;
        }

        boolean done = kind == Kind.DONE;
        text(views, R.id.w_state, done ? "" : stateText(data, kind, es));
        text(views, R.id.w_state_ok, done ? stateText(data, kind, es) : "");
        text(views, R.id.w_total, done ? hours(data.optInt("workedMin", 0)) : "");
        show(views, R.id.w_chrono, runs(kind));
        if (runs(kind)) {
            views.setChronometer(R.id.w_chrono, chronoBase(data, kind), null, true);
        }

        boolean cells = heightDp <= 0 || heightDp >= COMPACT_DP;
        show(views, R.id.w_cells, cells);
        if (cells) {
            // lo de otro día no se enseña como de hoy
            boolean mine = data.optBoolean("open", false) || today().equals(data.optString("date"));
            String in = mine ? data.optString("inAt", "") : "";
            int mealMin = mine ? data.optInt("mealMin", 0) : 0;
            String meal = !mine ? "" : kind == Kind.MEAL ? data.optString("mealAt", "") : mealMin > 0 ? mealMin + " min" : "";
            String out = done ? data.optString("outAt", "") : "";
            views.setTextViewText(R.id.w_l1, es ? "Entrada" : "In");
            views.setTextViewText(R.id.w_l2, es ? "Comida" : "Meal");
            views.setTextViewText(R.id.w_l3, es ? "Salida" : "Out");
            views.setTextViewText(R.id.w_v1, in.isEmpty() ? "—" : "✓ " + in);
            views.setTextViewText(R.id.w_v2, meal.isEmpty() ? "—" : "✓ " + meal);
            views.setTextViewText(R.id.w_v3, out.isEmpty() ? "—" : "✓ " + out);
        }

        int pending = data.optInt("pending", 0);
        boolean waiting = pending > 0;
        String note = "";
        if (!waiting && done) {
            note = es ? "Ver mis checadas  ›" : "See my punches  ›";
        } else if (!waiting && kind == Kind.FORGOT) {
            note = es ? "Abrir Mi checador  ›" : "Open my time clock  ›";
        } else if (!waiting && kind == Kind.UNKNOWN) {
            note = es ? "Abrir Mi checador  ›" : "Open my time clock  ›";
        }
        text(views, R.id.w_note, note);
        text(views, R.id.w_note_warn, waiting ? pendingText(pending, es) : "");

        String primary = waiting ? "" : buttonText(kind, es, false);
        text(views, R.id.w_btn_pri, kind == Kind.BACK ? "" : primary);
        text(views, R.id.w_btn_out, kind == Kind.BACK ? primary : "");
        text(views, R.id.w_btn_ghost, !waiting && kind == Kind.WORKING ? (es ? "Salida" : "Clock out") : "");
        return views;
    }

    private static RemoteViews small(Context context, JSONObject data) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_checador_small);
        boolean es = spanish(data);
        Kind kind = kindOf(data);
        views.setOnClickPendingIntent(R.id.w_root, openChecador(context));
        bell(views, data, kind);

        boolean center = centered(kind);
        show(views, R.id.w_body, !center);
        text(views, R.id.w_center, center && kind != Kind.DENIED ? centerText(kind, es) : "");
        text(views, R.id.w_center_lock, kind == Kind.DENIED ? centerText(kind, es) : "");
        if (center) {
            return views;
        }

        int pending = data.optInt("pending", 0);
        boolean waiting = pending > 0;
        String label = stateText(data, kind, es);
        String big = "";
        String from = data.optString("shiftFrom", "");
        if (kind == Kind.BEFORE && data.optBoolean("isShiftDay", false) && !from.isEmpty() && today().equals(data.optString("date"))) {
            label = es ? "Tu turno" : "Your shift";
            big = (es ? from + " a " : from + " to ") + data.optString("shiftTo", "");
        } else if (kind == Kind.DONE) {
            big = hours(data.optInt("workedMin", 0));
        }
        text(views, R.id.w_state, label);
        text(views, R.id.w_total, big);
        show(views, R.id.w_chrono, runs(kind));
        if (runs(kind)) {
            views.setChronometer(R.id.w_chrono, chronoBase(data, kind), null, true);
        }
        text(views, R.id.w_note_warn, waiting ? (es ? "Sin señal · " + pending : "Offline · " + pending) : "");
        String primary = waiting ? "" : buttonText(kind, es, true);
        text(views, R.id.w_btn_pri, kind == Kind.BACK ? "" : primary);
        text(views, R.id.w_btn_out, kind == Kind.BACK ? primary : "");
        boolean plain = !waiting && (kind == Kind.DONE || kind == Kind.FORGOT || kind == Kind.UNKNOWN);
        text(views, R.id.w_note, plain ? (es ? "Ver  ›" : "See  ›") : "");
        return views;
    }
}
