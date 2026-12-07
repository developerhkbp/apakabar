import SwiftUI
import WidgetKit

// Gaya: permukaan datar (tanpa gradasi/kilau) dengan netral yang condong ke rona tema; aksen tema dipakai hemat
// (judul, penanda belum dibaca, nama kanal, tombol tulis); hierarki lewat ukuran dan tebal huruf, bukan kapsul.

// MARK: - Bagian bersama

/// Hiasan musiman kecil di samping judul: tanda padat berwarna (warna sama dengan HIASAN_WIDGET di src/widget.ts).
/// Natal: bintang emas. Adven: empat lilin (ungu, ungu, merah muda Gaudete, ungu). Paskah: matahari fajar.
/// Batak: tiga bolit (merah, hitam, putih; yang senada latar digambar bergaris tepi).
struct Hiasan: View {
  let jenis: String
  let gelap: Bool

  private struct Tanda {
    let simbol: String
    let warna: String
  }

  private var tanda: [Tanda] {
    switch jenis {
    case "natal":
      return [Tanda(simbol: "sparkle", warna: gelap ? "#E3C06A" : "#B8862B")]
    case "adven":
      let ungu = gelap ? "#B08DD6" : "#8B63B5"
      let gaudete = gelap ? "#E7A5C9" : "#D58DB7"
      return [ungu, ungu, gaudete, ungu].map { Tanda(simbol: "capsule.portrait.fill", warna: $0) }
    case "paskah":
      return [Tanda(simbol: "sun.max.fill", warna: gelap ? "#EFCF7A" : "#C99A2E")]
    case "batak":
      return gelap
        ? [Tanda(simbol: "diamond.fill", warna: "#E57B72"), Tanda(simbol: "diamond", warna: "#F2EBE9"), Tanda(simbol: "diamond.fill", warna: "#F2EBE9")]
        : [Tanda(simbol: "diamond.fill", warna: "#A61B1B"), Tanda(simbol: "diamond.fill", warna: "#1A1414"), Tanda(simbol: "diamond", warna: "#1A1414")]
    default:
      return []
    }
  }

  var body: some View {
    HStack(spacing: jenis == "adven" ? 2 : 3) {
      ForEach(Array(tanda.enumerated()), id: \.offset) { _, t in
        Image(systemName: t.simbol)
          .font(.system(size: jenis == "adven" ? 7 : 8.5, weight: .semibold))
          .foregroundStyle(Color(hex: t.warna, cadangan: .gray))
      }
    }
    .accessibilityHidden(true)
  }
}

/// Jumlah baru di kepala: titik aksen kecil + "n baru" (tanpa kapsul).
struct JumlahBaru: View {
  let n: Int
  let p: Palet

  var body: some View {
    let angka = n > 99 ? "99+" : String(n)
    HStack(spacing: 5) {
      Circle().fill(p.aksen).frame(width: 6, height: 6)
      Text(angka + " baru")
        .font(.system(size: 11.5, weight: .medium))
        .foregroundStyle(p.pudar)
        .lineLimit(1)
    }
  }
}

/// Kepala bersama ketiga widget: logo, judul bertinta aksen, hiasan musiman, jumlah baru, tombol tulis (Obrolan).
struct Kepala: View {
  let judul: String
  let p: Palet
  var jumlah: Int = 0
  var tombol: Bool = false

  var body: some View {
    HStack(spacing: 0) {
      Image("logo_apakabar")
        .resizable()
        .scaledToFit()
        .frame(width: 18, height: 18)
        .clipShape(RoundedRectangle(cornerRadius: 4.5, style: .continuous))
      Text(judul)
        .font(.system(size: 14, weight: .semibold))
        .foregroundStyle(p.aksen)
        .lineLimit(1)
        .padding(.leading, 8)
      if !p.hiasan.isEmpty {
        Hiasan(jenis: p.hiasan, gelap: p.gelap)
          .padding(.leading, 6)
      }
      Spacer(minLength: 6)
      if jumlah > 0 {
        JumlahBaru(n: jumlah, p: p)
      }
      if tombol {
        // satu lingkaran aksen padat dengan tanda tambah
        Link(destination: tautan("baru")) {
          Image(systemName: "plus")
            .font(.system(size: 13, weight: .bold))
            .foregroundStyle(p.diAksen)
            .frame(width: 28, height: 28)
            .background(Circle().fill(p.aksen))
        }
        .padding(.leading, 10)
        .accessibilityLabel("Pesan baru")
      }
    }
    .frame(height: 28)
  }
}

struct PesanTengah: View {
  let judul: String
  let isi: String
  let p: Palet

  var body: some View {
    VStack(spacing: 4) {
      Text(judul)
        .font(.system(size: 14, weight: .semibold))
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

/// Latar kartu kabar: warna status apa adanya (konten) + selubung datar 10% hitam agar teks putih tetap terbaca.
struct LatarKabar: View {
  let warna: Color

  var body: some View {
    ZStack {
      warna
      Color.black.opacity(0.1)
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
          .font(.system(size: 10.5, weight: .semibold))
          .foregroundStyle(.white.opacity(0.95))
          .lineLimit(1)
        Text(labelWaktu(k.waktu))
          .font(.system(size: 9.5))
          .foregroundStyle(.white.opacity(0.75))
          .lineLimit(1)
      }
      .padding(9)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(LatarKabar(warna: warna))
      .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    }
  }
}

/// Kartu ajakan "Bagikan kabar": isian lembut netral, tanda tambah beraksen.
struct KartuTulis: View {
  let p: Palet

  var body: some View {
    Link(destination: tautan("kabar")) {
      VStack(alignment: .leading, spacing: 3) {
        Image(systemName: "plus")
          .font(.system(size: 15, weight: .semibold))
          .foregroundStyle(p.aksen)
        Text("Apa kabar Anda hari ini?")
          .font(.system(size: 12.5, weight: .semibold))
          .foregroundStyle(p.teks)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        Text("Bagikan kabar")
          .font(.system(size: 10.5, weight: .medium))
          .foregroundStyle(p.pudar)
      }
      .padding(9)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(p.lembut))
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
        Kepala(judul: "Kabar Hari Ini", p: p)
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
          .font(.system(size: 12.5, weight: .semibold))
          .foregroundStyle(.white)
          .lineLimit(1)
        Text(labelWaktu(k.waktu))
          .font(.system(size: 10.5))
          .foregroundStyle(.white.opacity(0.78))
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
        Kepala(judul: "Kabar Hari Ini", p: p, jumlah: belum)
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

/// Satu boaboa: pita tipis di kiri (aksen bila baru, garis rambut bila sudah dibaca), kanal, waktu, judul
/// (tebal bila baru), cuplikan isi. Tanpa kapsul "BARU".
struct BarisBoaboa: View {
  let b: BoaboaW
  let p: Palet
  let barisJudul: Int
  let barisIsi: Int

  var body: some View {
    let baru = b.baru == true
    HStack(alignment: .top, spacing: 10) {
      Capsule()
        .fill(baru ? p.aksen : p.garis)
        .frame(width: 3)
      VStack(alignment: .leading, spacing: 2) {
        HStack(spacing: 6) {
          Text(b.kanal ?? "")
            .font(.system(size: 11, weight: .medium))
            .foregroundStyle(p.aksen)
            .lineLimit(1)
          Spacer(minLength: 2)
          Text(labelWaktu(b.waktu))
            .font(.system(size: 10.5))
            .foregroundStyle(p.pudar)
        }
        Text(b.judul)
          .font(.system(size: 13.5, weight: baru ? .bold : .medium))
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
      Kepala(judul: "Boaboa", p: p, jumlah: family != .systemSmall ? baru : 0)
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

struct BarisObrolan: View {
  let o: ObrolanW
  let p: Palet

  var body: some View {
    let belum = o.belum ?? 0
    // lingkaran inisial rona redup: terang = lingkaran muda + huruf tua, gelap = lingkaran tua + huruf muda
    let tua = Color(hex: o.warna, cadangan: p.aksen)
    let lingkaran: Color = o.warnaMuda == nil || p.gelap ? tua : Color(hex: o.warnaMuda, cadangan: p.lembut)
    let huruf: Color = o.warnaMuda == nil ? .white : (p.gelap ? Color(hex: o.warnaMuda, cadangan: .white) : tua)
    Link(destination: tautanId("obrolan", o.kunci)) {
      HStack(spacing: 10) {
        ZStack {
          Circle().fill(lingkaran)
          Text(o.inisial ?? "?")
            .font(.system(size: 13.5, weight: .semibold))
            .foregroundStyle(huruf)
        }
        .frame(width: 32, height: 32)
        VStack(alignment: .leading, spacing: 1) {
          Text(o.nama)
            .font(.system(size: 13.5, weight: belum > 0 ? .bold : .medium))
            .foregroundStyle(p.teks)
            .lineLimit(1)
          if let c = o.cuplikan, !c.isEmpty {
            Text(c)
              .font(.system(size: 12))
              .foregroundStyle(belum > 0 ? p.teks : p.pudar)
              .lineLimit(1)
          }
        }
        Spacer(minLength: 4)
        VStack(alignment: .trailing, spacing: 3) {
          Text(labelWaktu(o.waktu))
            .font(.system(size: 10.5, weight: belum > 0 ? .semibold : .regular))
            .foregroundStyle(belum > 0 ? p.aksen : p.pudar)
          if belum > 0 {
            // angka belum dibaca: latar aksen padat
            Text(belum > 99 ? "99+" : String(belum))
              .font(.system(size: 10.5, weight: .bold))
              .foregroundStyle(p.diAksen)
              .padding(.horizontal, 5)
              .frame(minWidth: 18, minHeight: 18)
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

    VStack(alignment: .leading, spacing: 6) {
      Kepala(judul: "Obrolan", p: p,
             jumlah: d?.masuk == true && family != .systemSmall ? n : 0,
             tombol: family != .systemSmall && d?.masuk == true)
      if d?.masuk != true {
        PesanTengah(judul: "Masuk ke ApaKabaR", isi: "untuk melihat obrolan", p: p)
      } else if ringkas {
        // kecil, terkunci, atau belum ada obrolan: hanya jumlah belum dibaca, tanpa nama
        VStack(spacing: 2) {
          if n > 0 {
            Text(n > 999 ? "999+" : String(n))
              .font(.system(size: 44, weight: .semibold, design: .rounded))
              .foregroundStyle(p.aksen)
              .minimumScaleFactor(0.6)
              .lineLimit(1)
            Text("pesan belum dibaca")
              .font(.system(size: 12.5, weight: .medium))
              .foregroundStyle(p.teks)
          } else {
            Image(systemName: "checkmark")
              .font(.system(size: 26, weight: .semibold))
              .foregroundStyle(p.pudar)
            Text("Tidak ada pesan baru")
              .font(.system(size: 12.5, weight: .medium))
              .foregroundStyle(p.teks)
              .multilineTextAlignment(.center)
          }
          Text(d?.kunci == true ? "Terkunci" : "Diperbarui \(labelWaktu(d?.diperbarui))")
            .font(.system(size: 10.5))
            .foregroundStyle(p.pudar)
            .padding(.top, 2)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
      } else {
        let banyak = family == .systemLarge ? 5 : 3
        let tampil = Array(daftar.prefix(banyak))
        VStack(spacing: 0) {
          ForEach(Array(tampil.enumerated()), id: \.offset) { i, o in
            BarisObrolan(o: o, p: p)
            if i < tampil.count - 1 {
              Rectangle().fill(p.garis).frame(height: 1).padding(.leading, 42)
            }
          }
          if tampil.count < banyak { Spacer(minLength: 0) }
        }
        .frame(maxHeight: .infinity)
        if family == .systemLarge {
          RingkasanBawah(d: d, p: p)
        }
      }
    }
    .padding(14)
    .containerBackground(for: .widget) { p.latar }
    .widgetURL(tautan(""))
  }
}

/// Baris bawah widget Obrolan besar: kabar belum dilihat dan boaboa terbaru (judul saja), teks tautan biasa.
struct RingkasanBawah: View {
  let d: DataW?
  let p: Palet

  var body: some View {
    let kabar = d?.kabarBelum ?? 0
    let boaboa = d?.boaboa?.first
    if kabar > 0 || boaboa != nil {
      VStack(alignment: .leading, spacing: 8) {
        Rectangle().fill(p.garis).frame(height: 1)
        HStack(spacing: 6) {
          if kabar > 0 {
            Link(destination: tautan("kabar")) {
              Text("\(kabar) kabar belum dilihat")
                .foregroundStyle(p.aksen)
            }
          }
          if kabar > 0 && boaboa != nil {
            Text("·").foregroundStyle(p.pudar)
          }
          if let b = boaboa {
            Link(destination: tautanId("boaboa", b.id)) {
              Text("Boaboa: " + b.judul)
                .foregroundStyle(p.aksen)
            }
          }
          Spacer(minLength: 0)
        }
        .font(.system(size: 11.5, weight: .medium))
        .lineLimit(1)
      }
    }
  }
}
