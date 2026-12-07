import ExpoModulesCore
import Foundation
import WidgetKit

/// Jembatan data widget layar utama (padanan WidgetApaKabaRModule.kt).
/// JS menulis satu JSON ringkas ke UserDefaults App Group; ekstensi widget (targets/widget) membacanya.
public class WidgetApaKabaRModule: Module {
  static let grupAplikasi = "group.id.or.hkbp.apakabar"
  static let kunciData = "apakabar.widget.data"

  public func definition() -> ModuleDefinition {
    Name("WidgetApaKabaR")

    AsyncFunction("simpanDataWidget") { (json: String) in
      // App Group belum aktif (build lama tanpa entitlement): diam saja, widget tetap kosong.
      guard let d = UserDefaults(suiteName: WidgetApaKabaRModule.grupAplikasi) else { return }
      d.set(json, forKey: WidgetApaKabaRModule.kunciData)
      WidgetCenter.shared.reloadAllTimelines()
    }

    AsyncFunction("segarkanWidget") {
      WidgetCenter.shared.reloadAllTimelines()
    }

    AsyncFunction("hapusDataWidget") {
      UserDefaults(suiteName: WidgetApaKabaRModule.grupAplikasi)?.removeObject(forKey: WidgetApaKabaRModule.kunciData)
      WidgetCenter.shared.reloadAllTimelines()
    }

    // iOS tidak punya API untuk memasang widget dari aplikasi: pengguna memasangnya sendiri dari layar utama.
    Function("bisaPasangWidget") { () -> Bool in
      return false
    }

    AsyncFunction("mintaPasangWidget") { (_: String) -> Bool in
      return false
    }

    AsyncFunction("jumlahTerpasang") { (promise: Promise) in
      WidgetCenter.shared.getCurrentConfigurations { hasil in
        switch hasil {
        case .success(let daftar): promise.resolve(daftar.count)
        case .failure: promise.resolve(-1)
        }
      }
    }
  }
}
