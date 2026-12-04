package expo.modules.signalprotocol

import android.content.Context
import android.os.Build
import android.provider.Settings
import java.io.File

/**
 * Pemeriksaan keamanan perangkat sebelum aplikasi dipakai.
 * Root: kunci Signal & riwayat terenkripsi di perangkat bisa dibaca aplikasi lain berhak root.
 * Mode pengembang / debug USB: perangkat bisa dikendalikan dan diambil datanya lewat ADB.
 * Ini pencegah, bukan jaminan mutlak (root yang disembunyikan, mis. Magisk DenyList, bisa lolos).
 */
object Keamanan {
  private val JALUR_SU = listOf(
    "/system/app/Superuser.apk", "/sbin/su", "/system/bin/su", "/system/xbin/su", "/data/local/xbin/su",
    "/data/local/bin/su", "/system/sd/xbin/su", "/system/bin/failsafe/su", "/data/local/su", "/su/bin/su",
    "/system/xbin/daemonsu", "/sbin/.magisk", "/data/adb/magisk", "/data/adb/ksu", "/cache/.disable_magisk",
  )

  fun diroot(): Boolean {
    if (Build.TAGS?.contains("test-keys") == true) return true
    if (JALUR_SU.any { runCatching { File(it).exists() }.getOrDefault(false) }) return true
    return runCatching {
      val p = Runtime.getRuntime().exec(arrayOf("/system/bin/which", "su"))
      val ada = p.inputStream.bufferedReader().readLine() != null
      p.destroy()
      ada
    }.getOrDefault(false)
  }

  fun modePengembang(ctx: Context): Boolean =
    Settings.Global.getInt(ctx.contentResolver, Settings.Global.DEVELOPMENT_SETTINGS_ENABLED, 0) == 1

  fun debugUsb(ctx: Context): Boolean =
    Settings.Global.getInt(ctx.contentResolver, Settings.Global.ADB_ENABLED, 0) == 1

  fun periksa(ctx: Context): Map<String, Boolean> = mapOf(
    "root" to diroot(),
    "modePengembang" to modePengembang(ctx),
    "debugUsb" to debugUsb(ctx),
  )
}
