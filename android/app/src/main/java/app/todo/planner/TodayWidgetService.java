package app.todo.planner;

import android.content.Context;
import android.content.Intent;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.text.style.StrikethroughSpan;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import androidx.core.content.ContextCompat;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

public class TodayWidgetService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Factory(getApplicationContext());
    }

    static class Factory implements RemoteViewsFactory {
        private final Context ctx;
        private List<JSONObject> items = new ArrayList<>();

        Factory(Context ctx) { this.ctx = ctx; }

        @Override public void onCreate() { }
        @Override public void onDataSetChanged() { items = WidgetStore.itemsForToday(ctx); }
        @Override public void onDestroy() { items.clear(); }
        @Override public int getCount() { return items.size(); }

        @Override
        public RemoteViews getViewAt(int position) {
            if (position < 0 || position >= items.size()) return null;
            JSONObject it = items.get(position);
            boolean done = it.optInt("dn", 0) == 1;
            String text = it.optString("x", "");
            String time = it.optString("tm", "");
            boolean habit = "h".equals(it.optString("k"));
            int prio = it.optInt("p", 0);

            RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_item);
            String prefix = (!done && prio == 2) ? "★ " : ((!done && prio == 1) ? "◆ " : "");
            SpannableString label = new SpannableString(prefix + text);
            if (!prefix.isEmpty()) {
                int pColor = prio == 2 ? R.color.sk_widget_accent : R.color.sk_widget_muted;
                label.setSpan(new ForegroundColorSpan(ContextCompat.getColor(ctx, pColor)), 0, prefix.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            }
            if (done) label.setSpan(new StrikethroughSpan(), 0, label.length(), 0);
            rv.setTextViewText(R.id.item_text, label);
            int colorRes = done ? R.color.sk_widget_muted : R.color.sk_widget_ink;
            rv.setTextColor(R.id.item_text, ContextCompat.getColor(ctx, colorRes));
            rv.setTextColor(R.id.item_time, ContextCompat.getColor(ctx, R.color.sk_widget_muted));
            rv.setTextViewText(R.id.item_time, time.isEmpty() ? (habit ? "habit" : "") : time);
            rv.setImageViewResource(R.id.item_check, done ? R.drawable.ic_check_on : R.drawable.ic_check_off);

            Intent fill = new Intent();
            fill.putExtra("k", it.optString("k"));
            fill.putExtra("id", it.optString("id"));
            rv.setOnClickFillInIntent(R.id.item_root, fill);
            return rv;
        }

        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int position) { return position; }
        @Override public boolean hasStableIds() { return false; }
    }
}
