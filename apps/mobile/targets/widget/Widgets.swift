import SwiftUI
import WidgetKit

struct EntriApaKabaR: TimelineEntry {
  let date: Date
  let data: DataW?
  /// Urutan kartu kabar yang tampil di ukuran kecil (berganti tiap entri).
  let geser: Int
}

/// Penyedia timeline bersama. Data dibaca dari App Group; aplikasi memanggil reloadAllTimelines setiap ada perubahan.
struct PenyediaApaKabaR: TimelineProvider {
  /// Widget Kabar: beberapa entri berurutan agar kartu kecil berganti tiap 20 menit.
  let putar: Bool

  func placeholder(in context: Context) -> EntriApaKabaR {
    EntriApaKabaR(date: Date(), data: DATA_CONTOH, geser: 0)
  }

  func getSnapshot(in context: Context, completion: @escaping (EntriApaKabaR) -> Void) {
    let d = muatData()
    // galeri widget: tampilkan contoh bila belum masuk, agar pengguna melihat rupa widget
    let pakai = (context.isPreview && d?.masuk != true) ? DATA_CONTOH : d
    completion(EntriApaKabaR(date: Date(), data: pakai, geser: 0))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<EntriApaKabaR>) -> Void) {
    let d = muatData()
    let kini = Date()
    let jeda: TimeInterval = 20 * 60
    var n = 1
    if putar {
      n = min(max(kabarAktif(d, kini).count, 1), 6)
    }
    var entri: [EntriApaKabaR] = []
    for i in 0..<n {
      entri.append(EntriApaKabaR(date: kini.addingTimeInterval(Double(i) * jeda), data: d, geser: i))
    }
    // muat ulang berkala agar label waktu dan kabar yang kedaluwarsa ikut diperbarui
    let berikut = kini.addingTimeInterval(putar ? Double(n) * jeda : 30 * 60)
    completion(Timeline(entries: entri, policy: .after(berikut)))
  }
}

struct WidgetKabar: Widget {
  let kind = "ApaKabaRKabar"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: PenyediaApaKabaR(putar: true)) { entri in
      TampilanKabar(entri: entri)
    }
    .configurationDisplayName("Kabar Hari Ini")
    .description("Status terbaru orang-orang di ApaKabaR, yang belum Anda lihat lebih dulu.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    .contentMarginsDisabled()
  }
}

struct WidgetBoaboa: Widget {
  let kind = "ApaKabaRBoaboa"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: PenyediaApaKabaR(putar: false)) { entri in
      TampilanBoaboa(entri: entri)
    }
    .configurationDisplayName("Boaboa")
    .description("Pengumuman resmi terbaru dari biro dan kanal HKBP.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    .contentMarginsDisabled()
  }
}

struct WidgetObrolan: Widget {
  let kind = "ApaKabaRObrolan"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: PenyediaApaKabaR(putar: false)) { entri in
      TampilanObrolan(entri: entri)
    }
    .configurationDisplayName("Obrolan")
    .description("Pesan belum dibaca dan obrolan terakhir. Isi pesan tidak ditampilkan kecuali Anda mengizinkannya.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    .contentMarginsDisabled()
  }
}

@main
struct ApaKabaRWidgets: WidgetBundle {
  var body: some Widget {
    WidgetKabar()
    WidgetBoaboa()
    WidgetObrolan()
  }
}
