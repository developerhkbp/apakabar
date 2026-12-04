require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

# Modul native ApaKabaR untuk iOS (padanan modul Kotlin di android/).
# LibSignalClient diambil dari git oleh plugin ./plugins/with-libsignal-ios (Podfile), bukan dari trunk.
Pod::Spec.new do |s|
  s.name           = 'SignalProtocol'
  s.version        = package['version']
  s.summary        = 'Pembungkus libsignal untuk ApaKabaR'
  s.description    = 'Protokol Signal, brankas terenkripsi, dan lampiran terenkripsi untuk ApaKabaR (iOS).'
  s.license        = 'UNLICENSED'
  s.author         = 'HKBP'
  s.homepage       = 'https://hkbp.or.id'
  s.platforms      = { :ios => '15.1' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.dependency 'LibSignalClient'

  s.frameworks = 'AVFoundation', 'CryptoKit', 'ImageIO', 'PDFKit', 'Photos', 'Security', 'UserNotifications'
  s.source_files = '**/*.{h,m,swift}'

  # LibSignalClient mengekspos modul Clang SignalFfi; pengimpor (modul ini dan target aplikasi yang
  # mengompilasi ExpoModulesProvider.swift) perlu jalur module.modulemap-nya.
  ffi = '"$(PODS_ROOT)/LibSignalClient/swift/Sources/SignalFfi"'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule',
    'SWIFT_INCLUDE_PATHS' => "$(inherited) #{ffi}",
    'HEADER_SEARCH_PATHS' => "$(inherited) #{ffi}",
  }
  s.user_target_xcconfig = {
    'SWIFT_INCLUDE_PATHS' => "$(inherited) #{ffi}",
  }
end
