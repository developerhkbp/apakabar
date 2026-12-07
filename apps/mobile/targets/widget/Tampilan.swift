import SwiftUI
import WidgetKit

// MARK: - Bagian bersama

/// Hiasan musiman tipis (Natal: salju dan bintang, Paskah: matahari, Adven: lilin, Batak: belah ketupat).
struct Hiasan: View {
  let jenis: String
  let warna: Color

  private var simbol: [String] {
    switch jenis {
    case "natal": return ["snowflake", "sparkle", "snowflake"]
    case "paskah": return ["sparkle", "sun.max.fill", "sparkle"]
    case "adven": return ["flame.fill", "flame.fill", "flame.fill", "flame.fill"]
    case "batak": return ["diamond.fill", "diamond", "diamond.fill"]
    default: return []
    }
  }

  var body: some View {
    HStack(spacing: 5) {
      ForEach(Array(simbol.enumerated()), id: \.offset) { i, nama in
        Image(systemName: nama)
          .font(.system(size: i % 2 == 0 ? 8 : 10, weight: .semibold))
          .foregroundStyle(warna)
      }
    }
    .opacity(0.45)
    .accessibilityHidden(true)
  }
}

struct Lencana: View {
  let teks: String
  let latar: Color
  let warnaTeks: Color

  var body: some View {
    Text(teks)
      .font(.system(size: 11, weight: .bold, design: .rounded))
      .foregroundStyle(warnaTeks)
      .padding(.horizontal, 8)
      .padding(.vertical, 2)
      .background(Capsule().fill(latar))
  }
}

/// Kepala widget Kabar dan Boaboa: logo, judul tegas berwarna tema, lencana jumlah baru.
struct Kepala: View {
  let judul: String
  let p: Palet
  let lencana: String?

  var body: some View {
    HStack(spacing: 7) {
      Image("logo_apakabar")
        .resizable()
        .scaledToFit()
        .frame(width: 20, height: 20)
        .clipShape(RoundedRectangle(cornerRadius: 5, style: .continuous))
      Text(judul)
        .font(.system(size: 14, weight: .heavy, design: .rounded))
        .foregroundStyle(p.aksen)
        .lineLimit(1)
      Spacer(minLength: 4)
      Hiasan(jenis: p.hiasan, warna: p.aksen)
      if let l = lencana {
        Lencana(teks: l, latar: p.aksen, warnaTeks: .white)
      }
    }
  }
}

struct PesanTengah: View {
  let judul: String
  let isi: String
  let p: Palet

  var body: some View {
    VStack(spacing: 4) {
      Text(judul)
        .font(.system(size: 14, weight: .bold, design: .rounded))
        .foregroundStyle(p.teks)
        .multilineTextAlignment(.center)
      if !isi.isEmpty {
        Text(isi)
          .font(.system(size: 12))
          .foregroundStyle(p.pudar)
          .multilineTextAlignment(.center)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
  }
}

// MARK: - Kabar Hari Ini

func hurufKabar(_ huruf: String?, ukuran: CGFloat) -> Font {
  switch huruf {
  case "serif": return .system(size: ukuran, weight: .semibold, design: .serif)
  case "mono": return .system(size: ukuran, weight: .medium, design: .monospaced)
  case "miring": return .system(size: ukuran, weight: .semibold).italic()
  case "tebal": return .system(size: ukuran, weight: .black, design: .rounded)
  default: return .system(size: ukuran, weight: .bold, design: .rounded)
  }
}

func ukuranTeksKabar(_ n: Int, penuh: Bool) -> CGFloat {
  if n <= 24 { return penuh ? 20 : 14 }
  if n <= 60 { return penuh ? 17 : 12.5 }
  if n <= 120 { return penuh ? 14.5 : 11.5 }
  return penuh ? 13 : 10.5
}

/// Latar kartu kabar: warna status + kilau atas + bayangan bawah agar nama terbaca.
struct LatarKabar: View {
  let warna: Color

  var body: some View {
    ZStack {
      warna
      LinearGradient(colors: [Color.white.opacity(0.2), Color.clear, Color.black.opacity(0.24)],
                     startPoint: .top, endPoint: .bottom)
    }
  }
}

struct KartuKabar: View {
  let k: KabarW

  var body: some View {
    let warna = Color(hex: k.latar, cadangan: Color(red: 0.043, green: 0.31, blue: 0.54))
    Link(destination: tautanId("status", k.id)) {
      VStack(alignment: .leading, spacing: 3) {
        HStack {
          Text(k.suasana ?? " ").font(.system(size: 14))
          Spacer(minLength: 0)
          if k.baru == true {
            Circle().fill(Color.white).frame(width: 7, height: 7)
          }
        }
        Text(k.teks)
          .font(hurufKabar(k.huruf, ukuran: ukuranTeksKabar(k.teks.count, penuh: false)))
          .foregroundStyle(.white)
          .lineLimit(4)
          .minimumScaleFactor(0.8)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        Text(k.saya == true ? "Anda" : k.nama)
          .font(.system(size: 10.5, weight: .bold, design: .rounded))
          .foregroundStyle(.white.opacity(0.95))
          .lineLimit(1)
        Text(labelWaktu(k.waktu))
          .font(.system(size: 9.5))
          .foregroundStyle(.white.opacity(0.72))
          .lineLimit(1)
      }
      .padding(9)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(LatarKabar(warna: warna))
      .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
  }
}

struct KartuTulis: View {
  let p: Palet

  var body: some View {
    Link(destination: tautan("kabar")) {
      VStack(alignment: .leading, spacing: 3) {
        Image(systemName: "plus.circle.fill")
          .font(.system(size: 16, weight: .bold))
          .foregroundStyle(p.aksen)
        Text("Apa kabar Anda hari ini?")
          .font(.system(size: 12.5, weight: .bold, design: .rounded))
          .foregroundStyle(p.aksen)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        Text("Bagikan kabar")
          .font(.system(size: 10.5, weight: .semibold))
          .foregroundStyle(p.pudar)
      }
      .padding(9)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(p.aksenMuda))
    }
  }
}

struct TampilanKabar: View {
  let entri: EntriApaKabaR
  @Environment(\.widgetFamily) var family
  @Environment(\.colorScheme) var skema

  var body: some View {
    let d = entri.data
    let p = Palet(d?.tema, skema: skema)
    let daftar = kabarAktif(d, entri.date)

    if d?.masuk != true || d?.kunci == true || daftar.isEmpty {
      // belum masuk, terkunci biometrik, atau belum ada kabar
      let n = d?.kabarBelum ?? 0
      VStack(alignment: .leading, spacing: 8) {
        Kepala(judul: "Kabar Hari Ini", p: p, lencana: nil)
        if d?.masuk != true {
          PesanTengah(judul: "Masuk ke ApaKabaR", isi: "untuk melihat kabar hari ini", p: p)
        } else if d?.kunci == true {
          PesanTengah(judul: "ApaKabaR terkunci", isi: n > 0 ? "\(n) kabar belum dilihat" : "", p: p)
        } else {
          PesanTengah(judul: "Belum ada kabar hari ini", isi: "Ketuk untuk membagikan kabar Anda", p: p)
        }
      }
      .padding(14)
      .containerBackground(for: .widget) { p.latar }
      .widgetURL(tautan(d?.masuk == true && d?.kunci != true ? "kabar" : ""))
    } else if family == .systemSmall {
      // satu kartu penuh warna; berganti tiap 20 menit (timeline)
      let k = daftar[entri.geser % daftar.count]
      let warna = Color(hex: k.latar, cadangan: p.header)
      VStack(alignment: .leading, spacing: 4) {
        HStack(spacing: 6) {
          Text(k.suasana ?? "").font(.system(size: 20))
          Spacer(minLength: 0)
          if k.baru == true {
            Circle().fill(Color.white).frame(width: 8, height: 8)
          }
          Image("logo_apakabar")
            .resizable()
            .scaledToFit()
            .frame(width: 18, height: 18)
            .clipShape(RoundedRectangle(cornerRadius: 4, style: .continuous))
        }
        Text(k.teks)
          .font(hurufKabar(k.huruf, ukuran: ukuranTeksKabar(k.teks.count, penuh: true)))
          .foregroundStyle(.white)
          .lineLimit(5)
          .minimumScaleFactor(0.75)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        Text(k.saya == true ? "Anda" : k.nama)
          .font(.system(size: 12.5, weight: .bold, design: .rounded))
          .foregroundStyle(.white)
          .lineLimit(1)
        Text(labelWaktu(k.waktu))
          .font(.system(size: 10.5))
          .foregroundStyle(.white.opacity(0.75))
      }
      .padding(14)
      .containerBackground(for: .widget) { LatarKabar(warna: warna) }
      .widgetURL(tautanId("status", k.id))
    } else {
      let per = 3
      let baris1 = Array(daftar.prefix(per))
      let baris2 = Array(daftar.dropFirst(per).prefix(per))
      let belum = daftar.filter { $0.baru == true }.count
      VStack(alignment: .leading, spacing: 8) {
        Kepala(judul: "Kabar Hari Ini", p: p, lencana: belum > 0 ? "\(belum) baru" : nil)
        HStack(spacing: 6) {
          ForEach(baris1, id: \.id) { k in KartuKabar(k: k) }
          if baris1.count < per { KartuTulis(p: p) }
        }
        if family == .systemLarge && !baris2.isEmpty {
          HStack(spacing: 6) {
            ForEach(baris2, id: \.id) { k in KartuKabar(k: k) }
            if baris2.count < per { KartuTulis(p: p) }
          }
        }
      }
      .padding(12)
      .containerBackground(for: .widget) { p.latar }
      .widgetURL(tautan("kabar"))
    }
  }
}

// MARK: - Boaboa

struct BarisBoaboa: View {
  let b: BoaboaW
  let p: Palet
  let barisJudul: Int
  let barisIsi: Int

  var body: some View {
    HStack(alignment: .top, spacing: 10) {
      Capsule()
        .fill(b.baru == true ? p.aksen : p.garis)
        .frame(width: 4)
      VStack(alignment: .leading, spacing: 2) {
        HStack(spacing: 6) {
          Text((b.kanal ?? "").uppercased())
            .font(.system(size: 9.5, weight: .heavy, design: .rounded))
            .foregroundStyle(p.aksen)
            .lineLimit(1)
          if b.baru == true {
            Text("BARU")
              .font(.system(size: 8.5, weight: .heavy, design: .rounded))
              .foregroundStyle(.white)
              .padding(.horizontal, 5)
              .padding(.vertical, 1)
              .background(Capsule().fill(p.aksen))
          }
          Spacer(minLength: 2)
          Text(labelWaktu(b.waktu))
            .font(.system(size: 10))
            .foregroundStyle(p.pudar)
        }
        Text(b.judul)
          .font(.system(size: 13.5, weight: .bold, design: .rounded))
          .foregroundStyle(p.teks)
          .lineLimit(barisJudul)
        if let isi = b.isi, !isi.isEmpty {
          Text(isi)
            .font(.system(size: 12))
            .foregroundStyle(p.pudar)
            .lineLimit(barisIsi)
        }
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}

struct TampilanBoaboa: View {
  let entri: EntriApaKabaR
  @Environment(\.widgetFamily) var family
  @Environment(\.colorScheme) var skema

  var body: some View {
    let d = entri.data
    let p = Palet(d?.tema, skema: skema)
    let daftar = d?.boaboa ?? []
    let baru = daftar.filter { $0.baru == true }.count
    let n = family == .systemSmall ? 1 : (family == .systemLarge ? 4 : 2)

    VStack(alignment: .leading, spacing: 8) {
      Kepala(judul: "Boaboa", p: p, lencana: baru > 0 && family != .systemSmall ? "\(baru) baru" : nil)
      if d?.masuk != true {
        PesanTengah(judul: "Masuk ke ApaKabaR", isi: "untuk melihat boaboa", p: p)
      } else if daftar.isEmpty {
        PesanTengah(judul: "Belum ada boaboa", isi: "Pengumuman resmi akan muncul di sini", p: p)
      } else if family == .systemSmall {
        BarisBoaboa(b: daftar[0], p: p, barisJudul: 3, barisIsi: 3)
        Spacer(minLength: 0)
      } else {
        let tampil = Array(daftar.prefix(n))
        ForEach(Array(tampil.enumerated()), id: \.offset) { i, b in
          Link(destination: tautanId("boaboa", b.id)) {
            BarisBoaboa(b: b, p: p, barisJudul: family == .systemLarge ? 2 : 1, barisIsi: 2)
          }
          if i < tampil.count - 1 {
            Rectangle().fill(p.garis).frame(height: 1)
          }
        }
        Spacer(minLength: 0)
      }
    }
    .padding(14)
    .containerBackground(for: .widget) { p.latar }
    .widgetURL(family == .systemSmall && !daftar.isEmpty ? tautanId("boaboa", daftar[0].id) : tautan("boaboa"))
  }
}

// MARK: - Obrolan

/// Pita kepala berwarna tema dengan kilau tipis dan hiasan musiman.
struct PitaObrolan: View {
  let p: Palet
  let lencana: String?
  let tombol: Bool

  var body: some View {
    HStack(spacing: 8) {
      Image("logo_apakabar")
        .resizable()
        .scaledToFit()
        .frame(width: 24, height: 24)
        .clipShape(RoundedRectangle(cornerRadius: 6, style: .continuous))
      Text("ApaKabaR")
        .font(.system(size: 15, weight: .heavy, design: .rounded))
        .foregroundStyle(.white)
        .lineLimit(1)
      Spacer(minLength: 4)
      Hiasan(jenis: p.hiasan, warna: .white)
      if let l = lencana {
        Lencana(teks: l, latar: .white, warnaTeks: p.header)
      }
      if tombol {
        Link(destination: tautan("baru")) {
          HStack(spacing: 3) {
            Image(systemName: "square.and.pencil").font(.system(size: 11, weight: .bold))
            Text("Pesan baru").font(.system(size: 11.5, weight: .bold, design: .rounded))
          }
          .foregroundStyle(.white)
          .padding(.horizontal, 9)
          .padding(.vertical, 4)
          .background(Capsule().fill(Color.white.opacity(0.22)))
        }
      }
    }
    .padding(.horizontal, 14)
    .frame(height: 46)
    .frame(maxWidth: .infinity)
    .background(
      LinearGradient(colors: [p.header, p.header.opacity(0.82)], startPoint: .leading, endPoint: .trailing)
    )
  }
}

struct BarisObrolan: View {
  let o: ObrolanW
  let p: Palet

  var body: some View {
    let belum = o.belum ?? 0
    Link(destination: tautanId("obrolan", o.kunci)) {
      HStack(spacing: 10) {
        ZStack {
          Circle().fill(Color(hex: o.warna, cadangan: p.aksen))
          Text(o.inisial ?? "?")
            .font(.system(size: 14, weight: .bold, design: .rounded))
            .foregroundStyle(.white)
        }
        .frame(width: 32, height: 32)
        VStack(alignment: .leading, spacing: 1) {
          Text(o.nama)
            .font(.system(size: 13.5, weight: belum > 0 ? .heavy : .semibold, design: .rounded))
            .foregroundStyle(p.teks)
            .lineLimit(1)
          if let c = o.cuplikan, !c.isEmpty {
            Text(c)
              .font(.system(size: 12, weight: belum > 0 ? .semibold : .regular))
              .foregroundStyle(belum > 0 ? p.teks : p.pudar)
              .lineLimit(1)
          }
        }
        Spacer(minLength: 4)
        VStack(alignment: .trailing, spacing: 3) {
          Text(labelWaktu(o.waktu))
            .font(.system(size: 10.5, weight: belum > 0 ? .bold : .regular))
            .foregroundStyle(belum > 0 ? p.aksen : p.pudar)
          if belum > 0 {
            Text(belum > 99 ? "99+" : "\(belum)")
              .font(.system(size: 10.5, weight: .bold, design: .rounded))
              .foregroundStyle(.white)
              .padding(.horizontal, 6)
              .padding(.vertical, 1)
              .background(Capsule().fill(p.aksen))
          }
        }
      }
      .frame(maxHeight: .infinity)
    }
  }
}

struct TampilanObrolan: View {
  let entri: EntriApaKabaR
  @Environment(\.widgetFamily) var family
  @Environment(\.colorScheme) var skema

  var body: some View {
    let d = entri.data
    let p = Palet(d?.tema, skema: skema)
    let n = d?.belumBaca ?? 0
    let daftar = d?.obrolan ?? []
    let ringkas = family == .systemSmall || d?.kunci == true || daftar.isEmpty

    VStack(spacing: 0) {
      PitaObrolan(p: p,
                  lencana: n > 0 && family != .systemSmall ? (n > 99 ? "99+" : "\(n)") : nil,
                  tombol: family != .systemSmall && d?.masuk == true)
      if d?.masuk != true {
        PesanTengah(judul: "Masuk ke ApaKabaR", isi: "untuk melihat obrolan", p: p)
          .padding(10)
      } else if ringkas {
        // kecil, terkunci, atau belum ada obrolan: hanya jumlah belum dibaca, tanpa nama
        VStack(spacing: 2) {
          if n > 0 {
            Text(n > 999 ? "999+" : "\(n)")
              .font(.system(size: 46, weight: .heavy, design: .rounded))
              .foregroundStyle(p.aksen)
              .minimumScaleFactor(0.6)
              .lineLimit(1)
            Text("pesan belum dibaca")
              .font(.system(size: 12.5, weight: .bold, design: .rounded))
              .foregroundStyle(p.teks)
          } else {
            Image(systemName: "checkmark.circle.fill")
              .font(.system(size: 34, weight: .bold))
              .foregroundStyle(p.aksen.opacity(0.85))
            Text("Tidak ada pesan baru")
              .font(.system(size: 12.5, weight: .bold, design: .rounded))
              .foregroundStyle(p.teks)
              .multilineTextAlignment(.center)
          }
          Text(d?.kunci == true ? "Terkunci" : "Diperbarui \(labelWaktu(d?.diperbarui))")
            .font(.system(size: 10))
            .foregroundStyle(p.pudar)
            .padding(.top, 2)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .padding(8)
      } else {
        let jumlah = family == .systemLarge ? 5 : 3
        let tampil = Array(daftar.prefix(jumlah))
        VStack(spacing: 0) {
          ForEach(Array(tampil.enumerated()), id: \.offset) { i, o in
            BarisObrolan(o: o, p: p)
            if i < tampil.count - 1 {
              Rectangle().fill(p.garis).frame(height: 1).padding(.leading, 42)
            }
          }
          if tampil.count < jumlah { Spacer(minLength: 0) }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 6)
        .frame(maxHeight: .infinity)
        if family == .systemLarge {
          RingkasanBawah(d: d, p: p)
        }
      }
    }
    .containerBackground(for: .widget) { p.latar }
    .widgetURL(tautan(""))
  }
}

/// Baris bawah widget Obrolan besar: kabar belum dilihat dan boaboa terbaru (judul saja).
struct RingkasanBawah: View {
  let d: DataW?
  let p: Palet

  var body: some View {
    let kabar = d?.kabarBelum ?? 0
    let boaboa = d?.boaboa?.first
    if kabar > 0 || boaboa != nil {
      HStack(spacing: 8) {
        if kabar > 0 {
          Link(destination: tautan("kabar")) {
            Label("\(kabar) kabar baru", systemImage: "sparkles")
              .font(.system(size: 11, weight: .bold, design: .rounded))
              .foregroundStyle(p.aksen)
              .lineLimit(1)
              .padding(.horizontal, 9)
              .padding(.vertical, 5)
              .background(Capsule().fill(p.aksenMuda))
          }
        }
        if let b = boaboa {
          Link(destination: tautanId("boaboa", b.id)) {
            Label(b.judul, systemImage: "megaphone.fill")
              .font(.system(size: 11, weight: .bold, design: .rounded))
              .foregroundStyle(p.aksen)
              .lineLimit(1)
              .padding(.horizontal, 9)
              .padding(.vertical, 5)
              .background(Capsule().fill(p.aksenMuda))
          }
        }
        Spacer(minLength: 0)
      }
      .padding(.horizontal, 14)
      .padding(.bottom, 12)
    }
  }
}
