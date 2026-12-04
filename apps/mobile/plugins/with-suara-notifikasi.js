// Menyalin suara notifikasi HKBP (sama dengan superapp) agar tetap terpasang setelah `expo prebuild`:
// - Android: res/raw (dipakai saluran notifikasi apakabar_pesan_v1)
// - iOS: sumber daya bundel aplikasi (dipakai payload APNs "sound": "notifikasi_hkbp.wav" dari gateway)
const fs = require('fs')
const path = require('path')
const { withDangerousMod, withXcodeProject, IOSConfig } = require('expo/config-plugins')

const BERKAS = 'notifikasi_hkbp.wav'
const sumber = (projectRoot) => path.join(projectRoot, 'assets', 'sounds', BERKAS)

module.exports = function withSuaraNotifikasi(config) {
  config = withDangerousMod(config, ['android', mod => {
    const tujuan = path.join(mod.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'raw')
    fs.mkdirSync(tujuan, { recursive: true })
    fs.copyFileSync(sumber(mod.modRequest.projectRoot), path.join(tujuan, BERKAS))
    return mod
  }])

  return withXcodeProject(config, mod => {
    const { projectRoot } = mod.modRequest
    const namaProyek = IOSConfig.XcodeUtils.getProjectName(projectRoot)
    fs.copyFileSync(sumber(projectRoot), path.join(IOSConfig.Paths.getSourceRoot(projectRoot), BERKAS))
    if (!mod.modResults.hasFile(`${namaProyek}/${BERKAS}`)) {
      mod.modResults = IOSConfig.XcodeUtils.addResourceFileToGroup({
        filepath: `${namaProyek}/${BERKAS}`,
        groupName: namaProyek,
        isBuildFile: true,
        project: mod.modResults,
      })
    }
    return mod
  })
}
