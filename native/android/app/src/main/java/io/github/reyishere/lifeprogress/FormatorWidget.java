package io.github.reyishere.lifeprogress;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.widget.RemoteViews;
import java.io.File;

/** Home screen widget: today's rings drawn by the app (widget.png) and three buttons that open the app with an action. */
public class FormatorWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, views(c));
    }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, FormatorWidget.class));
        for (int id : ids) m.updateAppWidget(id, views(c));
    }

    static RemoteViews views(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_formator);
        File f = new File(c.getFilesDir(), "widget.png");
        if (f.exists()) {
            Bitmap b = BitmapFactory.decodeFile(f.getAbsolutePath());
            if (b != null) v.setImageViewBitmap(R.id.w_img, b);
        }
        v.setOnClickPendingIntent(R.id.w_img, open(c, "open", 10));
        v.setOnClickPendingIntent(R.id.w_water, open(c, "water", 11));
        v.setOnClickPendingIntent(R.id.w_food, open(c, "food", 12));
        v.setOnClickPendingIntent(R.id.w_voice, open(c, "voice", 13));
        return v;
    }

    private static PendingIntent open(Context c, String action, int code) {
        Intent i = new Intent(c, MainActivity.class);
        i.putExtra("formatorAction", action);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
