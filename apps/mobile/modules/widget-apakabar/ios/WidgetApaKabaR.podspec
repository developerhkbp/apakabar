require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

# Jembatan data widget layar utama ApaKabaR (iOS): menulis JSON ke App Group lalu memuat ulang WidgetKit.
# Tampilan widget sendiri ada di targets/widget (ekstensi WidgetKit, dibuat oleh @bacons/apple-targets).
Pod::Spec.new do |s|
  s.name           = 'WidgetApaKabaR'
  s.version        = package['version']
  s.summary        = 'Data widget layar utama ApaKabaR'
  s.description    = 'Menyimpan ringkasan obrolan, kabar, dan boaboa untuk widget WidgetKit ApaKabaR.'
  s.license        = 'UNLICENSED'
  s.author         = 'HKBP'
  s.homepage       = 'https://hkbp.or.id'
  s.platforms      = { :ios => '15.1' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'WidgetKit'
  s.source_files = '**/*.{h,m,swift}'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }
end
