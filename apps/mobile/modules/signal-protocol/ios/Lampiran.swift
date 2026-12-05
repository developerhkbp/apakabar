import AVFoundation
import CryptoKit
import Foundation
import ImageIO
import PDFKit
import Photos
import UIKit

/// Lampiran terenkripsi ujung ke ujung (padanan Lampiran.kt — formatnya HARUS identik agar Android ↔ iOS saling baca).
/// Berkas dipecah per 64 KB dan tiap bagian dienkripsi AES-256-GCM dengan nonce = awalan acak 8 byte + nomor urut
/// 4 byte big-endian; bagian terakhir ditandai lewat AAD [1] (lainnya [0]) sehingga pemotongan berkas terdeteksi.
/// Keluaran per bagian = ciphertext || tag(16). Server hanya menyimpan byte acak.
/// Wadah referensi untuk hasil penangan asinkron (penangan URLSession/Photos bertanda @Sendable,
/// jadi tidak boleh mengubah variabel lokal yang ditangkap). Akses selalu berurutan lewat semafor.
final class Wadah<T>: @unchecked Sendable {
  var nilai: T
  init(_ nilai: T) { self.nilai = nilai }
}

enum Lampiran {
  private static let bagian = 64 * 1024
  private static let tag = 16

  private static let sesi: URLSession = {
    let k = URLSessionConfiguration.default
    k.timeoutIntervalForRequest = 120
    k.timeoutIntervalForResource = 60 * 60
    k.waitsForConnectivity = false
    return URLSession(configuration: k)
  }()

  /// "file:///…" → jalur biasa (dengan dekode persen); jalur biasa dikembalikan apa adanya.
  static func bersihkan(_ p: String) -> String {
    guard p.hasPrefix("file://") else { return p }
    if let u = URL(string: p), u.isFileURL { return u.path }
    let tanpa = String(p.dropFirst("file://".count))
    return tanpa.removingPercentEncoding ?? tanpa
  }

  static func ukuran(_ sumber: String) -> Double {
    let a = try? FileManager.default.attributesOfItem(atPath: bersihkan(sumber))
    return (a?[.size] as? NSNumber)?.doubleValue ?? 0
  }

  private static func nonce(_ awalan: Data, _ nomor: UInt32) throws -> AES.GCM.Nonce {
    var d = awalan
    withUnsafeBytes(of: nomor.bigEndian) { d.append(contentsOf: $0) }
    return try AES.GCM.Nonce(data: d)
  }

  /// Membaca tepat `n` byte (kurang hanya bila berkas habis).
  private static func baca(_ h: FileHandle, _ n: Int) throws -> Data {
    var hasil = Data()
    while hasil.count < n {
      guard let d = try h.read(upToCount: n - hasil.count), !d.isEmpty else { break }
      hasil.append(d)
    }
    return hasil
  }

  private static func bukaTulis(_ u: URL) throws -> FileHandle {
    try? FileManager.default.removeItem(at: u)
    guard FileManager.default.createFile(atPath: u.path, contents: nil) else { throw GalatNative("Gagal membuat berkas sementara") }
    return try FileHandle(forWritingTo: u)
  }

  private static func enkripsi(masuk: URL, keluar: URL, kunci: SymmetricKey, awalan: Data) throws {
    let i = try FileHandle(forReadingFrom: masuk)
    defer { try? i.close() }
    let o = try bukaTulis(keluar)
    defer { try? o.close() }
    var sekarang = try baca(i, bagian)
    var nomor: UInt32 = 0
    while !sekarang.isEmpty {
      let depan = try baca(i, bagian) // baca satu bagian ke depan untuk tahu apakah ini bagian terakhir
      let kotak = try AES.GCM.seal(sekarang, using: kunci, nonce: try nonce(awalan, nomor), authenticating: Data([depan.isEmpty ? 1 : 0]))
      try o.write(contentsOf: kotak.ciphertext)
      try o.write(contentsOf: kotak.tag)
      nomor += 1
      sekarang = depan
    }
  }

  private static func dekripsi(masuk: URL, keluar: URL, kunci: SymmetricKey, awalan: Data) throws {
    let i = try FileHandle(forReadingFrom: masuk)
    defer { try? i.close() }
    let o = try bukaTulis(keluar)
    defer { try? o.close() }
    var sekarang = try baca(i, bagian + tag)
    if sekarang.count <= tag { throw GalatNative("Berkas rusak") }
    var nomor: UInt32 = 0
    while !sekarang.isEmpty {
      guard sekarang.count > tag else { throw GalatNative("Berkas rusak") }
      let depan = try baca(i, bagian + tag)
      let kotak = try AES.GCM.SealedBox(
        nonce: try nonce(awalan, nomor),
        ciphertext: sekarang.prefix(sekarang.count - tag),
        tag: sekarang.suffix(tag)
      )
      try o.write(contentsOf: try AES.GCM.open(kotak, using: kunci, authenticating: Data([depan.isEmpty ? 1 : 0])))
      nomor += 1
      sekarang = depan
    }
  }

  private static func url(_ s: String) throws -> URL {
    guard let u = URL(string: s) else { throw GalatNative("Alamat tidak valid") }
    return u
  }

  /// Mengenkripsi `sumber` lalu mengunggah ke gateway. Mengembalikan id blob, kunci, dan awalan nonce.
  static func unggah(sumber: String, url alamat: String, token: String) throws -> [String: Any] {
    let masuk = URL(fileURLWithPath: bersihkan(sumber))
    let besar = ukuran(sumber)
    guard besar > 0 else { throw GalatNative("Berkas tidak ditemukan atau kosong") }
    let kunciData = try byteAcak(32)
    let awalan = try byteAcak(8)
    let sementara = FileManager.default.temporaryDirectory.appendingPathComponent("unggah-\(UUID().uuidString).enc")
    defer { try? FileManager.default.removeItem(at: sementara) }
    try enkripsi(masuk: masuk, keluar: sementara, kunci: SymmetricKey(data: kunciData), awalan: awalan)

    var req = URLRequest(url: try url(alamat))
    req.httpMethod = "POST"
    req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    req.setValue("application/octet-stream", forHTTPHeaderField: "Content-Type")

    let tunggu = DispatchSemaphore(value: 0)
    let hasil = Wadah<(Data?, URLResponse?, Error?)>((nil, nil, nil))
    sesi.uploadTask(with: req, fromFile: sementara) { d, r, e in
      hasil.nilai = (d, r, e)
      tunggu.signal()
    }.resume()
    tunggu.wait()

    let (data, respons, galat) = hasil.nilai
    if let galat { throw galat }
    let kode = (respons as? HTTPURLResponse)?.statusCode ?? 0
    guard kode == 201 else {
      let pesan = data.flatMap { String(data: $0, encoding: .utf8) } ?? ""
      throw GalatNative("Unggah gagal (\(kode)) \(pesan)".trimmingCharacters(in: .whitespaces))
    }
    guard let d = data,
          let json = try JSONSerialization.jsonObject(with: d) as? [String: Any],
          let id = json["id"] as? String else { throw GalatNative("Jawaban server tidak valid") }
    return [
      "id": id,
      "kunci": kunciData.base64EncodedString(),
      "iv": awalan.base64EncodedString(),
      "ukuran": besar,
    ]
  }

  /// Mengunduh blob lalu mendekripsinya ke `tujuan`. Berkas hasil tidak ditulis bila tag GCM tidak cocok.
  static func unduh(url alamat: String, token: String, kunciB64: String, ivB64: String, tujuan: URL) throws -> String {
    let fm = FileManager.default
    if let a = try? fm.attributesOfItem(atPath: tujuan.path), ((a[.size] as? NSNumber)?.int64Value ?? 0) > 0 {
      return tujuan.path
    }
    guard let kunci = Data(base64Encoded: kunciB64), kunci.count == 32,
          let awalan = Data(base64Encoded: ivB64), awalan.count == 8 else { throw GalatNative("Kunci berkas tidak valid") }
    try fm.createDirectory(at: tujuan.deletingLastPathComponent(), withIntermediateDirectories: true)
    let sementara = fm.temporaryDirectory.appendingPathComponent("unduh-\(UUID().uuidString).enc")
    let hasil = URL(fileURLWithPath: tujuan.path + ".\(UUID().uuidString).tmp")
    defer { try? fm.removeItem(at: sementara) }

    var req = URLRequest(url: try url(alamat))
    req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    let tunggu = DispatchSemaphore(value: 0)
    let hasilUnduh = Wadah<(Int, Error?)>((0, nil))
    sesi.downloadTask(with: req) { lokasi, r, e in
      defer { tunggu.signal() }
      if let e { hasilUnduh.nilai = (0, e); return }
      let k = (r as? HTTPURLResponse)?.statusCode ?? 0
      hasilUnduh.nilai = (k, nil)
      guard k == 200, let lokasi else { return }
      // `lokasi` hanya berlaku di dalam penangan ini
      do { try FileManager.default.moveItem(at: lokasi, to: sementara) } catch { hasilUnduh.nilai = (k, error) }
    }.resume()
    tunggu.wait()

    let (kode, galat) = hasilUnduh.nilai
    if let galat { throw galat }
    guard kode == 200 else {
      throw GalatNative(kode == 404 ? "Berkas sudah tidak tersedia di server" : "Unduh gagal (\(kode))")
    }
    do {
      try dekripsi(masuk: sementara, keluar: hasil, kunci: SymmetricKey(data: kunci), awalan: awalan)
      if fm.fileExists(atPath: tujuan.path) { try? fm.removeItem(at: tujuan) }
      try fm.moveItem(at: hasil, to: tujuan)
      var nilai = URLResourceValues()
      nilai.isExcludedFromBackup = true
      var t = tujuan
      try? t.setResourceValues(nilai)
      return tujuan.path
    } catch {
      try? fm.removeItem(at: hasil)
      throw error
    }
  }

  private static func gambarKecil(_ url: URL, maks: Int) -> CGImage? {
    guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
    let opsi: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true, // terapkan orientasi EXIF
      kCGImageSourceThumbnailMaxPixelSize: max(maks, 1),
    ]
    return CGImageSourceCreateThumbnailAtIndex(src, 0, opsi as CFDictionary)
  }

  /// Gambar kecil (JPEG, data URI) dari foto atau video untuk pratinjau di gelembung pesan.
  static func thumbnail(sumber: String, video: Bool, maks: Int) -> String? {
    let url = URL(fileURLWithPath: bersihkan(sumber))
    let gambar: CGImage?
    if video {
      let gen = AVAssetImageGenerator(asset: AVURLAsset(url: url))
      gen.appliesPreferredTrackTransform = true
      gen.maximumSize = CGSize(width: maks, height: maks)
      gambar = try? gen.copyCGImage(at: .zero, actualTime: nil)
    } else {
      gambar = gambarKecil(url, maks: maks)
    }
    guard let g = gambar, let jpeg = UIImage(cgImage: g).jpegData(compressionQuality: 0.6) else { return nil }
    return "data:image/jpeg;base64," + jpeg.base64EncodedString()
  }

  /// Mengubah foto (mis. HEIC/HEIF) menjadi JPEG dengan orientasi diterapkan. Null bila gagal didekode.
  /// Penanda kebocoran: salinan JPEG foto dengan tanda air miring berulang + pita bawah berisi `teks`
  /// (nama · nomor · waktu · kode pelacak). Dipakai saat foto diunduh/dibagikan keluar aplikasi.
  static func tandaiGambar(sumber: String, teks: String) -> String? {
    guard let cg = gambarKecil(URL(fileURLWithPath: bersihkan(sumber)), maks: 4096) else { return nil }
    let w = CGFloat(cg.width), h = CGFloat(cg.height)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = true
    let ns = teks as NSString
    let gambar = UIGraphicsImageRenderer(size: CGSize(width: w, height: h), format: format).image { ctx in
      UIImage(cgImage: cg).draw(in: CGRect(x: 0, y: 0, width: w, height: h))
      let c = ctx.cgContext
      let sisi = min(w, h)

      // tanda air miring berulang
      let uk = max(14, sisi / 32)
      let bayang = NSShadow()
      bayang.shadowColor = UIColor(white: 0, alpha: 0.27)
      bayang.shadowBlurRadius = 2
      let atr: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: uk), .foregroundColor: UIColor(white: 1, alpha: 0.25), .shadow: bayang]
      let langkah = ns.size(withAttributes: atr).width + uk * 3
      let diag = hypot(w, h)
      c.saveGState()
      c.translateBy(x: w / 2, y: h / 2)
      c.rotate(by: -.pi / 6)
      c.translateBy(x: -w / 2, y: -h / 2)
      var y = -diag / 2
      var baris = 0
      while y < h + diag / 2 {
        var x = -diag / 2 + (baris % 2 == 1 ? langkah / 2 : 0)
        while x < w + diag / 2 { ns.draw(at: CGPoint(x: x, y: y), withAttributes: atr); x += langkah }
        y += uk * 5
        baris += 1
      }
      c.restoreGState()

      // pita bawah yang terbaca jelas
      var ukPita = max(12, sisi / 40)
      let pad = ukPita * 0.8
      var atrPita: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: ukPita), .foregroundColor: UIColor.white]
      while ns.size(withAttributes: atrPita).width > w - 2 * pad && ukPita > 8 {
        ukPita *= 0.9
        atrPita[.font] = UIFont.boldSystemFont(ofSize: ukPita)
      }
      let tinggi = ukPita * 2.2
      UIColor(white: 0, alpha: 0.63).setFill()
      c.fill(CGRect(x: 0, y: h - tinggi, width: w, height: tinggi))
      let tinggiTeks = ns.size(withAttributes: atrPita).height
      ns.draw(at: CGPoint(x: pad, y: h - tinggi + (tinggi - tinggiTeks) / 2), withAttributes: atrPita)
    }
    guard let jpeg = gambar.jpegData(compressionQuality: 0.92) else { return nil }
    let tujuan = FileManager.default.temporaryDirectory.appendingPathComponent("tanda-\(UUID().uuidString).jpg")
    do { try jpeg.write(to: tujuan) } catch { return nil }
    return tujuan.path
  }

  static func bacaBase64(sumber: String) throws -> String {
    try Data(contentsOf: URL(fileURLWithPath: bersihkan(sumber))).base64EncodedString()
  }

  /// Menulis salinan bertanda (base64) ke folder sementara dengan nama asli berkas; mengembalikan jalurnya.
  static func tulisBase64(data: String, nama: String) throws -> String {
    guard let isi = Data(base64Encoded: data, options: .ignoreUnknownCharacters) else {
      throw NSError(domain: "Lampiran", code: 1, userInfo: [NSLocalizedDescriptionKey: "Data berkas tidak sah"])
    }
    let folder = FileManager.default.temporaryDirectory.appendingPathComponent("tanda/\(UUID().uuidString)")
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    var aman = nama.components(separatedBy: CharacterSet(charactersIn: "/\\:*?\"<>|")).joined(separator: "_")
    if aman.trimmingCharacters(in: .whitespaces).isEmpty { aman = "berkas" }
    let tujuan = folder.appendingPathComponent(aman)
    try isi.write(to: tujuan)
    return tujuan.path
  }

  static func keJpeg(sumber: String) -> String? {
    guard let g = gambarKecil(URL(fileURLWithPath: bersihkan(sumber)), maks: 4096),
          let jpeg = UIImage(cgImage: g).jpegData(compressionQuality: 0.9) else { return nil }
    let tujuan = FileManager.default.temporaryDirectory.appendingPathComponent("heif-\(UUID().uuidString).jpg")
    do { try jpeg.write(to: tujuan) } catch { return nil }
    return tujuan.path
  }

  /// Simpan foto/video ke app Foto (izin "tambah saja"). Dokumen tidak ditangani di sini — JS memakai lembar Bagikan
  /// (Simpan ke File) di iOS. Mengembalikan true bila berhasil.
  static func simpanKeGaleri(sumber: String, nama: String, mime: String) -> Bool {
    let url = URL(fileURLWithPath: bersihkan(sumber))
    let video = mime.hasPrefix("video/")
    guard video || mime.hasPrefix("image/"), FileManager.default.fileExists(atPath: url.path) else { return false }

    var status = PHPhotoLibrary.authorizationStatus(for: .addOnly)
    if status == .notDetermined {
      let tunggu = DispatchSemaphore(value: 0)
      let izin = Wadah<PHAuthorizationStatus>(.notDetermined)
      PHPhotoLibrary.requestAuthorization(for: .addOnly) { s in izin.nilai = s; tunggu.signal() }
      tunggu.wait()
      status = izin.nilai
    }
    guard status == .authorized || status == .limited else { return false }
    do {
      try PHPhotoLibrary.shared().performChangesAndWait {
        let opsi = PHAssetResourceCreationOptions()
        opsi.originalFilename = nama
        PHAssetCreationRequest.forAsset().addResource(with: video ? .video : .photo, fileURL: url, options: opsi)
      }
      return true
    } catch {
      return false
    }
  }

  /// Salinan berkas dengan nama aslinya di folder sementara, untuk lembar Bagikan ("Simpan ke File") —
  /// berkas unduhan sendiri dinamai id blob. Salinan sebelumnya dibersihkan.
  static func salinDenganNama(sumber: String, nama: String) throws -> String {
    let fm = FileManager.default
    let akar = fm.temporaryDirectory.appendingPathComponent("bagikan", isDirectory: true)
    try? fm.removeItem(at: akar)
    let folder = akar.appendingPathComponent(UUID().uuidString, isDirectory: true)
    try fm.createDirectory(at: folder, withIntermediateDirectories: true)
    var aman = nama.replacingOccurrences(of: "[\\\\/:*?\"<>|#%\\n\\r\\t]", with: "_", options: .regularExpression)
      .trimmingCharacters(in: .whitespacesAndNewlines)
    while aman.hasPrefix(".") { aman.removeFirst() }
    let tujuan = folder.appendingPathComponent(aman.isEmpty ? "berkas" : String(aman.prefix(120)))
    try fm.copyItem(at: URL(fileURLWithPath: bersihkan(sumber)), to: tujuan)
    return tujuan.path
  }

  /// Jumlah halaman PDF, atau 0 bila berkas tidak bisa dibuka.
  static func pdfJumlah(sumber: String) -> Int {
    PDFDocument(url: URL(fileURLWithPath: bersihkan(sumber)))?.pageCount ?? 0
  }

  /// Render satu halaman PDF ke JPEG di cache; mengembalikan {uri, w, h} atau null.
  static func pdfHalaman(sumber: String, indeks: Int, lebar: Int) -> [String: Any]? {
    guard let doc = PDFDocument(url: URL(fileURLWithPath: bersihkan(sumber))),
          indeks >= 0, indeks < doc.pageCount, let hal = doc.page(at: indeks) else { return nil }
    var kotak = hal.bounds(for: .cropBox).size
    if hal.rotation % 180 != 0 { kotak = CGSize(width: kotak.height, height: kotak.width) }
    guard kotak.width > 0, kotak.height > 0 else { return nil }
    let w = min(max(lebar, 200), 2000)
    let t = max(1, Int(CGFloat(w) * kotak.height / kotak.width))
    let ukuranGambar = CGSize(width: w, height: t)
    let kecil = hal.thumbnail(of: ukuranGambar, for: .cropBox)
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    format.opaque = true
    let gambar = UIGraphicsImageRenderer(size: ukuranGambar, format: format).image { ctx in
      UIColor.white.setFill()
      ctx.fill(CGRect(origin: .zero, size: ukuranGambar))
      kecil.draw(in: CGRect(origin: .zero, size: ukuranGambar))
    }
    guard let jpeg = gambar.jpegData(compressionQuality: 0.88) else { return nil }
    let tujuan = FileManager.default.temporaryDirectory.appendingPathComponent("pdf-\(UUID().uuidString).jpg")
    do { try jpeg.write(to: tujuan) } catch { return nil }
    return ["uri": tujuan.path, "w": w, "h": t]
  }
}
