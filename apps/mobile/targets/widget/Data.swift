import Foundation
import SwiftUI

// Data widget ditulis aplikasi (src/widget.ts → modules/widget-apakabar) ke UserDefaults App Group sebagai satu JSON.
// Isi pesan hanya ada bila pengguna menyalakan "Tampilkan cuplikan pesan" dan kunci biometrik mati.

let GRUP_APLIKASI = "group.id.or.hkbp.apakabar"
let KUNCI_DATA = "apakabar.widget.data"
let SKEMA = "apakabar://"

/// Permukaan widget satu mode (terang/malam), dipilih per tema di src/widget.ts (PALET_WIDGET).
struct PermukaanW: Codable {
  var latar: String?
  /// isian lembut (kartu "Bagikan kabar")
  var lembut: String?
  var garis: String?
  var pudar: String?
  var teks: String?
  var aksen: String?
  /// teks di atas aksen padat
  var diAksen: String?

  /// Cadangan bila data lama belum membawa palet: tema Standar.
  static let terangBawaan = PermukaanW(latar: "#F5F8FB", lembut: "#E8EEF5", garis: "#E0E6ED", pudar: "#5E6D7B",
                                       teks: "#15202B", aksen: "#0B4F8A", diAksen: "#FFFFFF")
  static let malamBawaan = PermukaanW(latar: "#11161C", lembut: "#1A222C", garis: "#242D38", pudar: "#8C99A6",
                                      teks: "#E3E9EF", aksen: "#8DB8E6", diAksen: "#11161C")
}

struct TemaW: Codable {
  var nama: String?
  var header: String?
  var aksen: String?
  var aksenTua: String?
  var aksenMuda: String?
  var gelap: Bool?
  var hiasan: String?
  var terang: PermukaanW?
  var malam: PermukaanW?
}

struct ObrolanW: Codable {
  var kunci: String
  var nama: String
  var inisial: String?
  /// rona tua lingkaran inisial (huruf di mode terang, lingkaran di mode gelap)
  var warna: String?
  /// rona muda (lingkaran di mode terang, huruf di mode gelap); nil pada data lama
  var warnaMuda: String?
  var waktu: Double?
  var belum: Int?
  var cuplikan: String?
  var grup: Bool?
}

struct KabarW: Codable {
  var id: String
  var nama: String
  var teks: String
  var suasana: String?
  var latar: String?
  var huruf: String?
  var waktu: Double?
  var kedaluwarsa: Double?
  var baru: Bool?
  var saya: Bool?
}

struct BoaboaW: Codable {
  var id: String
  var judul: String
  var isi: String?
  var kanal: String?
  var waktu: Double?
  var baru: Bool?
}

struct DataW: Codable {
  var masuk: Bool?
  var diperbarui: Double?
  var tema: TemaW?
  var kunci: Bool?
  var belumBaca: Int?
  var obrolan: [ObrolanW]?
  var kabar: [KabarW]?
  var kabarBelum: Int?
  var boaboa: [BoaboaW]?
  var boaboaBaru: Int?
}

func muatData() -> DataW? {
  guard let teks = UserDefaults(suiteName: GRUP_APLIKASI)?.string(forKey: KUNCI_DATA),
        let bait = teks.data(using: .utf8) else { return nil }
  return try? JSONDecoder().decode(DataW.self, from: bait)
}

/// Kabar yang masih tayang (status berlaku 24 jam).
func kabarAktif(_ d: DataW?, _ sekarang: Date) -> [KabarW] {
  let ms = sekarang.timeIntervalSince1970 * 1000
  return (d?.kabar ?? []).filter { k in
    let batas = k.kedaluwarsa ?? 0
    return batas == 0 || batas > ms
  }
}

/// Contoh untuk galeri widget (sebelum masuk atau saat pratinjau).
let DATA_CONTOH: DataW = {
  let kini = Date().timeIntervalSince1970 * 1000
  return DataW(
    masuk: true,
    diperbarui: kini,
    tema: TemaW(nama: "standar", header: "#0B4F8A", aksen: "#1976D2", aksenTua: "#0B4F8A", aksenMuda: "#E3F0FD", gelap: false, hiasan: "",
                terang: PermukaanW.terangBawaan, malam: PermukaanW.malamBawaan),
    kunci: false,
    belumBaca: 5,
    obrolan: [
      ObrolanW(kunci: "a", nama: "Inang Rosta", inisial: "R", warna: "#3D5A7A", warnaMuda: "#E1E8F0", waktu: kini - 300_000, belum: 2, cuplikan: "2 pesan baru", grup: false),
      ObrolanW(kunci: "b", nama: "Parhalado Sektor 3", inisial: "P", warna: "#4A6650", warnaMuda: "#E2EBE3", waktu: kini - 3_600_000, belum: 3, cuplikan: "3 pesan baru", grup: true),
      ObrolanW(kunci: "c", nama: "Amang Sitorus", inisial: "S", warna: "#6A4C6E", warnaMuda: "#EBE2EC", waktu: kini - 7_200_000, belum: 0, cuplikan: "", grup: false),
      ObrolanW(kunci: "d", nama: "Koor Ama", inisial: "K", warna: "#8A5340", warnaMuda: "#F2E4DD", waktu: kini - 86_400_000, belum: 0, cuplikan: "", grup: true),
      ObrolanW(kunci: "e", nama: "Ompung Boru", inisial: "O", warna: "#36636A", warnaMuda: "#DEEBEC", waktu: kini - 90_000_000, belum: 0, cuplikan: "", grup: false),
    ],
    kabar: [
      KabarW(id: "1", nama: "Inang Rosta", teks: "Horas! Selamat pagi, sehat semua?", suasana: "😊", latar: "#0B4F8A", huruf: nil, waktu: kini - 600_000, kedaluwarsa: 0, baru: true, saya: false),
      KabarW(id: "2", nama: "Amang Sitorus", teks: "Latihan koor malam ini jam 7", suasana: "💪", latar: "#C62828", huruf: "tebal", waktu: kini - 3_000_000, kedaluwarsa: 0, baru: true, saya: false),
      KabarW(id: "3", nama: "Ompung Boru", teks: "Tuhan memberkati kita semua", suasana: "🙏", latar: "#1B7F3B", huruf: "serif", waktu: kini - 9_000_000, kedaluwarsa: 0, baru: false, saya: false),
      KabarW(id: "4", nama: "Koor Ama", teks: "Persiapan Natal sektor", suasana: "😊", latar: "#6A1B9A", huruf: nil, waktu: kini - 12_000_000, kedaluwarsa: 0, baru: false, saya: false),
    ],
    kabarBelum: 2,
    boaboa: [
      BoaboaW(id: "1", judul: "Jadwal ibadah Natal sektor", isi: "Ibadah Natal sektor dimulai pukul 18.00 di gereja. Mohon hadir tepat waktu.", kanal: "Biro Diakonia", waktu: kini - 1_800_000, baru: true),
      BoaboaW(id: "2", judul: "Rapat pendeta resort", isi: "Rapat bulanan pendeta resort diadakan di kantor pusat.", kanal: "Kantor Pusat", waktu: kini - 86_400_000, baru: false),
    ],
    boaboaBaru: 1
  )
}()

// MARK: - Warna

extension Color {
  /// "#RRGGBB" atau "#RRGGBBAA"; selain itu memakai cadangan.
  init(hex: String?, cadangan: Color) {
    guard let mentah = hex?.trimmingCharacters(in: .whitespaces), mentah.hasPrefix("#") else {
      self = cadangan
      return
    }
    let s = String(mentah.dropFirst())
    guard s.count == 6 || s.count == 8, let v = UInt64(s, radix: 16) else {
      self = cadangan
      return
    }
    if s.count == 8 {
      self = Color(.sRGB,
                   red: Double((v >> 24) & 0xFF) / 255,
                   green: Double((v >> 16) & 0xFF) / 255,
                   blue: Double((v >> 8) & 0xFF) / 255,
                   opacity: Double(v & 0xFF) / 255)
    } else {
      self = Color(.sRGB,
                   red: Double((v >> 16) & 0xFF) / 255,
                   green: Double((v >> 8) & 0xFF) / 255,
                   blue: Double(v & 0xFF) / 255,
                   opacity: 1)
    }
  }
}

/// Palet widget: permukaan terang/malam yang dirancang per tema (src/widget.ts), dipilih menurut tema Hitam atau
/// mode gelap iPhone. Datar, tanpa gradasi; aksen hanya untuk judul, penanda belum dibaca, nama kanal, tombol tulis.
struct Palet {
  let header: Color
  let latar: Color
  let lembut: Color
  let garis: Color
  let pudar: Color
  let teks: Color
  let aksen: Color
  let diAksen: Color
  let gelap: Bool
  let hiasan: String

  init(_ tema: TemaW?, skema: ColorScheme) {
    let g = (tema?.gelap ?? false) || skema == .dark
    gelap = g
    hiasan = tema?.hiasan ?? ""
    header = Color(hex: tema?.header, cadangan: Color(red: 0.043, green: 0.31, blue: 0.54))
    let cadangan = g ? PermukaanW.malamBawaan : PermukaanW.terangBawaan
    let s = (g ? tema?.malam : tema?.terang) ?? cadangan
    func w(_ a: String?, _ b: String?) -> Color { Color(hex: a, cadangan: Color(hex: b, cadangan: .gray)) }
    latar = w(s.latar, cadangan.latar)
    lembut = w(s.lembut, cadangan.lembut)
    garis = w(s.garis, cadangan.garis)
    pudar = w(s.pudar, cadangan.pudar)
    teks = w(s.teks, cadangan.teks)
    aksen = w(s.aksen, cadangan.aksen)
    diAksen = w(s.diAksen, cadangan.diAksen)
  }
}

// MARK: - Waktu & tautan

private let fmtJam: DateFormatter = {
  let f = DateFormatter()
  f.locale = Locale(identifier: "id_ID")
  f.dateFormat = "HH.mm"
  return f
}()

private let fmtTanggal: DateFormatter = {
  let f = DateFormatter()
  f.locale = Locale(identifier: "id_ID")
  f.dateFormat = "d MMM"
  return f
}()

/// "14.05" hari ini, "Kemarin", atau "3 Des" (sama dengan waktuDaftar di aplikasi).
func labelWaktu(_ ms: Double?) -> String {
  guard let ms = ms, ms > 0 else { return "" }
  let t = Date(timeIntervalSince1970: ms / 1000)
  let kal = Calendar.current
  if kal.isDateInToday(t) { return fmtJam.string(from: t) }
  if kal.isDateInYesterday(t) { return "Kemarin" }
  return fmtTanggal.string(from: t)
}

func tautan(_ jalur: String) -> URL {
  let aman = jalur.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? ""
  return URL(string: SKEMA + aman) ?? URL(string: SKEMA)!
}

func tautanId(_ awalan: String, _ id: String) -> URL {
  let aman = id.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""
  return URL(string: SKEMA + awalan + "/" + aman) ?? URL(string: SKEMA)!
}
