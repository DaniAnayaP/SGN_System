package com.geipsa.sgn;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** El puente entre las páginas de la App (public/AppWidget.js) y el widget de «Mi checador». */
@CapacitorPlugin(name = "SgnWidget")
public class SgnWidgetPlugin extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        SgnWidgets.merge(getContext(), call.getData());
        SgnWidgets.refreshAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void clear(PluginCall call) {
        SgnWidgets.clear(getContext());
        SgnWidgets.refreshAll(getContext());
        call.resolve();
    }

    /** ¿Se llegó aquí tocando el widget con la App cerrada o bloqueada? Se contesta una sola vez. */
    @PluginMethod
    public void takePending(PluginCall call) {
        JSObject result = new JSObject();
        result.put("open", SgnWidgets.takePending(getContext()) ? "checador" : "");
        call.resolve(result);
    }
}
