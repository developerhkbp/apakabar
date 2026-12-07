package expo.modules.widgetapakabar

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.RelativeSizeSpan
import android.text.style.StyleSpan
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale

/** Ukuran widget dibaca dari opsi peluncur (dp, orientasi tegak). */
enum class Ukuran { KECIL, SEDANG, BESAR }

/**
 * Menggambar ketiga widget ApaKabaR dengan RemoteViews. Baris dan kartu ditambahkan dinamis (addView),
 * latar bersudut bulat diwarnai lewat setColorFilter sehingga tema aplikasi terbawa ke layar utama.
 *
 * Gaya: permukaan datar (tanpa gradasi/kilau) dengan netral yang condong ke rona tema; aksen tema dipakai hemat
 * (judul, penanda belum dibaca, nama kanal, tombol tulis); hierarki lewat ukuran dan tebal huruf, bukan kapsul.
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

  /** Palet terang atau malam (tema "Hitam" atau mode gelap HP); dirancang per tema di src/widget.ts. */
  private fun permukaan(ctx: Context, t: TemaWidget): PaletWidget {
    val malam = (ctx.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
    return if (t.gelap || malam) t.malam else t.terang
  }

  /**
   * Hiasan musiman kecil di samping judul (sama dengan HIASAN_WIDGET di src/widget.ts): tanda padat berwarna.
   * Natal: bintang emas. Adven: empat lilin. Paskah: matahari fajar. Batak: tiga bolit (merah, hitam, putih).
   */
  private fun hiasan(t: TemaWidget, p: PaletWidget): List<Pair<String, Int>> {
    val g = p.gelap
    val tanda: List<Pair<String, Long>> = when (t.hiasan) {
      "natal" -> listOf("✦" to (if (g) 0xFFE3C06A else 0xFFB8862B))
      "adven" -> {
        val ungu = if (g) 0xFFB08DD6 else 0xFF8B63B5
        val gaudete = if (g) 0xFFE7A5C9 else 0xFFD58DB7
        listOf("▮" to ungu, "▮" to ungu, "▮" to gaudete, "▮" to ungu)
      }
      "paskah" -> listOf("✹" to (if (g) 0xFFEFCF7A else 0xFFC99A2E))
      "batak" ->
        if (g) listOf("◆" to 0xFFE57B72, "◇" to 0xFFF2EBE9, "◆" to 0xFFF2EBE9)
        else listOf("◆" to 0xFFA61B1B, "◆" to 0xFF1A1414, "◇" to 0xFF1A1414)
      else -> emptyList()
    }
    return tanda.map { (c, w) -> c to w.toInt() }
  }

  /** Judul bertinta aksen + hiasan musiman kecil sesudahnya (span berwarna, tanpa transparansi). */
  private fun judulBerhias(judul: String, t: TemaWidget, p: PaletWidget): CharSequence {
    val tanda = hiasan(t, p)
    if (tanda.isEmpty()) return judul
    val sb = SpannableStringBuilder(judul).append("  ")
    tanda.forEachIndexed { i, (c, w) ->
      if (i > 0) sb.append("\u2009")
      val awal = sb.length
      sb.append(c)
      sb.setSpan(ForegroundColorSpan(w), awal, sb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
      sb.setSpan(RelativeSizeSpan(0.64f), awal, sb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    }
    return sb
  }

  /** Teks tebal bila `tebal` (judul boaboa baru, nama obrolan belum dibaca); dasar tata letak = sans-serif-medium. */
  private fun tebalBila(teks: String, tebal: Boolean): CharSequence {
    if (!tebal || teks.isEmpty()) return teks
    val sb = SpannableStringBuilder(teks)
    sb.setSpan(StyleSpan(Typeface.BOLD), 0, sb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    return sb
  }

  /** Selubung datar 10% hitam di atas warna status agar teks putih tetap terbaca (pengganti lapisan kilau). */
  private fun selubung(c: Int): Int {
    val f = 0.9f
    return Color.rgb((Color.red(c) * f).toInt(), (Color.green(c) * f).toInt(), (Color.blue(c) * f).toInt())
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

  /** Jumlah baru di kepala: titik aksen kecil + "n baru" (tanpa kapsul). 0 = disembunyikan. */
  private fun jumlah(rv: RemoteViews, n: Int, p: PaletWidget) {
    if (n <= 0) { rv.setViewVisibility(R.id.aw_jumlah_wadah, View.GONE); return }
    rv.setViewVisibility(R.id.aw_jumlah_wadah, View.VISIBLE)
    rv.setInt(R.id.aw_jumlah_titik, "setColorFilter", p.aksen)
    rv.setTextViewText(R.id.aw_jumlah, (if (n > 99) "99+" else "$n") + " baru")
    rv.setTextColor(R.id.aw_jumlah, p.pudar)
  }

  /** Latar dan kepala bersama ketiga widget: logo, judul bertinta aksen + hiasan musiman. */
  private fun dasar(ctx: Context, rv: RemoteViews, t: TemaWidget, p: PaletWidget, judul: String) {
    rv.setInt(R.id.aw_latar, "setColorFilter", p.latar)
    rv.setTextViewText(R.id.aw_judul, judulBerhias(judul, t, p))
    rv.setTextColor(R.id.aw_judul, p.aksen)
    rv.setOnClickPendingIntent(android.R.id.background, tautan(ctx, ""))
  }

  private fun kosong(rv: RemoteViews, teks: String, p: PaletWidget) {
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
    jumlah(rv, if (d?.kunci != true) belum else 0, p)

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
          if (kedua.size < per) rv.addView(R.id.aw_baris2, kartuTulis(ctx, p))
        } else if (pertama.size < per) {
          rv.addView(R.id.aw_baris1, kartuTulis(ctx, p))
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
    // warna status adalah konten: dipakai apa adanya, hanya diberi selubung datar tipis
    c.setInt(R.id.aw_kartu_latar, "setColorFilter", selubung(k.latar))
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
  private fun kartuTulis(ctx: Context, p: PaletWidget): RemoteViews {
    val c = RemoteViews(ctx.packageName, R.layout.apakabar_widget_kartu_kabar)
    c.setInt(R.id.aw_kartu_latar, "setColorFilter", p.lembut)
    c.setTextViewText(R.id.aw_kartu_suasana, "+")
    c.setTextColor(R.id.aw_kartu_suasana, p.aksen)
    c.setTextViewText(R.id.aw_kartu_teks, "Apa kabar Anda hari ini?")
    c.setTextColor(R.id.aw_kartu_teks, p.teks)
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
    jumlah(rv, baru, p)
    val daftar = d?.boaboa ?: emptyList()
    when {
      d == null || !d.masuk -> { rv.setViewVisibility(R.id.aw_daftar, View.GONE); kosong(rv, "Masuk ke ApaKabaR untuk melihat boaboa", p) }
      daftar.isEmpty() -> { rv.setViewVisibility(R.id.aw_daftar, View.GONE); kosong(rv, "Belum ada boaboa", p) }
      else -> {
        val n = when (u) { Ukuran.KECIL -> 1; Ukuran.SEDANG -> 2; Ukuran.BESAR -> 4 }
        rv.removeAllViews(R.id.aw_daftar)
        for (b in daftar.take(n)) {
          val r = RemoteViews(ctx.packageName, R.layout.apakabar_widget_baris_boaboa)
          // pita tipis di kiri: aksen bila baru, garis rambut bila sudah dibaca (pengganti kapsul "BARU")
          r.setInt(R.id.aw_garis, "setColorFilter", if (b.baru) p.aksen else p.garis)
          r.setTextViewText(R.id.aw_kanal, b.kanal)
          r.setTextColor(R.id.aw_kanal, p.aksen)
          r.setTextViewText(R.id.aw_waktu, waktu(b.waktu))
          r.setTextColor(R.id.aw_waktu, p.pudar)
          r.setTextViewText(R.id.aw_judul_baris, tebalBila(b.judul, b.baru))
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
    dasar(ctx, rv, t, p, "Obrolan")

    if (d == null || !d.masuk) {
      kosong(rv, "Masuk ke ApaKabaR untuk melihat obrolan", p)
      mgr.updateAppWidget(id, rv)
      return
    }
    val n = d.belumBaca
    jumlah(rv, if (u != Ukuran.KECIL) n else 0, p)
    if (u != Ukuran.KECIL) {
      // tombol tulis: satu lingkaran aksen padat dengan tanda tambah
      rv.setViewVisibility(R.id.aw_tombol, View.VISIBLE)
      rv.setInt(R.id.aw_tombol_latar, "setColorFilter", p.aksen)
      rv.setInt(R.id.aw_tombol_ikon, "setColorFilter", p.diAksen)
      rv.setOnClickPendingIntent(R.id.aw_tombol, tautan(ctx, "baru"))
    }

    if (u == Ukuran.KECIL || d.kunci || d.obrolan.isEmpty()) {
      // kecil, terkunci, atau belum ada obrolan: hanya angka belum dibaca (tanpa nama)
      rv.setViewVisibility(R.id.aw_kecil, View.VISIBLE)
      rv.setTextViewText(R.id.aw_angka, if (n == 0) "✓" else if (n > 999) "999+" else "$n")
      rv.setTextColor(R.id.aw_angka, if (n > 0) p.aksen else p.pudar)
      rv.setTextViewText(R.id.aw_label, if (n == 0) "Tidak ada pesan baru" else "pesan belum dibaca")
      rv.setTextColor(R.id.aw_label, p.teks)
      rv.setTextViewText(R.id.aw_waktu_kecil, if (d.kunci) "Terkunci" else if (d.diperbarui > 0) "Diperbarui ${waktu(d.diperbarui)}" else "")
      rv.setTextColor(R.id.aw_waktu_kecil, p.pudar)
      mgr.updateAppWidget(id, rv)
      return
    }

    rv.setViewVisibility(R.id.aw_daftar, View.VISIBLE)
    rv.removeAllViews(R.id.aw_daftar)
    val banyak = if (u == Ukuran.BESAR) 5 else 3
    for (o in d.obrolan.take(banyak)) {
      val r = RemoteViews(ctx.packageName, R.layout.apakabar_widget_baris_obrolan)
      // lingkaran inisial rona redup: terang = lingkaran muda + huruf tua, gelap = lingkaran tua + huruf muda
      val muda = o.warnaMuda
      val lingkaran = if (muda == null || p.gelap) o.warna else muda
      val huruf = if (muda == null) 0xFFFFFFFF.toInt() else if (p.gelap) muda else o.warna
      r.setInt(R.id.aw_av_latar, "setColorFilter", lingkaran)
      r.setTextViewText(R.id.aw_av_teks, o.inisial)
      r.setTextColor(R.id.aw_av_teks, huruf)
      r.setTextViewText(R.id.aw_nama, tebalBila(o.nama, o.belum > 0))
      r.setTextColor(R.id.aw_nama, p.teks)
      r.setTextViewText(R.id.aw_cuplikan, o.cuplikan)
      r.setTextColor(R.id.aw_cuplikan, if (o.belum > 0) p.teks else p.pudar)
      r.setTextViewText(R.id.aw_waktu, waktu(o.waktu))
      r.setTextColor(R.id.aw_waktu, if (o.belum > 0) p.aksen else p.pudar)
      if (o.belum > 0) {
        // angka belum dibaca: latar aksen padat
        r.setViewVisibility(R.id.aw_lencana_wadah, View.VISIBLE)
        r.setInt(R.id.aw_lencana_latar, "setColorFilter", p.aksen)
        r.setTextViewText(R.id.aw_lencana, if (o.belum > 99) "99+" else "${o.belum}")
        r.setTextColor(R.id.aw_lencana, p.diAksen)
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
        rv.setTextColor(R.id.aw_bawah, p.aksen)
        rv.setOnClickPendingIntent(R.id.aw_bawah, tautan(ctx, if (d.kabarBelum > 0) "kabar" else "boaboa"))
      }
    }
    mgr.updateAppWidget(id, rv)
  }
}
