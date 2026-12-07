package expo.modules.widgetapakabar

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle

/** Widget "Kabar Hari Ini": status terbaru orang-orang (yang belum dilihat lebih dulu). */
class KabarWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    val d = DataWidget.baca(context)
    for (id in appWidgetIds) Penggambar.kabar(context, appWidgetManager, id, d)
  }

  override fun onAppWidgetOptionsChanged(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int, newOptions: Bundle) {
    Penggambar.kabar(context, appWidgetManager, appWidgetId, DataWidget.baca(context))
  }
}

/** Widget "Boaboa": pengumuman resmi terbaru. */
class BoaboaWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    val d = DataWidget.baca(context)
    for (id in appWidgetIds) Penggambar.boaboa(context, appWidgetManager, id, d)
  }

  override fun onAppWidgetOptionsChanged(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int, newOptions: Bundle) {
    Penggambar.boaboa(context, appWidgetManager, appWidgetId, DataWidget.baca(context))
  }
}

/** Widget "Obrolan": jumlah belum dibaca dan obrolan terakhir (isi pesan hanya bila diizinkan). */
class ObrolanWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    val d = DataWidget.baca(context)
    for (id in appWidgetIds) Penggambar.obrolan(context, appWidgetManager, id, d)
  }

  override fun onAppWidgetOptionsChanged(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int, newOptions: Bundle) {
    Penggambar.obrolan(context, appWidgetManager, appWidgetId, DataWidget.baca(context))
  }
}
