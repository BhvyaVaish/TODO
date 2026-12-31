package app.todo.planner;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.TextView;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Full-screen ringing alarm UI displayed over the lock screen when an alarmed reminder fires. */
public class AlarmActivity extends Activity {
    private String key = "";
    private String title = "TODO Alarm";
    private String body = "";
    private String kind = "t";
    private String itemId = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
            KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
            if (km != null) km.requestDismissKeyguard(this, null);
        } else {
            getWindow().addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                    | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD
            );
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setContentView(R.layout.activity_alarm);

        Intent i = getIntent();
        key = i.getStringExtra("key") != null ? i.getStringExtra("key") : "";
        title = i.getStringExtra("title") != null ? i.getStringExtra("title") : "TODO Alarm";
        body = i.getStringExtra("body") != null ? i.getStringExtra("body") : "";
        kind = i.getStringExtra("kind") != null ? i.getStringExtra("kind") : "t";
        itemId = i.getStringExtra("itemId") != null ? i.getStringExtra("itemId") : "";

        TextView timeTv = findViewById(R.id.alarm_time);
        TextView titleTv = findViewById(R.id.alarm_title);
        TextView bodyTv = findViewById(R.id.alarm_body);
        Button stopBtn = findViewById(R.id.alarm_stop);
        Button snoozeBtn = findViewById(R.id.alarm_snooze);
        Button actBtn = findViewById(R.id.alarm_action);

        timeTv.setText(new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date()));
        titleTv.setText(title);
        bodyTv.setText(body.isEmpty() ? ("n".equals(kind) ? "Note alarm" : "Scheduled alarm") : body);

        stopBtn.setOnClickListener(v -> {
            AlarmReceiver.stopAlarm(this);
            AlarmStore.remove(this, key);
            finish();
        });

        snoozeBtn.setOnClickListener(v -> {
            Intent snz = new Intent(this, AlarmReceiver.class);
            snz.setAction(AlarmScheduler.ACTION_SNOOZE);
            snz.putExtra("key", key);
            snz.putExtra("title", title);
            snz.putExtra("body", body);
            snz.putExtra("kind", kind);
            snz.putExtra("itemId", itemId);
            sendBroadcast(snz);
            finish();
        });

        if ("t".equals(kind) && !itemId.isEmpty()) {
            actBtn.setVisibility(View.VISIBLE);
            actBtn.setText("Mark done");
            actBtn.setOnClickListener(v -> {
                Intent dn = new Intent(this, AlarmReceiver.class);
                dn.setAction(AlarmScheduler.ACTION_DONE);
                dn.putExtra("key", key);
                dn.putExtra("kind", kind);
                dn.putExtra("itemId", itemId);
                sendBroadcast(dn);
                finish();
            });
        } else if ("n".equals(kind) && !itemId.isEmpty()) {
            actBtn.setVisibility(View.VISIBLE);
            actBtn.setText("Open note");
            actBtn.setOnClickListener(v -> {
                AlarmReceiver.stopAlarm(this);
                AlarmStore.remove(this, key);
                Intent open = new Intent(this, MainActivity.class);
                open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                open.putExtra("todo_note_id", itemId);
                startActivity(open);
                finish();
            });
        } else {
            actBtn.setVisibility(View.GONE);
        }
    }
}
