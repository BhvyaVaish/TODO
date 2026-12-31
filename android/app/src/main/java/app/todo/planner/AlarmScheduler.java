package app.todo.planner;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;

/** Creates silent & alarm notification channels and schedules exact AlarmClock alarms. */
final class AlarmScheduler {
    static final String CH_SILENT = "todo_silent";
    static final String CH_ALARM = "todo_alarm";
    static final String ACTION_FIRE = "app.todo.planner.ALARM_FIRE";
    static final String ACTION_DISMISS = "app.todo.planner.ALARM_DISMISS";
    static final String ACTION_SNOOZE = "app.todo.planner.ALARM_SNOOZE";
    static final String ACTION_DONE = "app.todo.planner.ALARM_DONE";
    static final int ALARM_NOTIF_ID = 99401;

    private AlarmScheduler() {}

    static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        NotificationChannel silent = new NotificationChannel(
            CH_SILENT,
            "TODO silent reminders",
            NotificationManager.IMPORTANCE_LOW
        );
        silent.setDescription("Silent timed notifications for tasks, notes, goals, and habits");
        silent.setSound(null, null);
        silent.enableVibration(false);
        silent.enableLights(false);
        nm.createNotificationChannel(silent);

        NotificationChannel alarm = new NotificationChannel(
            CH_ALARM,
            "TODO alarms (ringing)",
            NotificationManager.IMPORTANCE_HIGH
        );
        alarm.setDescription("Loud ringing alarms with Dismiss and +5m Snooze");
        alarm.setSound(null, null); // Sound is played directly via MediaPlayer on USAGE_ALARM
        alarm.enableVibration(false); // Vibration is driven by AlarmService for continuous looping
        alarm.setBypassDnd(true);
        alarm.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(alarm);
    }

    static int requestCodeForKey(String key) {
        int h = key != null ? key.hashCode() : 1;
        return 100000 + (Math.abs(h == Integer.MIN_VALUE ? 1 : h) % 200000000);
    }

    private static PendingIntent firePendingIntent(Context ctx, String key, String title, String body, String kind, String itemId) {
        Intent i = new Intent(ctx, AlarmReceiver.class);
        i.setAction(ACTION_FIRE);
        i.putExtra("key", key);
        i.putExtra("title", title);
        i.putExtra("body", body);
        i.putExtra("kind", kind);
        i.putExtra("itemId", itemId);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        return PendingIntent.getBroadcast(ctx, requestCodeForKey(key), i, flags);
    }

    static void schedule(Context ctx, JSONObject alarm) {
        if (alarm == null) return;
        String key = alarm.optString("key", "");
        long atMs = alarm.optLong("at", 0L);
        if (key.isEmpty() || atMs <= System.currentTimeMillis() + 1500L) return;

        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        String title = alarm.optString("title", "TODO Alarm");
        String body = alarm.optString("body", "");
        String kind = alarm.optString("kind", "t");
        String itemId = alarm.optString("itemId", "");
        PendingIntent firePi = firePendingIntent(ctx, key, title, body, kind, itemId);

        Intent showIntent = new Intent(ctx, MainActivity.class);
        showIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent showPi = PendingIntent.getActivity(ctx, requestCodeForKey(key) + 1, showIntent, flags);

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, firePi);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                AlarmManager.AlarmClockInfo info = new AlarmManager.AlarmClockInfo(atMs, showPi);
                am.setAlarmClock(info, firePi);
            } else {
                am.setExact(AlarmManager.RTC_WAKEUP, atMs, firePi);
            }
        } catch (SecurityException se) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMs, firePi);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, atMs, firePi);
            }
        }
    }

    static void cancel(Context ctx, String key) {
        if (key == null || key.isEmpty()) return;
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(ctx, AlarmReceiver.class);
        i.setAction(ACTION_FIRE);
        int flags = PendingIntent.FLAG_NO_CREATE | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pi = PendingIntent.getBroadcast(ctx, requestCodeForKey(key), i, flags);
        if (pi != null) {
            am.cancel(pi);
            pi.cancel();
        }
    }

    static void replaceAll(Context ctx, JSONArray next) {
        ensureChannels(ctx);
        JSONArray prev = AlarmStore.list(ctx);
        for (int i = 0; i < prev.length(); i++) {
            JSONObject old = prev.optJSONObject(i);
            if (old != null) cancel(ctx, old.optString("key", ""));
        }
        JSONArray kept = new JSONArray();
        long now = System.currentTimeMillis();
        if (next != null) {
            for (int i = 0; i < next.length(); i++) {
                JSONObject it = next.optJSONObject(i);
                if (it == null) continue;
                String key = it.optString("key", "");
                long at = it.optLong("at", 0L);
                if (key.isEmpty() || at <= now + 1500L) continue;
                kept.put(it);
                schedule(ctx, it);
            }
        }
        AlarmStore.save(ctx, kept);
    }

    static void rescheduleStored(Context ctx) {
        ensureChannels(ctx);
        JSONArray list = AlarmStore.list(ctx);
        JSONArray kept = new JSONArray();
        long now = System.currentTimeMillis();
        for (int i = 0; i < list.length(); i++) {
            JSONObject it = list.optJSONObject(i);
            if (it == null) continue;
            if (it.optLong("at", 0L) > now + 1500L) {
                kept.put(it);
                schedule(ctx, it);
            }
        }
        AlarmStore.save(ctx, kept);
    }
}
