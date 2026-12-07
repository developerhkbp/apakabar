/**
 * Ekstensi WidgetKit ApaKabaR (Kabar Hari Ini, Boaboa, Obrolan). Dibuat saat prebuild oleh @bacons/apple-targets;
 * data dibaca dari App Group yang ditulis modul modules/widget-apakabar.
 * @type {import('@bacons/apple-targets/app.plugin').Config}
 */
module.exports = {
  type: 'widget',
  name: 'ApaKabaRWidget',
  displayName: 'ApaKabaR',
  deploymentTarget: '17.0',
  bundleIdentifier: 'id.or.hkbp.apakabar.widget',
  entitlements: {
    'com.apple.security.application-groups': ['group.id.or.hkbp.apakabar'],
  },
  images: {
    logo_apakabar: '../../modules/widget-apakabar/android/src/main/res/drawable-nodpi/apakabar_widget_logo.png',
  },
}
