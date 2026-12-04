import CryptoKit
import DeviceCheck
import Foundation

/// App Attest (padanan Play Integrity di Android).
/// Setiap pemeriksaan membuat kunci baru di Secure Enclave dan meminta Apple mengesahkannya untuk
/// clientDataHash = SHA256(tantangan). Gateway memverifikasi rantai sertifikat Apple, bundle id, dan tim.
enum Integritas {
  struct Galat: LocalizedError {
    let errorDescription: String?
    init(_ pesan: String) { errorDescription = pesan }
  }

  static func buat(tantangan: String, selesai: @escaping (Result<[String: String], Error>) -> Void) {
    let layanan = DCAppAttestService.shared
    guard layanan.isSupported else {
      selesai(.failure(Galat("App Attest tidak didukung perangkat ini")))
      return
    }
    layanan.generateKey { keyId, galat in
      guard let keyId else {
        selesai(.failure(galat ?? Galat("Gagal membuat kunci App Attest")))
        return
      }
      let hash = Data(SHA256.hash(data: Data(tantangan.utf8)))
      layanan.attestKey(keyId, clientDataHash: hash) { attestation, galat in
        guard let attestation else {
          selesai(.failure(galat ?? Galat("Apple tidak mengesahkan kunci")))
          return
        }
        selesai(.success(["keyId": keyId, "attestation": attestation.base64EncodedString()]))
      }
    }
  }
}
