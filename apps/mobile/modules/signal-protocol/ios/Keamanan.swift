import Foundation
import MachO

/// Pemeriksaan jailbreak sebelum aplikasi dipakai (padanan Keamanan.kt).
/// iOS tidak menyediakan API publik untuk membaca status "Developer Mode", jadi hanya jailbreak yang diperiksa.
/// Ini pencegah, bukan jaminan mutlak (jailbreak yang disembunyikan bisa lolos).
enum Keamanan {
  private static let jalur = [
    "/Applications/Cydia.app", "/Applications/Sileo.app", "/Applications/Zebra.app",
    "/Library/MobileSubstrate/MobileSubstrate.dylib", "/usr/lib/libsubstitute.dylib", "/usr/lib/libhooker.dylib",
    "/bin/bash", "/usr/sbin/sshd", "/etc/apt", "/private/var/lib/apt/", "/private/var/lib/cydia",
    "/var/jb", "/var/binpack", "/usr/libexec/cydia",
  ]
  private static let pustakaCurigai = ["mobilesubstrate", "substitute", "libhooker", "tweakinject", "frida", "cycript", "ellekit"]

  static func dijailbreak() -> Bool {
    #if targetEnvironment(simulator)
    return false
    #else
    if jalur.contains(where: { FileManager.default.fileExists(atPath: $0) }) { return true }
    // Aplikasi App Store tidak boleh menulis di luar sandbox; bila berhasil, sandbox sudah dibobol.
    let uji = "/private/apakabar-uji-\(UUID().uuidString)"
    if (try? "x".write(toFile: uji, atomically: true, encoding: .utf8)) != nil {
      try? FileManager.default.removeItem(atPath: uji)
      return true
    }
    for i in 0..<_dyld_image_count() {
      guard let c = _dyld_get_image_name(i) else { continue }
      let nama = String(cString: c).lowercased()
      if pustakaCurigai.contains(where: { nama.contains($0) }) { return true }
    }
    return false
    #endif
  }

  static func periksa() -> [String: Bool] {
    ["root": dijailbreak(), "modePengembang": false, "debugUsb": false]
  }
}
