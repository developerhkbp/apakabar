package expo.modules.widgetapakabar

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Jembatan widget layar utama (padanan WidgetApaKabaRModule.swift).
 * JS menulis satu JSON ringkas; modul ini menyimpannya lalu menggambar ulang semua widget yang terpasang.
 */
class WidgetApaKabaRModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext?.applicationContext ?: throw IllegalStateException("Konteks aplikasi belum siap")

  private fun kelas(jenis: String): Class<*>? = when (jenis) {
    "kabar" -> KabarWidget::class.java
    "boaboa" -> BoaboaWidget::class.java
    "obrolan" -> ObrolanWidget::class.java
    else -> null
  }

  override fun definition() = ModuleDefinition {
    Name("WidgetApaKabaR")

    AsyncFunction("simpanDataWidget") { json: String ->
      DataWidget.simpan(ctx, json)
      Penggambar.semua(ctx)
    }

    AsyncFunction("segarkanWidget") {
      Penggambar.semua(ctx)
    }

    AsyncFunction("hapusDataWidget") {
      DataWidget.hapus(ctx)
      Penggambar.semua(ctx)
    }

    Function("bisaPasangWidget") {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && AppWidgetManager.getInstance(ctx).isRequestPinAppWidgetSupported
    }

    /** Peluncur menampilkan dialog "Tambahkan ke layar utama"; true bila permintaan diterima peluncur. */
    AsyncFunction("mintaPasangWidget") { jenis: String ->
      val k = kelas(jenis)
      if (k == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@AsyncFunction false
      val mgr = AppWidgetManager.getInstance(ctx)
      if (!mgr.isRequestPinAppWidgetSupported) return@AsyncFunction false
      mgr.requestPinAppWidget(ComponentName(ctx, k), null, null)
    }

    AsyncFunction("jumlahTerpasang") {
      Penggambar.jumlahTerpasang(ctx)
    }
  }
}
