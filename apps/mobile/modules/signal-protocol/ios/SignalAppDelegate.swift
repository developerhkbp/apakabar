import ExpoModulesCore
import UIKit
import UserNotifications

/// Status notifikasi bersama antara AppDelegate dan modul JS.
enum Notifikasi {
  private static let gembok = NSLock()
  private static var tujuanTertunda: String?
  private static var penunggu: [(Result<String, Error>) -> Void] = []

  /// Tujuan dari notifikasi yang diketuk (kunci "tujuan" di payload); dibaca sekali lalu dihapus.
  static func ambilTujuan() -> String? {
    gembok.lock(); defer { gembok.unlock() }
    let t = tujuanTertunda
    tujuanTertunda = nil
    return t
  }

  static func catatTujuan(_ info: [AnyHashable: Any]) {
    guard let t = info["tujuan"] as? String else { return }
    gembok.lock(); tujuanTertunda = t; gembok.unlock()
  }

  /// Meminta izin notifikasi lalu token APNs (heksadesimal). Gagal bila izin ditolak atau APNs tidak menjawab.
  static func mintaToken(_ selesai: @escaping (Result<String, Error>) -> Void) {
    let sekali = Wadah(false)
    let kunciSekali = NSLock()
    let akhiri: (Result<String, Error>) -> Void = { hasil in
      kunciSekali.lock()
      let sudah = sekali.nilai
      sekali.nilai = true
      kunciSekali.unlock()
      if !sudah { selesai(hasil) }
    }
    UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { diizinkan, galat in
      if let galat { akhiri(.failure(galat)); return }
      guard diizinkan else { akhiri(.failure(GalatNative("Izin notifikasi tidak diberikan"))); return }
      gembok.lock(); penunggu.append(akhiri); gembok.unlock()
      DispatchQueue.main.async { UIApplication.shared.registerForRemoteNotifications() }
      // Simulator/jaringan tanpa APNs tidak pernah menjawab — jangan biarkan janji JS menggantung.
      DispatchQueue.global().asyncAfter(deadline: .now() + 30) {
        akhiri(.failure(GalatNative("Token notifikasi tidak diterima dari Apple")))
      }
    }
  }

  static func tokenDiterima(_ hasil: Result<String, Error>) {
    gembok.lock()
    let semua = penunggu
    penunggu = []
    gembok.unlock()
    semua.forEach { $0(hasil) }
  }
}

/// Penutup layar saat aplikasi masuk latar belakang, agar isi pesan tidak terlihat di pengalih aplikasi
/// (iOS tidak mengizinkan larangan tangkapan layar seperti FLAG_SECURE di Android).
enum Penutup {
  private static var tampilan: UIView?

  static func pasang() {
    guard tampilan == nil else { return }
    // Expo SDK 58 memakai siklus hidup scene; ExpoAppSceneDelegate meneruskan event ke subscriber ini.
    let semua = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap { $0.windows }
    guard let jendela = semua.first(where: { $0.isKeyWindow }) ?? semua.first else { return }
    let v = UIView(frame: jendela.bounds)
    v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    v.backgroundColor = UIColor(red: 11 / 255, green: 79 / 255, blue: 138 / 255, alpha: 1) // #0B4F8A
    let label = UILabel()
    label.text = "ApaKabaR"
    label.textColor = .white
    label.font = .systemFont(ofSize: 28, weight: .bold)
    label.translatesAutoresizingMaskIntoConstraints = false
    v.addSubview(label)
    NSLayoutConstraint.activate([
      label.centerXAnchor.constraint(equalTo: v.centerXAnchor),
      label.centerYAnchor.constraint(equalTo: v.centerYAnchor),
    ])
    jendela.addSubview(v)
    tampilan = v
  }

  static func lepas() {
    tampilan?.removeFromSuperview()
    tampilan = nil
  }
}

/// Didaftarkan lewat expo-module.config.json (appDelegateSubscribers).
public class SignalAppDelegate: ExpoAppDelegateSubscriber, UNUserNotificationCenterDelegate {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    // Harus dipasang sebelum peluncuran selesai agar ketukan notifikasi saat aplikasi mati tetap tertangkap.
    UNUserNotificationCenter.current().delegate = self
    if let info = launchOptions?[.remoteNotification] as? [AnyHashable: Any] {
      Notifikasi.catatTujuan(info)
    }
    return true
  }

  public func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
    Notifikasi.tokenDiterima(.success(deviceToken.map { String(format: "%02x", $0) }.joined()))
  }

  public func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
    Notifikasi.tokenDiterima(.failure(error))
  }

  public func applicationDidEnterBackground(_ application: UIApplication) {
    Penutup.pasang()
  }

  public func applicationWillEnterForeground(_ application: UIApplication) {
    Penutup.lepas()
  }

  public func applicationDidBecomeActive(_ application: UIApplication) {
    Penutup.lepas()
  }

  // Saat aplikasi terbuka, pesan sudah tiba lewat WebSocket — jangan tampilkan spanduk (sama dengan Android).
  public func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    willPresent notification: UNNotification,
    withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    completionHandler([])
  }

  public func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    didReceive response: UNNotificationResponse,
    withCompletionHandler completionHandler: @escaping () -> Void
  ) {
    Notifikasi.catatTujuan(response.notification.request.content.userInfo)
    completionHandler()
  }
}
