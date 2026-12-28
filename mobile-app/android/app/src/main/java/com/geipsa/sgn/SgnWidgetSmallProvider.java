package com.geipsa.sgn;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

/** Widget chico (2×2) de «Mi checador». Todo se pinta en SgnWidgets. */
public class SgnWidgetSmallProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        SgnWidgets.refreshAll(context);
    }
}
