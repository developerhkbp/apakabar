package expo.modules.widgetapakabar

import android.content.Context
import android.graphics.Color
import org.json.JSONArray
import org.json.JSONObject

/**
 * Permukaan widget satu mode (terang/malam), dipilih per tema di src/widget.ts (PALET_WIDGET).
 * Datar tanpa gradasi; aksen hanya untuk judul, penanda belum dibaca, nama kanal, dan tombol tulis.
 */
class PaletWidget(
  val latar: Int,
  /** isian lembut (kartu "Bagikan kabar") */
  val lembut: Int,
  val garis: Int,
  val pudar: Int,
  val teks: Int,
  val aksen: Int,
  /** teks di atas aksen padat */
  val diAksen: Int,
  val gelap: Boolean,
) {
  companion object {
    /** Cadangan bila data lama belum membawa palet: tema Standar. */
    val TERANG = PaletWidget(
      0xFFF5F8FB.toInt(), 0xFFE8EEF5.toInt(), 0xFFE0E6ED.toInt(), 0xFF5E6D7B.toInt(),
      0xFF15202B.toInt(), 0xFF0B4F8A.toInt(), 0xFFFFFFFF.toInt(), false,
    )
    val MALAM = PaletWidget(
      0xFF11161C.toInt(), 0xFF1A222C.toInt(), 0xFF242D38.toInt(), 0xFF8C99A6.toInt(),
      0xFFE3E9EF.toInt(), 0xFF8DB8E6.toInt(), 0xFF11161C.toInt(), true,
    )
  }
}

/** Warna tema aplikasi yang sedang dipilih (ditulis JS dari src/tema.tsx dan src/widget.ts). */
class TemaWidget(
  val nama: String,
  val header: Int,
  val aksen: Int,
  val aksenTua: Int,
  val aksenMuda: Int,
  val gelap: Boolean,
  /** natal | paskah | adven | batak | "" — hiasan musiman kecil di samping judul widget. */
  val hiasan: String,
  val terang: PaletWidget,
  val malam: PaletWidget,
) {
  companion object {
    val BAWAAN = TemaWidget(
      "standar", 0xFF0B4F8A.toInt(), 0xFF1976D2.toInt(), 0xFF0B4F8A.toInt(), 0xFFE3F0FD.toInt(), false, "",
      PaletWidget.TERANG, PaletWidget.MALAM,
    )
  }
}

/** `warna` = rona tua, `warnaMuda` = rona muda lingkaran inisial (null pada data lama: lingkaran `warna` + huruf putih). */
class ObrolanW(
  val kunci: String, val nama: String, val inisial: String, val warna: Int, val warnaMuda: Int?, val waktu: Long,
  val belum: Int, val cuplikan: String, val grup: Boolean,
)

class KabarW(
  val id: String, val nama: String, val teks: String, val suasana: String, val latar: Int,
  val waktu: Long, val kedaluwarsa: Long, val baru: Boolean, val saya: Boolean,
)

class BoaboaW(val id: String, val judul: String, val isi: String, val kanal: String, val waktu: Long, val baru: Boolean)

/**
 * Ringkasan untuk widget, ditulis JS (src/widget.ts) sebagai satu JSON di SharedPreferences privat aplikasi.
 * Isi pesan hanya ada bila pengguna menyalakan "Tampilkan cuplikan pesan" dan kunci biometrik mati.
 */
class DataWidget(
  val masuk: Boolean,
  val diperbarui: Long,
  val tema: TemaWidget,
  /** Kunci biometrik menyala: widget hanya menampilkan jumlah, tanpa nama atau isi. */
  val kunci: Boolean,
  val belumBaca: Int,
  val obrolan: List<ObrolanW>,
  val kabar: List<KabarW>,
  val kabarBelum: Int,
  val boaboa: List<BoaboaW>,
  val boaboaBaru: Int,
) {
  companion object {
    private const val PREFS = "apakabar_widget"
    private const val KUNCI = "data"

    fun simpan(ctx: Context, json: String) {
      ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KUNCI, json).commit()
    }

    fun hapus(ctx: Context) {
      ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().commit()
    }

    fun baca(ctx: Context): DataWidget? {
      val s = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KUNCI, null) ?: return null
      return try { urai(JSONObject(s)) } catch (e: Exception) { null }
    }

    private fun warna(s: String?, cadangan: Int): Int =
      try { if (s.isNullOrEmpty()) cadangan else Color.parseColor(s) } catch (e: Exception) { cadangan }

    private fun warnaAtauNull(s: String?): Int? =
      try { if (s.isNullOrEmpty()) null else Color.parseColor(s) } catch (e: Exception) { null }

    private fun palet(o: JSONObject?, cadangan: PaletWidget, gelap: Boolean): PaletWidget {
      if (o == null) return cadangan
      return PaletWidget(
        latar = warna(o.optString("latar"), cadangan.latar),
        lembut = warna(o.optString("lembut"), cadangan.lembut),
        garis = warna(o.optString("garis"), cadangan.garis),
        pudar = warna(o.optString("pudar"), cadangan.pudar),
        teks = warna(o.optString("teks"), cadangan.teks),
        aksen = warna(o.optString("aksen"), cadangan.aksen),
        diAksen = warna(o.optString("diAksen"), cadangan.diAksen),
        gelap = gelap,
      )
    }

    private fun daftar(a: JSONArray?): List<JSONObject> {
      if (a == null) return emptyList()
      val hasil = ArrayList<JSONObject>(a.length())
      for (i in 0 until a.length()) a.optJSONObject(i)?.let { hasil.add(it) }
      return hasil
    }

    private fun urai(o: JSONObject): DataWidget {
      val t = o.optJSONObject("tema")
      val b = TemaWidget.BAWAAN
      val tema = if (t == null) b else TemaWidget(
        nama = t.optString("nama", b.nama),
        header = warna(t.optString("header"), b.header),
        aksen = warna(t.optString("aksen"), b.aksen),
        aksenTua = warna(t.optString("aksenTua"), b.aksenTua),
        aksenMuda = warna(t.optString("aksenMuda"), b.aksenMuda),
        gelap = t.optBoolean("gelap", false),
        hiasan = t.optString("hiasan", ""),
        terang = palet(t.optJSONObject("terang"), PaletWidget.TERANG, gelap = t.optBoolean("gelap", false)),
        malam = palet(t.optJSONObject("malam"), PaletWidget.MALAM, gelap = true),
      )
      return DataWidget(
        masuk = o.optBoolean("masuk", false),
        diperbarui = o.optLong("diperbarui", 0L),
        tema = tema,
        kunci = o.optBoolean("kunci", false),
        belumBaca = o.optInt("belumBaca", 0),
        obrolan = daftar(o.optJSONArray("obrolan")).map {
          ObrolanW(
            kunci = it.optString("kunci"), nama = it.optString("nama"), inisial = it.optString("inisial", "?"),
            warna = warna(it.optString("warna"), tema.aksen), warnaMuda = warnaAtauNull(it.optString("warnaMuda")),
            waktu = it.optLong("waktu", 0L), belum = it.optInt("belum", 0),
            cuplikan = it.optString("cuplikan"), grup = it.optBoolean("grup", false),
          )
        },
        kabar = daftar(o.optJSONArray("kabar")).map {
          KabarW(
            id = it.optString("id"), nama = it.optString("nama"), teks = it.optString("teks"), suasana = it.optString("suasana"),
            latar = warna(it.optString("latar"), 0xFF0B4F8A.toInt()), waktu = it.optLong("waktu", 0L),
            kedaluwarsa = it.optLong("kedaluwarsa", 0L), baru = it.optBoolean("baru", false), saya = it.optBoolean("saya", false),
          )
        },
        kabarBelum = o.optInt("kabarBelum", 0),
        boaboa = daftar(o.optJSONArray("boaboa")).map {
          BoaboaW(
            id = it.optString("id"), judul = it.optString("judul"), isi = it.optString("isi"), kanal = it.optString("kanal"),
            waktu = it.optLong("waktu", 0L), baru = it.optBoolean("baru", false),
          )
        },
        boaboaBaru = o.optInt("boaboaBaru", 0),
      )
    }
  }
}
