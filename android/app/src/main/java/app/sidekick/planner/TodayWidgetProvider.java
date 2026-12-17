package app.sidekick.planner;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.widget.RemoteViews;

public class TodayWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_TOGGLE = "app.sidekick.planner.WIDGET_TOGGLE";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) update(context, manager, id);
        manager.notifyAppWidgetViewDataChanged(ids, R.id.widget_list);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (ACTION_TOGGLE.equals(intent.getAction())) {
            String kind = intent.getStringExtra("k");
            String id = intent.getStringExtra("id");
            if (kind != null && id != null) {
                WidgetStore.toggle(context, kind, id);
                refreshAll(context);
            }
        }
    }

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, TodayWidgetProvider.class));
        if (ids == null || ids.length == 0) return;
        for (int id : ids) update(context, manager, id);
        manager.notifyAppWidgetViewDataChanged(ids, R.id.widget_list);
    }

    static void update(Context context, AppWidgetManager manager, int widgetId) {
        RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.widget_today);

        Intent svc = new Intent(context, TodayWidgetService.class);
        svc.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        svc.setData(Uri.parse(svc.toUri(Intent.URI_INTENT_SCHEME)));
        rv.setRemoteAdapter(R.id.widget_list, svc);
        rv.setEmptyView(R.id.widget_list, R.id.widget_empty);

        Intent tpl = new Intent(context, TodayWidgetProvider.class);
        tpl.setAction(ACTION_TOGGLE);
        int mutable = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0;
        rv.setPendingIntentTemplate(R.id.widget_list,
            PendingIntent.getBroadcast(context, 0, tpl, PendingIntent.FLAG_UPDATE_CURRENT | mutable));

        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(context, 1, open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(R.id.widget_header, openPi);
        rv.setOnClickPendingIntent(R.id.widget_empty, openPi);

        int[] c = WidgetStore.counts(context);
        rv.setTextViewText(R.id.widget_count, c[1] == 0 ? "" : c[0] + " / " + c[1]);
        manager.updateAppWidget(widgetId, rv);
    }
}
