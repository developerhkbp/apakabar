// Memasang LibSignalClient (libsignal resmi Signal, Swift) ke Podfile iOS agar tetap ada setelah `expo prebuild`.
// - Pod diambil dari git dengan tag tetap; versi 0.86.x kompatibel protokol dengan libsignal-android 0.86.5.
// - Checksum arsip prebuilt libsignal_ffi.a wajib diisi (diverifikasi dari build-artifacts.signal.org).
// - LibSignalClient harus dibangun sebagai framework dinamis: libsignal_ffi.a ditautkan lewat OTHER_LDFLAGS
//   pod-nya sendiri, yang diabaikan bila pod dibangun sebagai library statis (bawaan Expo tanpa use_frameworks!).
const { withPodfile } = require('expo/config-plugins')

const VERSI = '0.86.7'
const CHECKSUM = '32dc4930afedbdd51f54f327d38e77b8ddd698a2109f74ae0250a10a2756184b'
const PENANDA = '# @apakabar libsignal'

module.exports = function withLibsignalIos(config) {
  return withPodfile(config, (mod) => {
    let p = mod.modResults.contents
    if (p.includes(PENANDA)) return mod

    const awal = `${PENANDA}
ENV['LIBSIGNAL_FFI_PREBUILD_CHECKSUM'] ||= '${CHECKSUM}'
pre_install do |installer|
  installer.pod_targets.each do |pod|
    if pod.name == 'LibSignalClient'
      def pod.build_type
        Pod::BuildType.dynamic_framework
      end
    end
  end
end
`
    const platform = /^platform :ios.*$/m
    if (!platform.test(p)) throw new Error('[with-libsignal-ios] baris `platform :ios` tidak ditemukan di Podfile')
    p = p.replace(platform, (baris) => `${baris}\n\n${awal}`)

    const expoModules = /^([ \t]*)use_expo_modules!.*$/m
    if (!expoModules.test(p)) throw new Error('[with-libsignal-ios] `use_expo_modules!` tidak ditemukan di Podfile')
    p = p.replace(expoModules, (baris, indentasi) =>
      `${baris}\n${indentasi}pod 'LibSignalClient', :git => 'https://github.com/signalapp/libsignal.git', :tag => 'v${VERSI}'`)

    mod.modResults.contents = p
    return mod
  })
}
