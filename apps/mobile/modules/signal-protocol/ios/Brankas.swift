import CryptoKit
import Foundation
import Security

/// Galat dengan pesan berbahasa Indonesia untuk kode native ApaKabaR.
struct GalatNative: LocalizedError, CustomStringConvertible {
  let pesan: String
  init(_ pesan: String) { self.pesan = pesan }
  var errorDescription: String? { pesan }
  var description: String { pesan }
}

/// Byte acak dari generator kriptografis sistem.
func byteAcak(_ jumlah: Int) throws -> Data {
  var data = Data(count: jumlah)
  let hasil = data.withUnsafeMutableBytes { SecRandomCopyBytes(kSecRandomDefault, jumlah, $0.baseAddress!) }
  guard hasil == errSecSuccess else { throw GalatNative("Gagal membuat bilangan acak") }
  return data
}

/// Penyimpanan berkas terenkripsi (padanan Brankas.kt). Kunci AES-256 acak disimpan di Keychain
/// (hanya perangkat ini, tidak ikut cadangan/iCloud); data ditulis AES-GCM (nonce 12 + ciphertext + tag 16)
/// di Application Support yang dikecualikan dari cadangan. Penulisan atomik.
final class Brankas {
  private let folder: URL
  private let gembok = NSLock()
  private var kunciTersimpan: SymmetricKey?
  private static let layanan = "id.or.hkbp.apakabar.brankas"
  private static let akun = "kunci-v1"

  init(folder: URL) {
    self.folder = folder
    siapkanFolder()
  }

  private func siapkanFolder() {
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    var nilai = URLResourceValues()
    nilai.isExcludedFromBackup = true
    var f = folder
    try? f.setResourceValues(nilai)
  }

  private func kunci() throws -> SymmetricKey {
    if let k = kunciTersimpan { return k }
    let kueri: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: Brankas.layanan,
      kSecAttrAccount as String: Brankas.akun,
      kSecReturnData as String: true,
      kSecMatchLimit as String: kSecMatchLimitOne,
    ]
    var hasil: CFTypeRef?
    let status = SecItemCopyMatching(kueri as CFDictionary, &hasil)
    if status == errSecSuccess, let data = hasil as? Data, data.count == 32 {
      let k = SymmetricKey(data: data)
      kunciTersimpan = k
      return k
    }
    // Jangan pernah membuat kunci baru bila Keychain hanya sedang tak bisa dibaca (mis. perangkat terkunci):
    // kunci baru membuat seluruh data lama tak terbaca.
    guard status == errSecItemNotFound || status == errSecSuccess else {
      throw GalatNative("Penyimpanan aman belum dapat dibuka (\(status)). Buka kunci perangkat lalu coba lagi.")
    }
    if status == errSecSuccess {
      SecItemDelete([
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: Brankas.layanan,
        kSecAttrAccount as String: Brankas.akun,
      ] as CFDictionary)
    }
    let baru = try byteAcak(32)
    let tambah: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: Brankas.layanan,
      kSecAttrAccount as String: Brankas.akun,
      kSecValueData as String: baru,
      kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
    ]
    let st = SecItemAdd(tambah as CFDictionary, nil)
    guard st == errSecSuccess else { throw GalatNative("Gagal menyimpan kunci brankas (\(st))") }
    let k = SymmetricKey(data: baru)
    kunciTersimpan = k
    return k
  }

  private func berkas(_ nama: String) throws -> URL {
    guard nama.range(of: "^[A-Za-z0-9_.-]{1,80}$", options: .regularExpression) != nil else {
      throw GalatNative("Nama berkas tidak valid")
    }
    return folder.appendingPathComponent("\(nama).bin")
  }

  func tulis(_ nama: String, _ data: Data) throws {
    gembok.lock(); defer { gembok.unlock() }
    let tujuan = try berkas(nama)
    guard let isi = try AES.GCM.seal(data, using: try kunci()).combined else {
      throw GalatNative("Gagal mengenkripsi data")
    }
    siapkanFolder()
    try isi.write(to: tujuan, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
  }

  func baca(_ nama: String) throws -> Data? {
    gembok.lock(); defer { gembok.unlock() }
    let f = try berkas(nama)
    guard FileManager.default.fileExists(atPath: f.path) else { return nil }
    let b = try Data(contentsOf: f)
    if b.count < 12 + 16 { return nil }
    return try AES.GCM.open(AES.GCM.SealedBox(combined: b), using: try kunci())
  }

  func hapus(_ nama: String) throws {
    gembok.lock(); defer { gembok.unlock() }
    try? FileManager.default.removeItem(at: try berkas(nama))
  }

  /// Menghapus semua berkas brankas (subfolder seperti media tidak disentuh; kunci Keychain tetap).
  func hapusSemua() {
    gembok.lock(); defer { gembok.unlock() }
    let isi = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.isRegularFileKey])) ?? []
    for u in isi where (try? u.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true {
      try? FileManager.default.removeItem(at: u)
    }
  }
}
