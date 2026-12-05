import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import type { Pesan } from './server'

/**
 * Mode senyap (stealth) pada percakapan pribadi atau grup.
 *
 * - Menyala/padam lewat pesan penanda terenkripsi biasa (U+2063 + 🕶). Keadaan mode = penanda terakhir
 *   di riwayat percakapan, sehingga semua peserta berpindah mode bersamaan tanpa bantuan server.
 * - Pesan yang dikirim selama mode menyala membawa tanda `s:1` di dalam isi terenkripsinya.
 * - Penerima melihat huruf acak; isi asli baru tampil setelah diketuk (dan lolos biometrik bila tersedia).
 * - 60 detik setelah dibuka (bagi pengirim: 60 detik setelah terkirim), atau begitu aplikasi ditinggalkan,
 *   isi asli dihapus dari riwayat di perangkat dan gelembung kembali acak selamanya.
 */
const PENANDA = '⁣🕶 '
export const ISI_SENYAP_NYALA = `${PENANDA}Menyalakan mode senyap`
export const ISI_SENYAP_PADAM = `${PENANDA}Mematikan mode senyap`
export const adalahPenandaSenyap = (teks: string) => teks.startsWith(PENANDA)

/** Lama isi asli boleh terlihat setelah dibuka. */
export const JEDA_SENYAP_MS = 60_000

/** Mode senyap menyala bila penanda senyap terakhir (yang belum dihapus) adalah "menyalakan". */
export function modeSenyap(daftar: Pesan[]) {
  for (let i = daftar.length - 1; i >= 0; i--) {
    const p = daftar[i]
    if (!p.dihapus && adalahPenandaSenyap(p.teks)) return p.teks === ISI_SENYAP_NYALA
  }
  return false
}

/** Isi asli pesan senyap sedang terlihat (belum musnah). */
export const sedangTerbuka = (p: Pesan) => !!p.senyap && !p.musnah && p.dibukaPada != null

/** Sisa waktu (ms) sebelum isi asli dimusnahkan; null bila belum dibuka. */
export function sisaSenyap(p: Pesan, sekarang = Date.now()) {
  if (!p.senyap || p.musnah || p.dibukaPada == null) return null
  return Math.max(0, p.dibukaPada + JEDA_SENYAP_MS - sekarang)
}

/**
 * Pesan senyap yang harus dimusnahkan sekarang: sudah lewat 60 detik sejak dibuka, atau (bila `semua`)
 * semua yang sedang terbuka — dipakai saat aplikasi ditinggalkan. Pesan saya yang belum sampai server
 * (mengirim/gagal) dipertahankan agar bisa dikirim ulang.
 */
export function harusMusnah(p: Pesan, sekarang: number, semua = false) {
  if (!p.senyap || p.musnah || p.dibukaPada == null) return false
  if (p.saya && (p.status === 'mengirim' || p.status === 'gagal')) return false
  return semua || sekarang - p.dibukaPada >= JEDA_SENYAP_MS
}

/** Menghapus isi asli: hanya panjangnya yang tersisa (untuk menggambar huruf acak). */
export const musnahkan = (p: Pesan): Pesan => ({ ...p, teks: '', musnah: true, reaksi: undefined, favorit: undefined })

const HURUF = 'ȺƀȻđɆƒǤĦƗɈꝀŁⱮŊØⱣꝖɌȿŦɄꝞⱲӾɎƵɐʚɔɖǝɟɓɥᴉɾʞʃɯʊɵʠɹʂʇʉʌʍχʎʐ▒░▓⌁⌇◊'
/** Huruf acak sepanjang `n` (spasi tetap di tempat yang mirip kalimat), ditentukan oleh `benih` agar tidak berkedip. */
export function acak(benih: string, n: number) {
  let h = 2166136261
  for (let i = 0; i < benih.length; i++) h = Math.imul(h ^ benih.charCodeAt(i), 16777619)
  const acakAngka = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296 }
  const panjang = Math.min(Math.max(n, 6), 160)
  let s = ''
  for (let i = 0; i < panjang; i++) s += i > 0 && s[s.length - 1] !== ' ' && acakAngka() < 0.16 ? ' ' : HURUF[Math.floor(acakAngka() * HURUF.length)]
  return s
}

export const WARNA_SENYAP = {
  latar: '#07090B',
  ruang: '#0D1014',
  header: '#000000',
  masuk: '#1A1F25',
  keluar: '#14302A',
  teks: '#E6EBF0',
  redup: '#8A96A3',
  aksen: '#7CE0B5',
  acak: '#5E6B78',
  bilah: '#0B0E12',
  kolom: '#1A1F25',
}

/** Detik tersisa, diperbarui tiap ¼ detik selama isi asli terbuka. */
function useSisa(p: Pesan) {
  const [sekarang, setSekarang] = useState(Date.now())
  const terbuka = sedangTerbuka(p)
  useEffect(() => {
    if (!terbuka) return
    const t = setInterval(() => setSekarang(Date.now()), 250)
    return () => clearInterval(t)
  }, [terbuka])
  return sisaSenyap(p, sekarang)
}

/**
 * Isi gelembung pesan senyap: huruf acak + ajakan ketuk, atau isi asli dengan tanda air nama pembaca
 * dan hitungan mundur sebelum dimusnahkan.
 */
export function IsiSenyap({ p, teks, tandaAir }: { p: Pesan; teks: string; tandaAir: string }) {
  const sisa = useSisa(p)
  if (!sedangTerbuka(p) || sisa === 0) {
    return (
      <View style={{ gap: 3 }}>
        <Text style={{ fontSize: 15.5, lineHeight: 21, color: WARNA_SENYAP.acak, letterSpacing: 0.6 }} accessibilityLabel="Pesan senyap tersembunyi">
          {acak(p.id, p.panjang ?? 24)}
        </Text>
        <Text style={{ fontSize: 11.5, color: p.musnah ? WARNA_SENYAP.redup : WARNA_SENYAP.aksen, fontWeight: '600' }}>
          {p.musnah ? '🕶 Isi asli sudah dimusnahkan' : '🕶 Ketuk untuk membaca · musnah 60 detik setelah dibuka'}
        </Text>
      </View>
    )
  }
  const detik = Math.ceil((sisa ?? 0) / 1000)
  return (
    <View style={{ overflow: 'hidden' }}>
      <Text style={{ fontSize: 15.5, lineHeight: 21, color: WARNA_SENYAP.teks }} selectable={false}>{teks}</Text>
      {/* Tanda air: nama pembaca dan waktunya, agar foto layar dari HP lain dapat ditelusuri */}
      <View pointerEvents="none" style={{ position: 'absolute', left: -20, right: -20, top: -6, bottom: -6, justifyContent: 'space-around', transform: [{ rotate: '-12deg' }] }}>
        {[0, 1, 2].map(i => (
          <Text key={i} numberOfLines={1} style={{ fontSize: 10, color: 'rgba(255,255,255,0.13)', fontWeight: '700' }}>
            {`${tandaAir}   ${tandaAir}   ${tandaAir}`}
          </Text>
        ))}
      </View>
      <View style={{ height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.12)', marginTop: 6, overflow: 'hidden' }}>
        <View style={{ height: 3, width: `${((sisa ?? 0) / JEDA_SENYAP_MS) * 100}%`, backgroundColor: WARNA_SENYAP.aksen }} />
      </View>
      <Text style={{ fontSize: 11, color: WARNA_SENYAP.aksen, marginTop: 2, fontWeight: '600' }}>🕶 Musnah dalam {detik} detik</Text>
    </View>
  )
}
