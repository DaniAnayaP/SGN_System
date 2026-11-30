package com.geipsa.sgn;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * La pantalla de llamada entrante (Conecta, etapa 6): se abre sola, aun con la pantalla bloqueada, con el nombre de quien llama y dos botones grandes: Rechazar y Contestar.
 * Se arma con código (sin archivos XML) y se cierra sola cuando deja de sonar o cuando el servidor avisa que la llamada ya no existe (CallRing.cancel).
 */
public class IncomingCallActivity extends Activity {
    private static IncomingCallActivity current;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private String callId = "";
    private String token = "";

    /** Cierra la pantalla si es la de esa llamada (se llama desde el servicio de Firebase, que no corre en el hilo de pantalla). */
    static void close(final String callId) {
        new Handler(Looper.getMainLooper()).post(new Runnable() {
            @Override
            public void run() {
                IncomingCallActivity open = current;
                if (open != null && open.callId.equals(callId)) {
                    open.finish();
                }
            }
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        current = this;
        build(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handler.removeCallbacksAndMessages(null);
        build(intent);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (current == this) {
            current = null;
        }
        super.onDestroy();
    }

    private int dp(int value) {
        return (int) (value * getResources().getDisplayMetrics().density + 0.5f);
    }

    private static String initialsOf(String name) {
        String[] words = name.trim().split("\\s+");
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < words.length && out.length() < 2; i++) {
            if (!words[i].isEmpty()) {
                out.append(words[i].substring(0, 1).toUpperCase());
            }
        }
        return out.length() == 0 ? "?" : out.toString();
    }

    private TextView label(String text, int sizeSp, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextSize(sizeSp);
        view.setTextColor(color);
        view.setGravity(Gravity.CENTER);
        if (bold) {
            view.setTypeface(Typeface.DEFAULT_BOLD);
        }
        return view;
    }

    private TextView bigButton(String text, int color, View.OnClickListener onClick) {
        TextView button = label(text, 18, Color.WHITE, true);
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(36));
        button.setBackground(shape);
        button.setPadding(dp(8), dp(22), dp(8), dp(22));
        button.setClickable(true);
        button.setOnClickListener(onClick);
        return button;
    }

    private void build(Intent intent) {
        callId = intent.getStringExtra(CallRing.EXTRA_CALL_ID) == null ? "" : intent.getStringExtra(CallRing.EXTRA_CALL_ID);
        token = intent.getStringExtra(CallRing.EXTRA_TOKEN) == null ? "" : intent.getStringExtra(CallRing.EXTRA_TOKEN);
        String caller = intent.getStringExtra(CallRing.EXTRA_CALLER) == null ? "" : intent.getStringExtra(CallRing.EXTRA_CALLER);
        String body = intent.getStringExtra(CallRing.EXTRA_BODY) == null ? "" : intent.getStringExtra(CallRing.EXTRA_BODY);
        int ringSeconds = intent.getIntExtra(CallRing.EXTRA_RING_SECONDS, 45);
        long startedAt = intent.getLongExtra(CallRing.EXTRA_STARTED_AT, System.currentTimeMillis());
        boolean english = CallRing.isEnglish();

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setBackgroundColor(Color.parseColor("#0B0D14"));
        root.setPadding(dp(24), dp(72), dp(24), dp(48));

        TextView top = label(english ? "Incoming call" : "Llamada entrante", 14, Color.parseColor("#9AA3B8"), false);
        root.addView(top);

        TextView avatar = label(initialsOf(caller.isEmpty() ? "?" : caller), 34, Color.WHITE, true);
        GradientDrawable circle = new GradientDrawable();
        circle.setShape(GradientDrawable.OVAL);
        circle.setColor(Color.parseColor("#7D3F8F"));
        avatar.setBackground(circle);
        LinearLayout.LayoutParams avatarParams = new LinearLayout.LayoutParams(dp(112), dp(112));
        avatarParams.topMargin = dp(40);
        root.addView(avatar, avatarParams);

        TextView name = label(caller.isEmpty() ? (english ? "Someone is calling" : "Te están llamando") : caller, 28, Color.WHITE, true);
        LinearLayout.LayoutParams nameParams = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        nameParams.topMargin = dp(28);
        root.addView(name, nameParams);

        TextView sub = label(body, 16, Color.parseColor("#C7CCDA"), false);
        LinearLayout.LayoutParams subParams = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        subParams.topMargin = dp(10);
        root.addView(sub, subParams);

        View spacer = new View(this);
        root.addView(spacer, new LinearLayout.LayoutParams(1, 0, 1f));

        LinearLayout buttons = new LinearLayout(this);
        buttons.setOrientation(LinearLayout.HORIZONTAL);
        TextView decline = bigButton(english ? "Decline" : "Rechazar", Color.parseColor("#D64545"), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                decline();
            }
        });
        TextView answer = bigButton(english ? "Answer" : "Contestar", Color.parseColor("#2E9E5B"), new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                answer();
            }
        });
        LinearLayout.LayoutParams left = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        left.rightMargin = dp(10);
        LinearLayout.LayoutParams right = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        right.leftMargin = dp(10);
        buttons.addView(decline, left);
        buttons.addView(answer, right);
        root.addView(buttons, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        setContentView(root);

        // se cierra sola cuando deja de sonar (el servidor da la llamada por perdida a los mismos segundos)
        long left2 = Math.max(1000L, ringSeconds * 1000L - (System.currentTimeMillis() - startedAt));
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                finish();
            }
        }, left2);
    }

    private void decline() {
        // el mismo aviso interno que manda el botón de la notificación: apaga el timbre y le avisa al servidor aunque esta pantalla se cierre
        sendBroadcast(CallRing.declineIntent(this, callId, token));
        finish();
    }

    private void answer() {
        final String id = callId;
        if (Build.VERSION.SDK_INT >= 26) {
            KeyguardManager keyguard = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
            if (keyguard != null && keyguard.isKeyguardLocked()) {
                // con el celular bloqueado se pide desbloquear primero: la App no se abre encima de la pantalla bloqueada
                keyguard.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
                    @Override
                    public void onDismissSucceeded() {
                        openApp(id);
                    }

                    @Override
                    public void onDismissError() {
                        openApp(id);
                    }
                });
                return;
            }
        }
        openApp(id);
    }

    private void openApp(String id) {
        CallRing.cancel(getApplicationContext(), id);
        startActivity(CallRing.answerIntent(this, id));
        finish();
    }
}
