package app.todo.planner;

import android.content.Context;
import android.content.SharedPreferences;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Shared storage between the web app (via WidgetBridgePlugin) and the home-screen widget. */
final class WidgetStore {
    private static final String PREFS = "todo_widget";
    private static final String KEY_SNAPSHOT = "snapshot";
    private static final String KEY_PENDING = "pending";

    private WidgetStore() {}

    static String today() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    private static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static synchronized void saveSnapshot(Context c, String json) {
        prefs(c).edit().putString(KEY_SNAPSHOT, json).apply();
    }

    private static JSONObject snapshot(Context c) {
        String s = prefs(c).getString(KEY_SNAPSHOT, null);
        if (s == null) return null;
        try { return new JSONObject(s); } catch (JSONException e) { return null; }
    }

    /** Sort undone tasks first (in original priority/time order), done tasks at the bottom (latest checked bottom-most). */
    private static void orderItems(List<JSONObject> list) {
        for (int i = 0; i < list.size(); i++) {
            JSONObject it = list.get(i);
            if (!it.has("o")) {
                try { it.put("o", i); } catch (JSONException ignored) { }
            }
        }
        Collections.sort(list, new Comparator<JSONObject>() {
            @Override
            public int compare(JSONObject a, JSONObject b) {
                int da = a.optInt("dn", 0) == 1 ? 1 : 0;
                int db = b.optInt("dn", 0) == 1 ? 1 : 0;
                if (da != db) return da - db;
                if (da == 1) {
                    long ta = a.optLong("doneAt", 0L);
                    long tb = b.optLong("doneAt", 0L);
                    if (ta != tb) return Long.compare(ta, tb);
                }
                return Integer.compare(a.optInt("o", 0), b.optInt("o", 0));
            }
        });
    }

    /** Items for today's date, or an empty list if the snapshot is missing/outdated. */
    static synchronized List<JSONObject> itemsForToday(Context c) {
        List<JSONObject> out = new ArrayList<>();
        JSONObject snap = snapshot(c);
        if (snap == null) return out;
        JSONObject days = snap.optJSONObject("days");
        JSONObject day = days == null ? null : days.optJSONObject(today());
        JSONArray items = day == null ? null : day.optJSONArray("items");
        if (items == null) return out;
        for (int i = 0; i < items.length(); i++) {
            JSONObject it = items.optJSONObject(i);
            if (it != null) out.add(it);
        }
        orderItems(out);
        return out;
    }

    /** Optional upcoming competition/event deadline summary label. */
    static synchronized String nextDeadlineLabel(Context c) {
        JSONObject snap = snapshot(c);
        if (snap == null) return "";
        JSONObject next = snap.optJSONObject("next");
        if (next == null) return "";
        String date = next.optString("date", "");
        String name = next.optString("name", "");
        String type = next.optString("type", "");
        if (date.isEmpty() || name.isEmpty()) return "";
        try {
            SimpleDateFormat fmt = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
            Date target = fmt.parse(date);
            Date now = fmt.parse(today());
            if (target == null || now == null) return "";
            long diffDays = Math.round((target.getTime() - now.getTime()) / 86400000.0);
            if (diffDays < 0) return "";
            String when = diffDays == 0 ? "today" : diffDays == 1 ? "tomorrow" : "in " + diffDays + "d";
            return "Next: " + name + (type.isEmpty() ? "" : " · " + type) + " (" + when + ")";
        } catch (Exception e) {
            return "";
        }
    }

    /** {done, total} for the header. */
    static synchronized int[] counts(Context c) {
        int done = 0, total = 0;
        for (JSONObject it : itemsForToday(c)) { total++; if (it.optInt("dn", 0) == 1) done++; }
        return new int[] { done, total };
    }

    /**
     * Flip an item in the snapshot, move completed items to the bottom-most position,
     * and queue the change so the web app applies it when next opened.
     * Returns 1 when marked done, 0 when marked undone, or -1 if unchanged.
     */
    static synchronized int toggle(Context c, String kind, String id) {
        JSONObject snap = snapshot(c);
        if (snap == null) return -1;
        String date = today();
        JSONObject days = snap.optJSONObject("days");
        JSONObject day = days == null ? null : days.optJSONObject(date);
        JSONArray items = day == null ? null : day.optJSONArray("items");
        if (items == null) return -1;
        try {
            List<JSONObject> list = new ArrayList<>();
            JSONObject target = null;
            for (int i = 0; i < items.length(); i++) {
                JSONObject it = items.optJSONObject(i);
                if (it == null) continue;
                if (!it.has("o")) it.put("o", i);
                list.add(it);
                if (target == null && kind.equals(it.optString("k")) && id.equals(it.optString("id"))) {
                    target = it;
                }
            }
            if (target == null) return -1;
            int now = target.optInt("dn", 0) == 1 ? 0 : 1;
            long nowMs = System.currentTimeMillis();
            target.put("dn", now);
            if (now == 1) {
                target.put("doneAt", nowMs);
            } else {
                target.remove("doneAt");
            }
            orderItems(list);
            JSONArray sorted = new JSONArray();
            for (JSONObject it : list) sorted.put(it);
            day.put("items", sorted);
            JSONArray pending = new JSONArray(prefs(c).getString(KEY_PENDING, "[]"));
            JSONObject p = new JSONObject();
            p.put("k", kind); p.put("id", id); p.put("date", date); p.put("done", now); p.put("at", nowMs);
            pending.put(p);
            prefs(c).edit().putString(KEY_SNAPSHOT, snap.toString()).putString(KEY_PENDING, pending.toString()).apply();
            return now;
        } catch (JSONException ignored) {
            return -1;
        }
    }

    /** Returns and clears the queued widget ticks. */
    static synchronized JSONArray takePending(Context c) {
        String s = prefs(c).getString(KEY_PENDING, "[]");
        prefs(c).edit().putString(KEY_PENDING, "[]").apply();
        try { return new JSONArray(s); } catch (JSONException e) { return new JSONArray(); }
    }
}
