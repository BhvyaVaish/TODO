package app.todo.planner;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import androidx.core.app.NotificationCompat;

/** Foreground service that rings the phone's built-in alarm tone continuously until dismissed or snoozed. */
public class AlarmService extends Service {
    private static final long AUTO_STOP_MS = 2 * 60 * 1000L; // Safety stop after 2 min
    private MediaPlayer player;
    private Vibrator vibrator;
    private PowerManager.WakeLock wakeLock;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private String activeKey = "";
    private String activeTitle = "TODO Alarm";
    private String activeBody = "";
    private String activeKind = "t";
    private String activeItemId = "";

    private final Runnable autoStop = () -> {
        showMissedNotification();
        stopSelf();
    };

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if ("STOP".equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }

        AlarmScheduler.ensureChannels(this);
        activeKey = intent.getStringExtra("key") != null ? intent.getStringExtra("key") : "";
        activeTitle = intent.getStringExtra("title") != null ? intent.getStringExtra("title") : "TODO Alarm";
        activeBody = intent.getStringExtra("body") != null ? intent.getStringExtra("body") : "";
        activeKind = intent.getStringExtra("kind") != null ? intent.getStringExtra("kind") : "t";
        activeItemId = intent.getStringExtra("itemId") != null ? intent.getStringExtra("itemId") : "";

        Notification notif = buildAlarmNotification();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(AlarmScheduler.ALARM_NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(AlarmScheduler.ALARM_NOTIF_ID, notif);
            }
        } catch (Exception e) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(AlarmScheduler.ALARM_NOTIF_ID, notif);
        }

        acquireWakeLock();
        startRinging();
        startVibrating();
        handler.removeCallbacks(autoStop);
        handler.postDelayed(autoStop, AUTO_STOP_MS);
        return START_NOT_STICKY;
    }

    private Notification buildAlarmNotification() {
        int mut = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0;

        Intent fs = new Intent(this, AlarmActivity.class);
        fs.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        fs.putExtra("key", activeKey);
        fs.putExtra("title", activeTitle);
        fs.putExtra("body", activeBody);
        fs.putExtra("kind", activeKind);
        fs.putExtra("itemId", activeItemId);
        PendingIntent fsPi = PendingIntent.getActivity(this, 9001, fs, PendingIntent.FLAG_UPDATE_CURRENT | mut);

        Intent dismiss = new Intent(this, AlarmReceiver.class);
        dismiss.setAction(AlarmScheduler.ACTION_DISMISS);
        dismiss.putExtra("key", activeKey);
        PendingIntent dismissPi = PendingIntent.getBroadcast(this, 9002, dismiss, PendingIntent.FLAG_UPDATE_CURRENT | mut);

        Intent snooze = new Intent(this, AlarmReceiver.class);
        snooze.setAction(AlarmScheduler.ACTION_SNOOZE);
        snooze.putExtra("key", activeKey);
        snooze.putExtra("title", activeTitle);
        snooze.putExtra("body", activeBody);
        snooze.putExtra("kind", activeKind);
        snooze.putExtra("itemId", activeItemId);
        PendingIntent snoozePi = PendingIntent.getBroadcast(this, 9003, snooze, PendingIntent.FLAG_UPDATE_CURRENT | mut);

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, AlarmScheduler.CH_ALARM)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(activeTitle)
            .setContentText(activeBody.isEmpty() ? "Alarm ringing" : activeBody)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setFullScreenIntent(fsPi, true)
            .setContentIntent(fsPi)
            .addAction(0, "Stop", dismissPi)
            .addAction(0, "+5m Snooze", snoozePi);

        if ("t".equals(activeKind) && !activeItemId.isEmpty()) {
            Intent done = new Intent(this, AlarmReceiver.class);
            done.setAction(AlarmScheduler.ACTION_DONE);
            done.putExtra("key", activeKey);
            done.putExtra("kind", activeKind);
            done.putExtra("itemId", activeItemId);
            PendingIntent donePi = PendingIntent.getBroadcast(this, 9004, done, PendingIntent.FLAG_UPDATE_CURRENT | mut);
            b.addAction(0, "Done", donePi);
        }
        return b.build();
    }

    private void showMissedNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        int mut = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0;
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if ("n".equals(activeKind)) open.putExtra("todo_note_id", activeItemId);
        PendingIntent pi = PendingIntent.getActivity(this, 9005, open, PendingIntent.FLAG_UPDATE_CURRENT | mut);
        Notification n = new NotificationCompat.Builder(this, AlarmScheduler.CH_SILENT)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("Missed alarm · " + activeTitle)
            .setContentText(activeBody)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build();
        nm.notify(AlarmScheduler.ALARM_NOTIF_ID + 1, n);
    }

    private void acquireWakeLock() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "todo:alarm");
                wakeLock.acquire(AUTO_STOP_MS + 10000L);
            }
        } catch (Exception ignored) {}
    }

    private Uri pickAlarmUri() {
        Uri uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        return uri;
    }

    private void startRinging() {
        stopRinging();
        try {
            Uri uri = pickAlarmUri();
            if (uri == null) return;
            player = new MediaPlayer();
            player.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            );
            player.setDataSource(this, uri);
            player.setLooping(true);
            player.prepare();
            player.start();
        } catch (Exception ignored) {
            stopRinging();
        }
    }

    private void stopRinging() {
        if (player != null) {
            try { if (player.isPlaying()) player.stop(); } catch (Exception ignored) {}
            try { player.release(); } catch (Exception ignored) {}
            player = null;
        }
    }

    private void startVibrating() {
        try {
            vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator == null || !vibrator.hasVibrator()) return;
            long[] pattern = new long[] { 0, 600, 400 };
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0));
            } else {
                vibrator.vibrate(pattern, 0);
            }
        } catch (Exception ignored) {}
    }

    private void stopVibrating() {
        if (vibrator != null) {
            try { vibrator.cancel(); } catch (Exception ignored) {}
            vibrator = null;
        }
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(autoStop);
        stopRinging();
        stopVibrating();
        if (wakeLock != null && wakeLock.isHeld()) {
            try { wakeLock.release(); } catch (Exception ignored) {}
            wakeLock = null;
        }
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(AlarmScheduler.ALARM_NOTIF_ID);
        super.onDestroy();
    }
}
