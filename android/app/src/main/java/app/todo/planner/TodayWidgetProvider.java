package app.todo.planner;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

public class TodayWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_TOGGLE = "app.todo.planner.WIDGET_TOGGLE";
    public static final String ACTION_REFRESH = "app.todo.planner.WIDGET_REFRESH";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) update(context, manager, id);
        manager.notifyAppWidgetViewDataChanged(ids, R.id.widget_list);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int widgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, manager, widgetId, newOptions);
        update(context, manager, widgetId);
        manager.notifyAppWidgetViewDataChanged(new int[] { widgetId }, R.id.widget_list);
    }

    private static int dp(Context context, float value) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value, context.getResources().getDisplayMetrics()));
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_TOGGLE.equals(action)) {
            String kind = intent.getStringExtra("k");
            String id = intent.getStringExtra("id");
            if (kind != null && id != null) {
                WidgetStore.toggle(context, kind, id);
                refreshAll(context);
            }
        } else if (ACTION_REFRESH.equals(action)
            || Intent.ACTION_DATE_CHANGED.equals(action)
            || Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(action)) {
            refreshAll(context);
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
        rv.setPendingIntentTemplate(
            R.id.widget_list,
            PendingIntent.getBroadcast(context, 0, tpl, PendingIntent.FLAG_UPDATE_CURRENT | mutable)
        );

        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(
            context, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        rv.setOnClickPendingIntent(R.id.widget_title, openPi);
        rv.setOnClickPendingIntent(R.id.widget_empty, openPi);

        Intent add = new Intent(context, MainActivity.class);
        add.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        add.putExtra("todo_action", "new_task");
        PendingIntent addPi = PendingIntent.getActivity(
            context, 2, add, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        rv.setOnClickPendingIntent(R.id.widget_add, addPi);

        Intent ref = new Intent(context, TodayWidgetProvider.class);
        ref.setAction(ACTION_REFRESH);
        PendingIntent refPi = PendingIntent.getBroadcast(
            context, 3, ref, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        rv.setOnClickPendingIntent(R.id.widget_refresh, refPi);

        Bundle opts = manager.getAppWidgetOptions(widgetId);
        int minH = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 100) : 100;
        int minW = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 220) : 220;
        boolean compactH = minH > 0 && minH < 95;
        boolean narrowW = minW > 0 && minW < 170;

        int padX = dp(context, narrowW ? 8 : 10);
        int padY = dp(context, compactH ? 5 : 8);
        rv.setViewPadding(R.id.widget_root, padX, padY, padX, padY);
        rv.setViewPadding(R.id.widget_header, 0, 0, 0, dp(context, compactH ? 1 : 3));
        rv.setViewVisibility(R.id.widget_refresh, narrowW ? View.GONE : View.VISIBLE);

        int[] c = WidgetStore.counts(context);
        rv.setTextViewText(R.id.widget_count, c[1] == 0 ? "" : c[0] + "/" + c[1]);

        String next = WidgetStore.nextDeadlineLabel(context);
        if (!compactH && next != null && !next.isEmpty()) {
            rv.setTextViewText(R.id.widget_next, next);
            rv.setViewVisibility(R.id.widget_next, View.VISIBLE);
            Intent dates = new Intent(context, MainActivity.class);
            dates.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            dates.putExtra("todo_action", "dates");
            PendingIntent datesPi = PendingIntent.getActivity(
                context, 4, dates, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            rv.setOnClickPendingIntent(R.id.widget_next, datesPi);
        } else {
            rv.setViewVisibility(R.id.widget_next, View.GONE);
        }

        manager.updateAppWidget(widgetId, rv);
    }
}
