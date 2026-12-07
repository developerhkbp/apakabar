import { requireOptionalNativeModule } from 'expo'

/** Jenis widget layar utama ApaKabaR. */
export type JenisWidget = 'kabar' | 'boaboa' | 'obrolan'

type Native = {
  /** Tulis data widget (JSON ringkas) ke penyimpanan bersama: iOS App Group, Android SharedPreferences. */
  simpanDataWidget(json: string): Promise<void>
  /** Muat ulang semua widget yang terpasang. */
  segarkanWidget(): Promise<void>
  /** Hapus data widget (dipanggil saat keluar akun), lalu muat ulang widget agar kosong. */
  hapusDataWidget(): Promise<void>
  /** Android 8+ dengan peluncur yang mendukung pemasangan langsung; iOS selalu false. */
  bisaPasangWidget(): boolean
  /** Minta peluncur memasang widget (Android). iOS tidak punya API ini → false. */
  mintaPasangWidget(jenis: string): Promise<boolean>
  /** Jumlah widget ApaKabaR yang sedang terpasang (Android; iOS memakai WidgetCenter dan bisa -1 bila tak diketahui). */
  jumlahTerpasang(): Promise<number>
}

// Opsional: build lama tanpa modul ini tetap berjalan (semua fungsi menjadi no-op).
const asli = requireOptionalNativeModule<Native>('WidgetApaKabaR')

export const widgetTersedia = !!asli

export const simpanDataWidget = (json: string) => asli?.simpanDataWidget(json).catch(() => {}) ?? Promise.resolve()
export const segarkanWidget = () => asli?.segarkanWidget().catch(() => {}) ?? Promise.resolve()
export const hapusDataWidget = () => asli?.hapusDataWidget().catch(() => {}) ?? Promise.resolve()
export const bisaPasangWidget = () => { try { return !!asli?.bisaPasangWidget() } catch { return false } }
export const mintaPasangWidget = (jenis: JenisWidget) => asli?.mintaPasangWidget(jenis).catch(() => false) ?? Promise.resolve(false)
export const jumlahTerpasang = () => asli?.jumlahTerpasang().catch(() => -1) ?? Promise.resolve(-1)
