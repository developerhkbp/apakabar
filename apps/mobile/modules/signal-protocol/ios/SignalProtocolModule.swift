import ExpoModulesCore
import Foundation
import UIKit
import LibSignalClient

/// Pembungkus libsignal untuk ApaKabaR di iOS (padanan SignalProtocolModule.kt; API JS identik).
/// Satu akun per perangkat; seluruh kunci dan sesi disimpan terenkripsi lewat [TokoSignal] + [Brankas].
/// Byte dikirim ke JS sebagai base64. Format pesan/lampiran sama persis dengan Android.
public class SignalProtocolModule: Module {
  /// Semua operasi protokol Signal berurutan (padanan SESSION_LOCK di libsignal Java).
  private let antreanSignal = DispatchQueue(label: "id.or.hkbp.apakabar.signal", qos: .userInitiated)
  /// Brankas data aplikasi (token, riwayat) — berurutan agar simpan/baca tidak bertukar urutan.
  private let antreanData = DispatchQueue(label: "id.or.hkbp.apakabar.data", qos: .userInitiated)
  /// Unggah/unduh/thumbnail/PDF boleh paralel dan tidak menahan antrean lain.
  private let antreanBerkas = DispatchQueue(label: "id.or.hkbp.apakabar.berkas", qos: .userInitiated, attributes: .concurrent)

  private let gembok = NSLock()
  private var toko: TokoSignal?
  /// Pengamat tangkapan layar & perekaman layar (iOS tidak bisa melarangnya; aplikasi hanya diberi tahu).
  private var pengamatLayar: [NSObjectProtocol] = []

  private static let folderData: URL = {
    let dasar = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    return dasar.appendingPathComponent("apakabar", isDirectory: true)
  }()
  private static let folderMedia = folderData.appendingPathComponent("media", isDirectory: true)
  private static let brankas = Brankas(folder: folderData)

  private var brankas: Brankas { SignalProtocolModule.brankas }

  private func setelToko(_ t: TokoSignal?) {
    gembok.lock(); toko = t; gembok.unlock()
  }

  private func ambil() throws -> TokoSignal {
    gembok.lock(); defer { gembok.unlock() }
    if let t = toko { return t }
    guard let t = try TokoSignal.muat(brankas) else { throw GalatNative("Perangkat belum didaftarkan") }
    toko = t
    return t
  }

  public func definition() -> ModuleDefinition {
    Name("SignalProtocol")

    // iOS tidak mengizinkan larangan tangkapan layar (tak ada padanan FLAG_SECURE).
    // tangkapanLayar: dikirim SESUDAH pengguna memotret layar → JS memberi tahu lawan bicara.
    // perekamanLayar: rekam layar / AirPlay / mirroring mulai atau berhenti → JS menyembunyikan isi.
    Events("tangkapanLayar", "perekamanLayar")

    OnStartObserving {
      guard self.pengamatLayar.isEmpty else { return }
      let pusat = NotificationCenter.default
      self.pengamatLayar = [
        pusat.addObserver(forName: UIApplication.userDidTakeScreenshotNotification, object: nil, queue: .main) { [weak self] _ in
          self?.sendEvent("tangkapanLayar", [:])
        },
        pusat.addObserver(forName: UIScreen.capturedDidChangeNotification, object: nil, queue: .main) { [weak self] _ in
          self?.sendEvent("perekamanLayar", ["direkam": UIScreen.main.isCaptured])
        },
      ]
    }

    OnStopObserving {
      self.pengamatLayar.forEach { NotificationCenter.default.removeObserver($0) }
      self.pengamatLayar = []
    }

    AsyncFunction("sedangDirekam") { () -> Bool in
      UIScreen.main.isCaptured
    }.runOnQueue(.main)

    Function("versi") { () -> String in "libsignal-swift 0.86.7" }

    /// Jailbreak — aplikasi menolak berjalan bila terdeteksi (mode pengembang tak bisa dibaca di iOS).
    Function("periksaPerangkat") { () -> [String: Bool] in Keamanan.periksa() }

    Function("ada") { () -> Bool in (try? self.brankas.baca("toko-signal")) != nil }

    /// Membuat identitas baru dan menggantikan yang lama (dipakai saat masuk).
    AsyncFunction("daftar") { (jumlahOtp: Int) throws -> [String: Any] in
      self.brankas.hapusSemua()
      self.setelToko(nil)
      let (t, paket) = try SinyalInti.daftar(brankas: self.brankas, jumlahOtp: jumlahOtp)
      self.setelToko(t)
      return paket
    }.runOnQueue(antreanSignal)

    /// Membuat prekey sekali-pakai tambahan untuk diunggah ke server.
    AsyncFunction("buatPrekeyBaru") { (jumlah: Int) throws -> [[String: Any]] in
      try SinyalInti.buatPreKey(try self.ambil(), jumlah)
    }.runOnQueue(antreanSignal)

    Function("jumlahPrekey") { () throws -> Int in try self.ambil().jumlahPreKey }

    Function("punyaSesi") { (dengan: String) throws -> Bool in
      try self.ambil().punyaSesi(try SinyalInti.alamat(dengan))
    }

    AsyncFunction("mulaiSesi") { (p: [String: Any]) throws in
      try SinyalInti.mulaiSesi(try self.ambil(), p)
    }.runOnQueue(antreanSignal)

    AsyncFunction("enkripsi") { (untuk: String, teks: String) throws -> [String: Any] in
      try SinyalInti.enkripsi(try self.ambil(), untuk, teks)
    }.runOnQueue(antreanSignal)

    AsyncFunction("dekripsi") { (dari: String, jenis: Int, isi: String) throws -> String in
      try SinyalInti.dekripsi(try self.ambil(), dari, jenis, isi)
    }.runOnQueue(antreanSignal)

    AsyncFunction("buatKunciGrup") { (idGrup: String) throws -> String in
      try SinyalInti.buatKunciGrup(try self.ambil(), idGrup)
    }.runOnQueue(antreanSignal)

    AsyncFunction("terimaKunciGrup") { (dari: String, kunci: String) throws in
      try SinyalInti.terimaKunciGrup(try self.ambil(), dari, kunci)
    }.runOnQueue(antreanSignal)

    AsyncFunction("enkripsiGrup") { (idGrup: String, teks: String) throws -> String in
      try SinyalInti.enkripsiGrup(try self.ambil(), idGrup, teks)
    }.runOnQueue(antreanSignal)

    AsyncFunction("dekripsiGrup") { (dari: String, isi: String) throws -> String in
      try SinyalInti.dekripsiGrup(try self.ambil(), dari, isi)
    }.runOnQueue(antreanSignal)

    /// Token APNs perangkat ini, berawalan "apns:" agar gateway membedakannya dari token FCM Android.
    /// App Attest: kunci baru di Secure Enclave + attestation Apple untuk tantangan sekali pakai dari gateway.
    AsyncFunction("buktiIntegritas") { (tantangan: String, _: Double, promise: Promise) in
      Integritas.buat(tantangan: tantangan) { hasil in
        switch hasil {
        case .success(let isi): promise.resolve(isi)
        case .failure(let e): promise.reject("ERR_INTEGRITAS", e.localizedDescription)
        }
      }
    }

    AsyncFunction("tokenPush") { (promise: Promise) in
      Notifikasi.mintaToken { hasil in
        switch hasil {
        case .success(let token): promise.resolve("apns:" + token)
        case .failure(let galat): promise.reject(GalatNative("Gagal mengambil token push: \(galat.localizedDescription)"))
        }
      }
    }

    /// Android membuat saluran notifikasi bersuara; di iOS suara ditentukan payload APNs.
    Function("siapkanSaluranPesan") { () -> Bool in true }

    /// Tujuan dari notifikasi yang diketuk; dibaca sekali lalu dihapus.
    Function("tujuanNotifikasi") { () -> String? in Notifikasi.ambilTujuan() }

    /// Menu Bagikan ke aplikasi ini belum ada di iOS (butuh Share Extension).
    AsyncFunction("bagikanMasuk") { () -> String? in nil }

    // --- Brankas terenkripsi untuk data aplikasi (token, riwayat pesan) ---
    AsyncFunction("simpan") { (nama: String, nilai: String) throws in
      try self.brankas.tulis("data-\(nama)", Data(nilai.utf8))
    }.runOnQueue(antreanData)

    AsyncFunction("baca") { (nama: String) throws -> String? in
      try self.brankas.baca("data-\(nama)").map { String(decoding: $0, as: UTF8.self) }
    }.runOnQueue(antreanData)

    AsyncFunction("hapusSemua") { () in
      self.setelToko(nil)
      self.brankas.hapusSemua()
      try? FileManager.default.removeItem(at: SignalProtocolModule.folderMedia)
    }.runOnQueue(antreanSignal)

    // --- Lampiran terenkripsi (foto, video, dokumen) ---
    AsyncFunction("unggahBerkas") { (sumber: String, url: String, token: String) throws -> [String: Any] in
      try Lampiran.unggah(sumber: sumber, url: url, token: token)
    }.runOnQueue(antreanBerkas)

    AsyncFunction("unduhBerkas") { (url: String, token: String, kunci: String, iv: String, namaFile: String) throws -> String in
      let aman = namaFile.replacingOccurrences(of: "[^A-Za-z0-9._-]", with: "_", options: .regularExpression)
      return try Lampiran.unduh(
        url: url, token: token, kunciB64: kunci, ivB64: iv,
        tujuan: SignalProtocolModule.folderMedia.appendingPathComponent(aman)
      )
    }.runOnQueue(antreanBerkas)

    AsyncFunction("thumbnail") { (sumber: String, video: Bool, maks: Int) -> String? in
      Lampiran.thumbnail(sumber: sumber, video: video, maks: maks)
    }.runOnQueue(antreanBerkas)

    AsyncFunction("keJpeg") { (sumber: String) -> String? in Lampiran.keJpeg(sumber: sumber) }
      .runOnQueue(antreanBerkas)

    AsyncFunction("tandaiGambar") { (sumber: String, teks: String) -> String? in
      Lampiran.tandaiGambar(sumber: sumber, teks: teks)
    }.runOnQueue(antreanBerkas)

    AsyncFunction("bacaBase64") { (sumber: String) throws -> String in try Lampiran.bacaBase64(sumber: sumber) }
      .runOnQueue(antreanBerkas)

    AsyncFunction("tulisBase64") { (data: String, nama: String) throws -> String in try Lampiran.tulisBase64(data: data, nama: nama) }
      .runOnQueue(antreanBerkas)

    // Menghapus salinan lokal (dokumen senyap yang waktunya habis). Hanya di folder media aplikasi atau folder sementara.
    AsyncFunction("hapusBerkas") { (jalur: String) -> Bool in
      let url = URL(fileURLWithPath: jalur.replacingOccurrences(of: "file://", with: "")).standardizedFileURL.resolvingSymlinksInPath()
      let izin = [SignalProtocolModule.folderMedia, FileManager.default.temporaryDirectory]
        .map { $0.standardizedFileURL.resolvingSymlinksInPath().path + "/" }
      guard izin.contains(where: { url.path.hasPrefix($0) }), FileManager.default.fileExists(atPath: url.path) else { return false }
      return (try? FileManager.default.removeItem(at: url)) != nil
    }.runOnQueue(antreanBerkas)

    AsyncFunction("simpanKeGaleri") { (sumber: String, nama: String, mime: String) -> Bool in
      Lampiran.simpanKeGaleri(sumber: sumber, nama: nama, mime: mime)
    }.runOnQueue(antreanBerkas)

    AsyncFunction("pdfJumlah") { (sumber: String) -> Int in Lampiran.pdfJumlah(sumber: sumber) }
      .runOnQueue(antreanBerkas)

    AsyncFunction("pdfHalaman") { (sumber: String, indeks: Int, lebar: Int) -> [String: Any]? in
      Lampiran.pdfHalaman(sumber: sumber, indeks: indeks, lebar: lebar)
    }.runOnQueue(antreanBerkas)

    Function("ukuranBerkas") { (sumber: String) -> Double in Lampiran.ukuran(sumber) }

    /// Khusus iOS: salinan bernama asli untuk lembar Bagikan.
    AsyncFunction("salinDenganNama") { (sumber: String, nama: String) throws -> String in
      try Lampiran.salinDenganNama(sumber: sumber, nama: nama)
    }.runOnQueue(antreanBerkas)
  }

}

/// Operasi protokol Signal (dipisah dari kelas modul publik agar tipe libsignal tidak bocor ke API publik).
enum SinyalInti {
  static let konteks = NullContext()

  static func alamat(_ nama: String) throws -> ProtocolAddress { try ProtocolAddress(name: nama, deviceId: 1) }

  static func deb64(_ v: Any?) throws -> Data {
    guard let s = v as? String, let d = Data(base64Encoded: s) else { throw GalatNative("Data base64 tidak valid") }
    return d
  }

  static func angka(_ v: Any?) throws -> UInt32 {
    guard let n = v as? NSNumber else { throw GalatNative("Angka tidak valid") }
    return n.uint32Value
  }

  static func uuid(_ s: String) throws -> UUID {
    guard let u = UUID(uuidString: s) else { throw GalatNative("ID grup tidak valid") }
    return u
  }

  static func sekarangMs() -> UInt64 { UInt64(Date().timeIntervalSince1970 * 1000) }

  /// Identitas baru + signed prekey (id 1) + Kyber prekey (id 1) + prekey sekali-pakai, sama dengan Android.
  static func daftar(brankas: Brankas, jumlahOtp: Int) throws -> (TokoSignal, [String: Any]) {
    let identitas = IdentityKeyPair.generate()
    let regId = UInt32.random(in: 1...16380)
    let t = try TokoSignal.baru(brankas: brankas, identitas: identitas, regId: regId)

    let spk = PrivateKey.generate()
    let spkSig = identitas.privateKey.generateSignature(message: spk.publicKey.serialize())
    try t.storeSignedPreKey(SignedPreKeyRecord(id: 1, timestamp: sekarangMs(), privateKey: spk, signature: spkSig), id: 1, context: konteks)

    let kyber = KEMKeyPair.generate()
    let kyberSig = identitas.privateKey.generateSignature(message: kyber.publicKey.serialize())
    try t.storeKyberPreKey(KyberPreKeyRecord(id: 1, timestamp: sekarangMs(), keyPair: kyber, signature: kyberSig), id: 1, context: konteks)

    let paket: [String: Any] = [
      "deviceId": 1,
      "regId": Int(regId),
      "identitas": identitas.publicKey.serialize().base64EncodedString(),
      "signedPreKey": ["id": 1, "pub": spk.publicKey.serialize().base64EncodedString(), "sig": spkSig.base64EncodedString()] as [String: Any],
      "kyber": ["id": 1, "pub": kyber.publicKey.serialize().base64EncodedString(), "sig": kyberSig.base64EncodedString()] as [String: Any],
      "oneTime": try buatPreKey(t, jumlahOtp),
    ]
    return (t, paket)
  }

  static func buatPreKey(_ t: TokoSignal, _ jumlah: Int) throws -> [[String: Any]] {
    var hasil: [[String: Any]] = []
    for id in t.ambilIdPreKey(jumlah) {
      let k = PrivateKey.generate()
      try t.storePreKey(PreKeyRecord(id: id, privateKey: k), id: id, context: konteks)
      hasil.append(["id": Int(id), "pub": k.publicKey.serialize().base64EncodedString()])
    }
    return hasil
  }

  static func mulaiSesi(_ t: TokoSignal, _ p: [String: Any]) throws {
    guard let spk = p["signedPreKey"] as? [String: Any], let ky = p["kyber"] as? [String: Any],
          let nama = p["nama"] as? String else { throw GalatNative("Bundle prekey tidak lengkap") }
    let regId = try angka(p["regId"])
    let deviceId = try angka(p["deviceId"])
    let identitas = try IdentityKey(bytes: try deb64(p["identitas"]))
    let bundle: PreKeyBundle
    if let ot = p["oneTime"] as? [String: Any] {
      bundle = try PreKeyBundle(
        registrationId: regId,
        deviceId: deviceId,
        prekeyId: try angka(ot["id"]),
        prekey: try PublicKey(try deb64(ot["pub"])),
        signedPrekeyId: try angka(spk["id"]),
        signedPrekey: try PublicKey(try deb64(spk["pub"])),
        signedPrekeySignature: try deb64(spk["sig"]),
        identity: identitas,
        kyberPrekeyId: try angka(ky["id"]),
        kyberPrekey: try KEMPublicKey(try deb64(ky["pub"])),
        kyberPrekeySignature: try deb64(ky["sig"])
      )
    } else {
      bundle = try PreKeyBundle(
        registrationId: regId,
        deviceId: deviceId,
        signedPrekeyId: try angka(spk["id"]),
        signedPrekey: try PublicKey(try deb64(spk["pub"])),
        signedPrekeySignature: try deb64(spk["sig"]),
        identity: identitas,
        kyberPrekeyId: try angka(ky["id"]),
        kyberPrekey: try KEMPublicKey(try deb64(ky["pub"])),
        kyberPrekeySignature: try deb64(ky["sig"])
      )
    }
    try processPreKeyBundle(bundle, for: try alamat(nama), sessionStore: t, identityStore: t, context: konteks)
  }

  static func enkripsi(_ t: TokoSignal, _ untuk: String, _ teks: String) throws -> [String: Any] {
    let c = try signalEncrypt(message: Data(teks.utf8), for: try alamat(untuk), sessionStore: t, identityStore: t, context: konteks)
    return ["jenis": Int(c.messageType.rawValue), "isi": c.serialize().base64EncodedString()]
  }

  /// jenis 3 = PreKeySignalMessage (CiphertextMessage.PREKEY_TYPE di Android), lainnya SignalMessage.
  static func dekripsi(_ t: TokoSignal, _ dari: String, _ jenis: Int, _ isi: String) throws -> String {
    let a = try alamat(dari)
    let bytes = try deb64(isi)
    let keluar: Data
    if jenis == 3 {
      keluar = try signalDecryptPreKey(
        message: try PreKeySignalMessage(bytes: bytes), from: a,
        sessionStore: t, identityStore: t, preKeyStore: t, signedPreKeyStore: t, kyberPreKeyStore: t,
        context: konteks
      )
    } else {
      keluar = try signalDecrypt(message: try SignalMessage(bytes: bytes), from: a, sessionStore: t, identityStore: t, context: konteks)
    }
    return String(decoding: keluar, as: UTF8.self)
  }

  static func buatKunciGrup(_ t: TokoSignal, _ idGrup: String) throws -> String {
    let d = try SenderKeyDistributionMessage(from: try alamat("saya"), distributionId: try uuid(idGrup), store: t, context: konteks)
    return d.serialize().base64EncodedString()
  }

  static func terimaKunciGrup(_ t: TokoSignal, _ dari: String, _ kunci: String) throws {
    try processSenderKeyDistributionMessage(
      try SenderKeyDistributionMessage(bytes: try deb64(kunci)), from: try alamat(dari), store: t, context: konteks
    )
  }

  static func enkripsiGrup(_ t: TokoSignal, _ idGrup: String, _ teks: String) throws -> String {
    let c = try groupEncrypt(Data(teks.utf8), from: try alamat("saya"), distributionId: try uuid(idGrup), store: t, context: konteks)
    return c.serialize().base64EncodedString()
  }

  static func dekripsiGrup(_ t: TokoSignal, _ dari: String, _ isi: String) throws -> String {
    String(decoding: try groupDecrypt(try deb64(isi), from: try alamat(dari), store: t, context: konteks), as: UTF8.self)
  }
}
