// Play Console menyarankan resource shrinking: R8 membuang resource Android yang tidak terpakai (dari library)
// sehingga APK/AAB lebih kecil dan hemat memori. Shrinking hanya berjalan bila minify (R8) juga hidup.
//
// Gambar dari bundel JS (require('...png')) dan suara notifikasi dimuat lewat nama saat aplikasi berjalan,
// sehingga tidak terlihat oleh shrinker. res/raw/keep.xml menjaga semua drawable dan raw agar tidak ikut terbuang.
const { withDangerousMod, withGradleProperties } = require('expo/config-plugins')
const fs = require('fs')
const path = require('path')

const PROPERTI = {
  'android.enableMinifyInReleaseBuilds': 'true',
  'android.enableShrinkResourcesInReleaseBuilds': 'true',
}

const KEEP = `<?xml version="1.0" encoding="utf-8"?>
<resources xmlns:tools="http://schemas.android.com/tools"
    tools:keep="@drawable/*,@raw/*,@mipmap/*" />
`

module.exports = function withShrinkResources(config) {
  config = withGradleProperties(config, cfg => {
    const p = cfg.modResults.filter(x => !(x.type === 'property' && x.key in PROPERTI))
    for (const [key, value] of Object.entries(PROPERTI)) p.push({ type: 'property', key, value })
    cfg.modResults = p
    return cfg
  })
  return withDangerousMod(config, [
    'android',
    async cfg => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'raw')
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(path.join(dir, 'keep.xml'), KEEP)
      return cfg
    },
  ])
}
