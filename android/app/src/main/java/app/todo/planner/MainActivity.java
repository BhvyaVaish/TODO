package app.todo.planner;

import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Must register custom plugins before super.onCreate
        registerPlugin(WidgetBridgePlugin.class);
        registerPlugin(TodoNativePlugin.class);
        super.onCreate(savedInstanceState);

        // Apply matching botanical background and safe system-bar insets (Android 15 edge-to-edge safe)
        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
            == Configuration.UI_MODE_NIGHT_YES;
        int bg = night ? 0xFF141C17 : 0xFFF5F2DD;
        window.setStatusBarColor(bg);
        window.setNavigationBarColor(bg);
        WindowInsetsControllerCompat ctrl = new WindowInsetsControllerCompat(window, window.getDecorView());
        ctrl.setAppearanceLightStatusBars(!night);
        ctrl.setAppearanceLightNavigationBars(!night);

        View content = findViewById(android.R.id.content);
        if (content != null) {
            content.setBackgroundColor(bg);
            ViewCompat.setOnApplyWindowInsetsListener(content, (v, insets) -> {
                Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return insets;
            });
        }

        handleIncomingIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent);
    }

    private void handleIncomingIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (Intent.ACTION_SEND.equals(action)) {
            TodoNativePlugin.dispatchShare(this, intent);
            intent.setAction(null);
            return;
        }
        String noteId = intent.getStringExtra("todo_note_id");
        if (noteId != null && !noteId.isEmpty()) {
            TodoNativePlugin.dispatchOpenNote(noteId);
            intent.removeExtra("todo_note_id");
            return;
        }
        String todoAction = intent.getStringExtra("todo_action");
        if (todoAction != null && !todoAction.isEmpty()) {
            TodoNativePlugin.dispatchShortcutAction(todoAction);
            intent.removeExtra("todo_action");
            return;
        }
        Uri data = intent.getData();
        if (Intent.ACTION_VIEW.equals(action) && data != null) {
            String scheme = data.getScheme();
            if ("app.todo.planner".equals(scheme) || "https".equals(scheme) || "http".equals(scheme)) {
                String shortcut = data.getQueryParameter("shortcut");
                if (shortcut != null && !shortcut.isEmpty()) {
                    TodoNativePlugin.dispatchShortcutAction(shortcut);
                } else {
                    TodoNativePlugin.dispatchInviteUrl(data.toString());
                }
                intent.setData(null);
            }
        }
    }
}
