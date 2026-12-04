import Foundation
import LibSignalClient

/// Teks alamat Signal "nama.deviceId", sama dengan SignalProtocolAddress.toString() di Android.
func teksAlamat(_ a: ProtocolAddress) -> String { "\(a.name).\(a.deviceId)" }

/// Penyimpanan protokol Signal (padanan TokoSignal.kt). Seluruh isinya (identitas, prekey, sesi, sender key)
/// disimpan terenkripsi lewat [Brankas] setiap kali ada perubahan. Satu akun per perangkat.
/// Format berkasnya khusus iOS (property list biner) — tidak perlu sama dengan Android karena tidak pernah dipindah.
final class TokoSignal: IdentityKeyStore, PreKeyStore, SignedPreKeyStore, KyberPreKeyStore, SessionStore, SenderKeyStore {
  private struct Isi: Codable {
    var identitas: Data
    var regId: UInt32
    var prekeyBerikutnya: UInt32
    var identitasLawan: [String: Data] = [:]
    var preKey: [String: Data] = [:]
    var signedPreKey: [String: Data] = [:]
    var kyber: [String: Data] = [:]
    var kyberTerpakai: Set<String> = [] // "id:base64(baseKey)" — deteksi pemutaran ulang
    var sesi: [String: Data] = [:]
    var senderKey: [String: Data] = [:]
  }

  private static let berkas = "toko-signal"
  private let brankas: Brankas
  private let identitas: IdentityKeyPair
  private var isi: Isi
  private let gembok = NSRecursiveLock()

  private init(brankas: Brankas, identitas: IdentityKeyPair, isi: Isi) {
    self.brankas = brankas
    self.identitas = identitas
    self.isi = isi
  }

  static func baru(brankas: Brankas, identitas: IdentityKeyPair, regId: UInt32) throws -> TokoSignal {
    let t = TokoSignal(brankas: brankas, identitas: identitas, isi: Isi(identitas: identitas.serialize(), regId: regId, prekeyBerikutnya: 1))
    try t.simpan()
    return t
  }

  static func muat(_ brankas: Brankas) throws -> TokoSignal? {
    guard let data = try brankas.baca(berkas) else { return nil }
    let isi = try PropertyListDecoder().decode(Isi.self, from: data)
    return TokoSignal(brankas: brankas, identitas: try IdentityKeyPair(bytes: isi.identitas), isi: isi)
  }

  /// Dipanggil saat gembok sudah dipegang.
  private func simpan() throws {
    let enkoder = PropertyListEncoder()
    enkoder.outputFormat = .binary
    try brankas.tulis(TokoSignal.berkas, try enkoder.encode(isi))
  }

  private func dengan<T>(_ kerja: () throws -> T) rethrows -> T {
    gembok.lock(); defer { gembok.unlock() }
    return try kerja()
  }

  func ambilIdPreKey(_ jumlah: Int) -> [UInt32] {
    dengan { () -> [UInt32] in
      let awal = isi.prekeyBerikutnya
      isi.prekeyBerikutnya += UInt32(max(jumlah, 0))
      return Array(awal..<isi.prekeyBerikutnya)
    }
  }

  var jumlahPreKey: Int { dengan { isi.preKey.count } }

  /// Sesi dengan pengirim aktif (padanan containsSession → hasSenderChain di Android).
  func punyaSesi(_ a: ProtocolAddress) -> Bool {
    dengan { () -> Bool in
      guard let b = isi.sesi[teksAlamat(a)], let r = try? SessionRecord(bytes: b) else { return false }
      return r.hasCurrentState
    }
  }

  // MARK: IdentityKeyStore

  func identityKeyPair(context: StoreContext) throws -> IdentityKeyPair { identitas }

  func localRegistrationId(context: StoreContext) throws -> UInt32 { dengan { isi.regId } }

  func saveIdentity(_ identity: IdentityKey, for address: ProtocolAddress, context: StoreContext) throws -> IdentityChange {
    try dengan { () throws -> IdentityChange in
      let kunci = teksAlamat(address)
      let lama = isi.identitasLawan[kunci]
      let baru = identity.serialize()
      isi.identitasLawan[kunci] = baru
      try simpan()
      return (lama != nil && lama != baru) ? .replacedExisting : .newOrUnchanged
    }
  }

  // v1: percaya pada penggunaan pertama (TOFU), sama dengan Android. Verifikasi kode keamanan menyusul.
  func isTrustedIdentity(_ identity: IdentityKey, for address: ProtocolAddress, direction: Direction, context: StoreContext) throws -> Bool {
    true
  }

  func identity(for address: ProtocolAddress, context: StoreContext) throws -> IdentityKey? {
    try dengan { try isi.identitasLawan[teksAlamat(address)].map { try IdentityKey(bytes: $0) } }
  }

  // MARK: PreKeyStore

  func loadPreKey(id: UInt32, context: StoreContext) throws -> PreKeyRecord {
    try dengan { () throws -> PreKeyRecord in
      guard let b = isi.preKey[String(id)] else { throw GalatNative("Prekey \(id) tidak ada") }
      return try PreKeyRecord(bytes: b)
    }
  }

  func storePreKey(_ record: PreKeyRecord, id: UInt32, context: StoreContext) throws {
    try dengan { () throws -> Void in isi.preKey[String(id)] = record.serialize(); try simpan() }
  }

  func removePreKey(id: UInt32, context: StoreContext) throws {
    try dengan { () throws -> Void in isi.preKey.removeValue(forKey: String(id)); try simpan() }
  }

  // MARK: SignedPreKeyStore

  func loadSignedPreKey(id: UInt32, context: StoreContext) throws -> SignedPreKeyRecord {
    try dengan { () throws -> SignedPreKeyRecord in
      guard let b = isi.signedPreKey[String(id)] else { throw GalatNative("Signed prekey \(id) tidak ada") }
      return try SignedPreKeyRecord(bytes: b)
    }
  }

  func storeSignedPreKey(_ record: SignedPreKeyRecord, id: UInt32, context: StoreContext) throws {
    try dengan { () throws -> Void in isi.signedPreKey[String(id)] = record.serialize(); try simpan() }
  }

  // MARK: KyberPreKeyStore

  func loadKyberPreKey(id: UInt32, context: StoreContext) throws -> KyberPreKeyRecord {
    try dengan { () throws -> KyberPreKeyRecord in
      guard let b = isi.kyber[String(id)] else { throw GalatNative("Kyber prekey \(id) tidak ada") }
      return try KyberPreKeyRecord(bytes: b)
    }
  }

  func storeKyberPreKey(_ record: KyberPreKeyRecord, id: UInt32, context: StoreContext) throws {
    try dengan { () throws -> Void in isi.kyber[String(id)] = record.serialize(); try simpan() }
  }

  /// Kunci Kyber dipakai ulang (sebagai "last resort"), jadi pemutaran ulang dideteksi lewat base key.
  func markKyberPreKeyUsed(id: UInt32, signedPreKeyId: UInt32, baseKey: PublicKey, context: StoreContext) throws {
    try dengan { () throws -> Void in
      let tanda = "\(id):\(baseKey.serialize().base64EncodedString())"
      guard !isi.kyberTerpakai.contains(tanda) else { throw GalatNative("Base key sudah pernah dipakai") }
      isi.kyberTerpakai.insert(tanda)
      try simpan()
    }
  }

  // MARK: SessionStore

  func loadSession(for address: ProtocolAddress, context: StoreContext) throws -> SessionRecord? {
    try dengan { try isi.sesi[teksAlamat(address)].map { try SessionRecord(bytes: $0) } }
  }

  func loadExistingSessions(for addresses: [ProtocolAddress], context: StoreContext) throws -> [SessionRecord] {
    try dengan { () throws -> [SessionRecord] in
      try addresses.map { (a: ProtocolAddress) throws -> SessionRecord in
        guard let b = isi.sesi[teksAlamat(a)] else { throw GalatNative("Tidak ada sesi untuk \(teksAlamat(a))") }
        return try SessionRecord(bytes: b)
      }
    }
  }

  func storeSession(_ record: SessionRecord, for address: ProtocolAddress, context: StoreContext) throws {
    try dengan { () throws -> Void in isi.sesi[teksAlamat(address)] = record.serialize(); try simpan() }
  }

  // MARK: SenderKeyStore

  private func kunciSender(_ a: ProtocolAddress, _ d: UUID) -> String { "\(teksAlamat(a))|\(d.uuidString.lowercased())" }

  func storeSenderKey(from sender: ProtocolAddress, distributionId: UUID, record: SenderKeyRecord, context: StoreContext) throws {
    try dengan { () throws -> Void in isi.senderKey[kunciSender(sender, distributionId)] = record.serialize(); try simpan() }
  }

  func loadSenderKey(from sender: ProtocolAddress, distributionId: UUID, context: StoreContext) throws -> SenderKeyRecord? {
    try dengan { try isi.senderKey[kunciSender(sender, distributionId)].map { try SenderKeyRecord(bytes: $0) } }
  }
}
