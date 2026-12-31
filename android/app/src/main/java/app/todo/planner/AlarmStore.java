package app.todo.planner;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Persists scheduled ringing alarms across app exits and device reboots, plus pending user actions. */
final class AlarmStore {
    private static final String PREFS = "todo_alarms";
    private static final String KEY_ALARMS = "alarms";
    private static final String KEY_ACTIONS = "actions";

    private AlarmStore() {}

    private static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static synchronized JSONArray list(Context c) {
        String s = prefs(c).getString(KEY_ALARMS, "[]");
        try { return new JSONArray(s); } catch (JSONException e) { return new JSONArray(); }
    }

    static synchronized void save(Context c, JSONArray arr) {
        prefs(c).edit().putString(KEY_ALARMS, arr != null ? arr.toString() : "[]").apply();
    }

    static synchronized void upsert(Context c, JSONObject alarm) {
        if (alarm == null) return;
        String key = alarm.optString("key", "");
        if (key.isEmpty()) return;
        JSONArray old = list(c);
        JSONArray next = new JSONArray();
        for (int i = 0; i < old.length(); i++) {
            JSONObject it = old.optJSONObject(i);
            if (it != null && !key.equals(it.optString("key", ""))) next.put(it);
        }
        next.put(alarm);
        save(c, next);
    }

    static synchronized void remove(Context c, String key) {
        if (key == null || key.isEmpty()) return;
        JSONArray old = list(c);
        JSONArray next = new JSONArray();
        for (int i = 0; i < old.length(); i++) {
            JSONObject it = old.optJSONObject(i);
            if (it != null && !key.equals(it.optString("key", ""))) next.put(it);
        }
        save(c, next);
    }

    static synchronized void pushAction(Context c, String action, String kind, String itemId, long atMs) {
        try {
            JSONArray arr = new JSONArray(prefs(c).getString(KEY_ACTIONS, "[]"));
            JSONObject obj = new JSONObject();
            obj.put("action", action);
            obj.put("kind", kind != null ? kind : "");
            obj.put("itemId", itemId != null ? itemId : "");
            obj.put("at", atMs);
            arr.put(obj);
            prefs(c).edit().putString(KEY_ACTIONS, arr.toString()).apply();
        } catch (JSONException ignored) {}
    }

    static synchronized JSONArray takeActions(Context c) {
        String s = prefs(c).getString(KEY_ACTIONS, "[]");
        prefs(c).edit().putString(KEY_ACTIONS, "[]").apply();
        try { return new JSONArray(s); } catch (JSONException e) { return new JSONArray(); }
    }
}
