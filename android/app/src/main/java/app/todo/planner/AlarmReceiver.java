package app.todo.planner;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import org.json.JSONObject;

/** Fires AlarmService, handles Dismiss / Snooze / Done actions, and restores alarms after reboot. */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (AlarmScheduler.ACTION_FIRE.equals(action)) {
            String key = intent.getStringExtra("key") != null ? intent.getStringExtra("key") : "";
            String title = intent.getStringExtra("title") != null ? intent.getStringExtra("title") : "TODO Alarm";
            String body = intent.getStringExtra("body") != null ? intent.getStringExtra("body") : "";
            String kind = intent.getStringExtra("kind") != null ? intent.getStringExtra("kind") : "t";
            String itemId = intent.getStringExtra("itemId") != null ? intent.getStringExtra("itemId") : "";
            if (!key.isEmpty() && !key.startsWith("test:")) AlarmStore.remove(context, key);

            Intent svc = new Intent(context, AlarmService.class);
            svc.putExtra("key", key);
            svc.putExtra("title", title);
            svc.putExtra("body", body);
            svc.putExtra("kind", kind);
            svc.putExtra("itemId", itemId);
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(svc);
                } else {
                    context.startService(svc);
                }
            } catch (Exception ignored) {
                showFallbackAlarmNotification(context, key, title, body, kind, itemId);
            }
            return;
        }

        if (AlarmScheduler.ACTION_DISMISS.equals(action)) {
            String key = intent.getStringExtra("key");
            if (key != null) AlarmStore.remove(context, key);
            stopAlarm(context);
            return;
        }

        if (AlarmScheduler.ACTION_SNOOZE.equals(action)) {
            String key = intent.getStringExtra("key");
            String title = intent.getStringExtra("title");
            String body = intent.getStringExtra("body");
            String kind = intent.getStringExtra("kind");
            String itemId = intent.getStringExtra("itemId");
            long at = System.currentTimeMillis() + 5 * 60 * 1000L;
            stopAlarm(context);
            try {
                String snzKey = (key != null && !key.isEmpty() ? key : "snz") + ":snz";
                JSONObject obj = new JSONObject();
                obj.put("key", snzKey);
                obj.put("title", title != null ? title : "TODO Alarm");
                obj.put("body", body != null ? body : "Snoozed alarm");
                obj.put("kind", kind != null ? kind : "t");
                obj.put("itemId", itemId != null ? itemId : "");
                obj.put("at", at);
                if (key != null) AlarmStore.remove(context, key);
                AlarmStore.upsert(context, obj);
                AlarmScheduler.schedule(context, obj);
                if (itemId != null && !itemId.isEmpty()) {
                    AlarmStore.pushAction(context, "snooze", kind, itemId, at);
                }
            } catch (Exception ignored) {}
            return;
        }

        if (AlarmScheduler.ACTION_DONE.equals(action)) {
            String key = intent.getStringExtra("key");
            String kind = intent.getStringExtra("kind");
            String itemId = intent.getStringExtra("itemId");
            if (key != null) AlarmStore.remove(context, key);
            stopAlarm(context);
            if (itemId != null && !itemId.isEmpty()) {
                AlarmStore.pushAction(context, "done", kind, itemId, System.currentTimeMillis());
            }
            return;
        }

        if (Intent.ACTION_BOOT_COMPLETED.equals(action)
            || Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
            || "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED".equals(action)) {
            AlarmScheduler.rescheduleStored(context);
        }
    }

    static void stopAlarm(Context context) {
        context.stopService(new Intent(context, AlarmService.class));
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(AlarmScheduler.ALARM_NOTIF_ID);
    }

    private static void showFallbackAlarmNotification(Context ctx, String key, String title, String body, String kind, String itemId) {
        AlarmScheduler.ensureChannels(ctx);
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        int mut = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0;
        Intent fs = new Intent(ctx, AlarmActivity.class);
        fs.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        fs.putExtra("key", key);
        fs.putExtra("title", title);
        fs.putExtra("body", body);
        fs.putExtra("kind", kind);
        fs.putExtra("itemId", itemId);
        PendingIntent fsPi = PendingIntent.getActivity(ctx, 9010, fs, PendingIntent.FLAG_UPDATE_CURRENT | mut);
        Notification n = new NotificationCompat.Builder(ctx, AlarmScheduler.CH_ALARM)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body.isEmpty() ? "Alarm" : body)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setFullScreenIntent(fsPi, true)
            .setContentIntent(fsPi)
            .build();
        nm.notify(AlarmScheduler.ALARM_NOTIF_ID, n);
    }
}
