package expo.modules.widgetapakabar

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

/** Ukuran widget dibaca dari opsi peluncur (dp, orientasi tegak). */
enum class Ukuran { KECIL, SEDANG, BESAR }

/** Warna permukaan: terang atau gelap (tema "Hitam" atau mode gelap HP). */
private class Permukaan(val latar: Int, val teks: Int, val pudar: Int, val garis: Int, val gelap: Boolean)

/**
 * Menggambar ketiga widget ApaKabaR dengan RemoteViews. Baris dan kartu ditambahkan dinamis (addView),
 * latar bersudut bulat diwarnai lewat setColorFilter sehingga tema aplikasi terbawa ke layar utama.
 */
object Penggambar {
  private const val SKEMA = "apakabar://"

  fun semua(ctx: Context) {
    val mgr = AppWidgetManager.getInstance(ctx)
    val d = DataWidget.baca(ctx)
    for (id in mgr.getAppWidgetIds(ComponentName(ctx, KabarWidget::class.java))) kabar(ctx, mgr, id, d)
    for (id in mgr.getAppWidgetIds(ComponentName(ctx, BoaboaWidget::class.java))) boaboa(ctx, mgr, id, d)
    for (id in mgr.getAppWidgetIds(ComponentName(ctx, ObrolanWidget::class.java))) obrolan(ctx, mgr, id, d)
  }

  fun jumlahTerpasang(ctx: Context): Int {
    val mgr = AppWidgetManager.getInstance(ctx)
    return listOf(KabarWidget::class.java, BoaboaWidget::class.java, ObrolanWidget::class.java)
      .sumOf { mgr.getAppWidgetIds(ComponentName(ctx, it)).size }
  }

  // ── Bantu ──────────────────────────────────────────────────────────────────────────────────────

  fun ukuran(mgr: AppWidgetManager, id: Int): Ukuran {
    val o = mgr.getAppWidgetOptions(id)
    val lebar = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0)
    val tinggi = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0)
    return when {
      lebar in 1..199 -> Ukuran.KECIL
      tinggi >= 250 -> Ukuran.BESAR
      else -> Ukuran.SEDANG
    }
  }

  private fun permukaan(ctx: Context, t: TemaWidget): Permukaan {
    val malam = (ctx.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
    return if (t.gelap || malam) Permukaan(0xFF171B20.toInt(), 0xFFE6EAEE.toInt(), 0xFF8B96A1.toInt(), 0xFF2A3139.toInt(), true)
    else Permukaan(0xFFFFFFFF.toInt(), 0xFF1B2733.toInt(), 0xFF667781.toInt(), 0xFFE3E8EE.toInt(), false)
  }

  /** Warna aksen yang tetap terbaca di permukaan gelap. */
  private fun aksen(t: TemaWidget, p: Permukaan) = if (p.gelap && !t.gelap) t.aksen else if (p.gelap) t.aksenTua else t.header

  private fun hiasan(t: TemaWidget) = when (t.hiasan) {
    "natal" -> "❄ ✦ ❄"
    "paskah" -> "✦ ✝ ✦"
    "adven" -> "✦ ✦ ✦ ✦"
    "batak" -> "◆ ◇ ◆"
    else -> ""
  }

  private fun tautan(ctx: Context, jalur: String): PendingIntent {
    val i = Intent(Intent.ACTION_VIEW, Uri.parse(SKEMA + jalur))
      .setPackage(ctx.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(ctx, jalur.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private val fmtJam = SimpleDateFormat("HH.mm", Locale.forLanguageTag("id-ID"))
  private val fmtTanggal = SimpleDateFormat("d MMM", Locale.forLanguageTag("id-ID"))

  /** "14.05" hari ini, "Kemarin", atau "3 Des" (sama dengan waktuDaftar di aplikasi). */
  fun waktu(ms: Long): String {
    if (ms <= 0L) return ""
    val k = Calendar.getInstance()
    val hari = Calendar.getInstance().apply { timeInMillis = ms }
    if (k.get(Calendar.YEAR) == hari.get(Calendar.YEAR) && k.get(Calendar.DAY_OF_YEAR) == hari.get(Calendar.DAY_OF_YEAR)) return fmtJam.format(ms)
    k.add(Calendar.DAY_OF_YEAR, -1)
    if (k.get(Calendar.YEAR) == hari.get(Calendar.YEAR) && k.get(Calendar.DAY_OF_YEAR) == hari.get(Calendar.DAY_OF_YEAR)) return "Kemarin"
    return fmtTanggal.format(ms)
  }

  private fun lencana(rv: RemoteViews, teks: String?, latar: Int, warnaTeks: Int) {
    if (teks.isNullOrEmpty()) { rv.setViewVisibility(R.id.aw_lencana_wadah, View.GONE); return }
    rv.setViewVisibility(R.id.aw_lencana_wadah, View.VISIBLE)
    rv.setInt(R.id.aw_lencana_latar, "setColorFilter", latar)
    rv.setTextViewText(R.id.aw_lencana, teks)
    rv.setTextColor(R.id.aw_lencana, warnaTeks)
  }

  /** Latar, hiasan, dan kepala bersama (widget Kabar dan Boaboa). */
  private fun dasar(ctx: Context, rv: RemoteViews, t: TemaWidget, p: Permukaan, judul: String) {
    rv.setInt(R.id.aw_latar, "setColorFilter", p.latar)
    rv.setTextViewText(R.id.aw_hiasan, hiasan(t))
    rv.setTextColor(R.id.aw_hiasan, (aksen(t, p) and 0x00FFFFFF) or 0x55000000)
    rv.setTextViewText(R.id.aw_judul, judul)
    rv.setTextColor(R.id.aw_judul, aksen(t, p))
    rv.setOnClickPendingIntent(android.R.id.background, tautan(ctx, ""))
  }

  private fun kosong(rv: RemoteViews, teks: String, p: Permukaan) {
    rv.setViewVisibility(R.id.aw_kosong, View.VISIBLE)
    rv.setTextViewText(R.id.aw_kosong, teks)
    rv.setTextColor(R.id.aw_kosong, p.pudar)
  }

  // ── Kabar Hari Ini ─────────────────────────────────────────────────────────────────────────────

  fun kabar(ctx: Context, mgr: AppWidgetManager, id: Int, d: DataWidget?) {
    val u = ukuran(mgr, id)
    val t = d?.tema ?: TemaWidget.BAWAAN
    val p = permukaan(ctx, t)
    val rv = RemoteViews(ctx.packageName, R.layout.apakabar_widget_kabar)
    dasar(ctx, rv, t, p, "Kabar Hari Ini")
    val sekarang = System.currentTimeMillis()
    val daftar = d?.kabar?.filter { it.kedaluwarsa == 0L || it.kedaluwarsa > sekarang } ?: emptyList()
    val belum = daftar.count { it.baru }
    lencana(rv, if (belum > 0 && d?.kunci != true) "$belum baru" else null, aksen(t, p), 0xFFFFFFFF.toInt())

    when {
      d == null || !d.masuk -> kosong(rv, "Masuk ke ApaKabaR untuk melihat kabar hari ini", p)
      d.kunci -> kosong(rv, if (d.kabarBelum > 0) "ApaKabaR terkunci\n${d.kabarBelum} kabar belum dilihat" else "ApaKabaR terkunci", p)
      daftar.isEmpty() -> {
        kosong(rv, "Belum ada kabar hari ini\nKetuk untuk membagikan kabar Anda", p)
        rv.setOnClickPendingIntent(android.R.id.background, tautan(ctx, "kabar"))
      }
      u == Ukuran.KECIL -> {
        // satu kartu penuh warna yang berganti tiap beberapa detik
        rv.setViewVisibility(R.id.aw_kepala, View.GONE)
        rv.setViewPadding(R.id.aw_isi, 0, 0, 0, 0)
        rv.setViewVisibility(R.id.aw_hiasan, View.GONE)
        rv.setViewVisibility(R.id.aw_flipper, View.VISIBLE)
        rv.removeAllViews(R.id.aw_flipper)
        for (k in daftar.take(6)) rv.addView(R.id.aw_flipper, kartu(ctx, k, true))
      }
      else -> {
        val per = 3
        rv.setViewVisibility(R.id.aw_baris1, View.VISIBLE)
        rv.removeAllViews(R.id.aw_baris1)
        val pertama = daftar.take(per)
        for (k in pertama) rv.addView(R.id.aw_baris1, kartu(ctx, k, false))
        if (u == Ukuran.BESAR) {
          val kedua = daftar.drop(per).take(per)
          rv.setViewVisibility(R.id.aw_baris2, View.VISIBLE)
          rv.removeAllViews(R.id.aw_baris2)
          for (k in kedua) rv.addView(R.id.aw_baris2, kartu(ctx, k, false))
          if (kedua.size < per) rv.addView(R.id.aw_baris2, kartuTulis(ctx, t, p))
        } else if (pertama.size < per) {
          rv.addView(R.id.aw_baris1, kartuTulis(ctx, t, p))
        }
      }
    }
    mgr.updateAppWidget(id, rv)
  }

  private fun ukuranTeks(n: Int, penuh: Boolean): Float = when {
    n <= 24 -> if (penuh) 19f else 14f
    n <= 60 -> if (penuh) 16f else 12.5f
    n <= 120 -> if (penuh) 14f else 11.5f
    else -> if (penuh) 12.5f else 10.5f
  }

  private fun kartu(ctx: Context, k: KabarW, penuh: Boolean): RemoteViews {
    val c = RemoteViews(ctx.packageName, if (penuh) R.layout.apakabar_widget_kartu_kabar_penuh else R.layout.apakabar_widget_kartu_kabar)
    c.setInt(R.id.aw_kartu_latar, "setColorFilter", k.latar)
    if (k.suasana.isEmpty()) c.setViewVisibility(R.id.aw_kartu_suasana, View.INVISIBLE)
    else c.setTextViewText(R.id.aw_kartu_suasana, k.suasana)
    c.setViewVisibility(R.id.aw_kartu_baru, if (k.baru) View.VISIBLE else View.GONE)
    c.setTextViewText(R.id.aw_kartu_teks, k.teks)
    c.setTextViewTextSize(R.id.aw_kartu_teks, TypedValue.COMPLEX_UNIT_SP, ukuranTeks(k.teks.length, penuh))
    c.setTextViewText(R.id.aw_kartu_nama, if (k.saya) "Anda" else k.nama)
    c.setTextViewText(R.id.aw_kartu_waktu, waktu(k.waktu))
    c.setOnClickPendingIntent(R.id.aw_kartu, tautan(ctx, "status/${Uri.encode(k.id)}"))
    return c
  }

  /** Kartu ajakan "Bagikan kabar" pengisi tempat kosong di deretan. */
  private fun kartuTulis(ctx: Context, t: TemaWidget, p: Permukaan): RemoteViews {
    val c = RemoteViews(ctx.packageName, R.layout.apakabar_widget_kartu_kabar)
    c.setInt(R.id.aw_kartu_latar, "setColorFilter", if (p.gelap) 0xFF1E2C3A.toInt() else t.aksenMuda)
    c.setViewVisibility(R.id.aw_kartu_kilau, View.GONE)
    c.setTextViewText(R.id.aw_kartu_suasana, "+")
    c.setTextColor(R.id.aw_kartu_suasana, aksen(t, p))
    c.setTextViewText(R.id.aw_kartu_teks, "Apa kabar Anda hari ini?")
    c.setTextColor(R.id.aw_kartu_teks, aksen(t, p))
    c.setTextViewTextSize(R.id.aw_kartu_teks, TypedValue.COMPLEX_UNIT_SP, 12.5f)
    c.setTextViewText(R.id.aw_kartu_nama, "Bagikan kabar")
    c.setTextColor(R.id.aw_kartu_nama, p.pudar)
    c.setTextViewText(R.id.aw_kartu_waktu, "")
    c.setOnClickPendingIntent(R.id.aw_kartu, tautan(ctx, "kabar"))
    return c
  }

  // ── Boaboa ─────────────────────────────────────────────────────────────────────────────────────

  fun boaboa(ctx: Context, mgr: AppWidgetManager, id: Int, d: DataWidget?) {
    val u = ukuran(mgr, id)
    val t = d?.tema ?: TemaWidget.BAWAAN
    val p = permukaan(ctx, t)
    val rv = RemoteViews(ctx.packageName, R.layout.apakabar_widget_boaboa)
    dasar(ctx, rv, t, p, "Boaboa")
    rv.setOnClickPendingIntent(android.R.id.background, tautan(ctx, "boaboa"))
    val baru = d?.boaboa?.count { it.baru } ?: 0
    lencana(rv, if (baru > 0) "$baru baru" else null, aksen(t, p), 0xFFFFFFFF.toInt())
    val daftar = d?.boaboa ?: emptyList()
    when {
      d == null || !d.masuk -> { rv.setViewVisibility(R.id.aw_daftar, View.GONE); kosong(rv, "Masuk ke ApaKabaR untuk melihat boaboa", p) }
      daftar.isEmpty() -> { rv.setViewVisibility(R.id.aw_daftar, View.GONE); kosong(rv, "Belum ada boaboa", p) }
      else -> {
        val n = when (u) { Ukuran.KECIL -> 1; Ukuran.SEDANG -> 2; Ukuran.BESAR -> 4 }
        rv.removeAllViews(R.id.aw_daftar)
        for (b in daftar.take(n)) {
          val r = RemoteViews(ctx.packageName, R.layout.apakabar_widget_baris_boaboa)
          r.setInt(R.id.aw_garis, "setColorFilter", if (b.baru) aksen(t, p) else p.garis)
          r.setTextViewText(R.id.aw_kanal, b.kanal)
          r.setTextColor(R.id.aw_kanal, aksen(t, p))
          r.setTextViewText(R.id.aw_waktu, waktu(b.waktu))
          r.setTextColor(R.id.aw_waktu, p.pudar)
          r.setViewVisibility(R.id.aw_baru_wadah, if (b.baru) View.VISIBLE else View.GONE)
          r.setInt(R.id.aw_baru_latar, "setColorFilter", aksen(t, p))
          r.setTextViewText(R.id.aw_judul_baris, b.judul)
          r.setTextColor(R.id.aw_judul_baris, p.teks)
          // kunci biometrik menyala: hanya judul (isi tidak dikirim JS)
          if (b.isi.isEmpty()) r.setViewVisibility(R.id.aw_cuplikan, View.GONE)
          else {
            r.setTextViewText(R.id.aw_cuplikan, b.isi)
            r.setTextColor(R.id.aw_cuplikan, p.pudar)
            r.setInt(R.id.aw_cuplikan, "setMaxLines", if (u == Ukuran.KECIL) 4 else 2)
          }
          if (u == Ukuran.KECIL) r.setInt(R.id.aw_judul_baris, "setMaxLines", 3)
          r.setOnClickPendingIntent(R.id.aw_baris, tautan(ctx, "boaboa/${Uri.encode(b.id)}"))
          rv.addView(R.id.aw_daftar, r)
        }
      }
    }
    mgr.updateAppWidget(id, rv)
  }

  // ── Obrolan ────────────────────────────────────────────────────────────────────────────────────

  fun obrolan(ctx: Context, mgr: AppWidgetManager, id: Int, d: DataWidget?) {
    val u = ukuran(mgr, id)
    val t = d?.tema ?: TemaWidget.BAWAAN
    val p = permukaan(ctx, t)
    val rv = RemoteViews(ctx.packageName, R.layout.apakabar_widget_obrolan)
    rv.setInt(R.id.aw_latar, "setColorFilter", p.latar)
    rv.setInt(R.id.aw_pita_latar, "setColorFilter", t.header)
    rv.setTextViewText(R.id.aw_hiasan, hiasan(t))
    rv.setOnClickPendingIntent(android.R.id.background, tautan(ctx, ""))
    val warnaAngka = aksen(t, p)

    if (d == null || !d.masuk) {
      kosong(rv, "Masuk ke ApaKabaR untuk melihat obrolan", p)
      mgr.updateAppWidget(id, rv)
      return
    }
    val n = d.belumBaca
    val lencanaPita = if (n > 0 && u != Ukuran.KECIL) (if (n > 99) "99+" else "$n") else null
    lencana(rv, lencanaPita, 0xFFFFFFFF.toInt(), t.header)

    if (u == Ukuran.KECIL || d.kunci || d.obrolan.isEmpty()) {
      // kecil, terkunci, atau belum ada obrolan: hanya angka belum dibaca (tanpa nama)
      rv.setViewVisibility(R.id.aw_kecil, View.VISIBLE)
      rv.setTextViewText(R.id.aw_angka, if (n == 0) "✓" else if (n > 999) "999+" else "$n")
      rv.setTextColor(R.id.aw_angka, if (n > 0) warnaAngka else p.pudar)
      rv.setTextViewText(R.id.aw_label, if (n == 0) "Tidak ada pesan baru" else "pesan belum dibaca")
      rv.setTextColor(R.id.aw_label, p.teks)
      rv.setTextViewText(R.id.aw_waktu_kecil, if (d.kunci) "Terkunci" else if (d.diperbarui > 0) "Diperbarui ${waktu(d.diperbarui)}" else "")
      rv.setTextColor(R.id.aw_waktu_kecil, p.pudar)
      if (u != Ukuran.KECIL) {
        rv.setViewVisibility(R.id.aw_tombol, View.VISIBLE)
        rv.setOnClickPendingIntent(R.id.aw_tombol, tautan(ctx, "baru"))
      }
      mgr.updateAppWidget(id, rv)
      return
    }

    rv.setViewVisibility(R.id.aw_tombol, View.VISIBLE)
    rv.setOnClickPendingIntent(R.id.aw_tombol, tautan(ctx, "baru"))
    rv.setViewVisibility(R.id.aw_daftar, View.VISIBLE)
    rv.removeAllViews(R.id.aw_daftar)
    val jumlah = if (u == Ukuran.BESAR) 5 else 3
    for (o in d.obrolan.take(jumlah)) {
      val r = RemoteViews(ctx.packageName, R.layout.apakabar_widget_baris_obrolan)
      r.setInt(R.id.aw_av_latar, "setColorFilter", o.warna)
      r.setTextViewText(R.id.aw_av_teks, o.inisial)
      r.setTextViewText(R.id.aw_nama, o.nama)
      r.setTextColor(R.id.aw_nama, p.teks)
      r.setTextViewText(R.id.aw_cuplikan, o.cuplikan)
      r.setTextColor(R.id.aw_cuplikan, if (o.belum > 0) p.teks else p.pudar)
      r.setTextViewText(R.id.aw_waktu, waktu(o.waktu))
      r.setTextColor(R.id.aw_waktu, if (o.belum > 0) warnaAngka else p.pudar)
      if (o.belum > 0) {
        r.setViewVisibility(R.id.aw_lencana_wadah, View.VISIBLE)
        r.setInt(R.id.aw_lencana_latar, "setColorFilter", warnaAngka)
        r.setTextViewText(R.id.aw_lencana, if (o.belum > 99) "99+" else "${o.belum}")
      }
      r.setOnClickPendingIntent(R.id.aw_baris, tautan(ctx, "obrolan/${Uri.encode(o.kunci)}"))
      rv.addView(R.id.aw_daftar, r)
    }
    if (u == Ukuran.BESAR) {
      val bagian = ArrayList<String>()
      if (d.kabarBelum > 0) bagian.add("${d.kabarBelum} kabar belum dilihat")
      d.boaboa.firstOrNull()?.let { bagian.add("Boaboa: ${it.judul}") }
      if (bagian.isNotEmpty()) {
        rv.setViewVisibility(R.id.aw_bawah, View.VISIBLE)
        rv.setTextViewText(R.id.aw_bawah, bagian.joinToString("  ·  "))
        rv.setTextColor(R.id.aw_bawah, warnaAngka)
        rv.setOnClickPendingIntent(R.id.aw_bawah, tautan(ctx, if (d.kabarBelum > 0) "kabar" else "boaboa"))
      }
    }
    mgr.updateAppWidget(id, rv)
  }
}
