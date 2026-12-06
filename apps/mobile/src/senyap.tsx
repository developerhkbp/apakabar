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
 * - Setelah waktu baca habis (min. 60 detik, lebih lama untuk pesan panjang; bagi pengirim dihitung sejak terkirim),
 *   atau begitu aplikasi ditinggalkan,
 *   isi asli dihapus dari riwayat di perangkat dan gelembung kembali acak selamanya.
 * - Pesan senyap yang tidak pernah dibuka: isi aslinya dimusnahkan setelah 7 hari. Jejaknya (gelembung acak) tetap ada.
 * - Anggota yang masuk grup saat mode menyala tidak menerima penanda lama; penyala mode mengirim ulang penanda
 *   untuknya. Sampai penanda itu tiba, pesan senyap dari orang lain juga dianggap tanda bahwa mode menyala.
 */
const PENANDA = '⁣🕶 '
export const ISI_SENYAP_NYALA = `${PENANDA}Menyalakan mode senyap`
export const ISI_SENYAP_PADAM = `${PENANDA}Mematikan mode senyap`
export const adalahPenandaSenyap = (teks: string) => teks.startsWith(PENANDA)

/** Waktu baca minimum isi asli setelah dibuka. */
export const JEDA_SENYAP_MS = 60_000
/** Pesan senyap yang tidak dibuka sampai batas ini: isi aslinya dimusnahkan (gelembung acak tetap). */
export const BATAS_TAK_DIBUKA_MS = 7 * 24 * 3600_000
/** Batas atas waktu baca, untuk pesan sepanjang dokumen. */
export const JEDA_SENYAP_MAKS_MS = 10 * 60_000

/**
 * Waktu baca sebanding dengan panjang pesan (±12 huruf per detik, ditambah 20 detik untuk mencerna):
 * pesan pendek 60 detik, ±2.000 huruf 3 menit, paling lama 10 menit.
 */
export function jedaSenyap(p: Pesan) {
  // dokumen PDF: 1 menit per halaman, minimal 3 menit, maksimal 30 menit
  if (p.halaman) return Math.min(30 * 60_000, Math.max(3 * 60_000, p.halaman * 60_000))
  const n = p.panjang ?? p.teks.length
  return Math.min(JEDA_SENYAP_MAKS_MS, Math.max(JEDA_SENYAP_MS, 20_000 + n * 80))
}

/** "45 detik" atau "3 menit 20 detik". */
export function lamaBaca(ms: number) {
  const d = Math.ceil(ms / 1000)
  if (d < 60) return `${d} detik`
  const m = Math.floor(d / 60), sisa = d % 60
  return sisa ? `${m} menit ${sisa} detik` : `${m} menit`
}

/**
 * Mode senyap menyala bila penanda senyap terakhir (yang belum dihapus) adalah "menyalakan". Pesan senyap dari
 * orang lain yang lebih baru dari penanda mana pun juga berarti mode menyala (anggota baru belum punya penandanya).
 */
export function modeSenyap(daftar: Pesan[]) {
  for (let i = daftar.length - 1; i >= 0; i--) {
    const p = daftar[i]
    if (p.dihapus) continue
    if (p.senyap && !p.saya) return true
    if (!p.musnah && adalahPenandaSenyap(p.teks)) return p.teks === ISI_SENYAP_NYALA
  }
  return false
}

/** Penanda "menyalakan" yang membuat mode senyap menyala saat ini (null bila mode tidak dinyalakan lewat penanda). */
export function penandaNyala(daftar: Pesan[]) {
  for (let i = daftar.length - 1; i >= 0; i--) {
    const p = daftar[i]
    if (!p.dihapus && !p.senyap && adalahPenandaSenyap(p.teks)) return p.teks === ISI_SENYAP_NYALA ? p : null
  }
  return null
}

/** Isi asli pesan senyap sedang terlihat (belum musnah). */
export const sedangTerbuka = (p: Pesan) => !!p.senyap && !p.musnah && p.dibukaPada != null

/** Sisa waktu (ms) sebelum isi asli dimusnahkan; null bila belum dibuka. */
export function sisaSenyap(p: Pesan, sekarang = Date.now()) {
  if (!p.senyap || p.musnah || p.dibukaPada == null) return null
  return Math.max(0, p.dibukaPada + jedaSenyap(p) - sekarang)
}

/**
 * Pesan senyap yang harus dimusnahkan sekarang: waktu bacanya habis sejak dibuka, atau (bila `semua`)
 * semua yang sedang terbuka — dipakai saat aplikasi ditinggalkan. Pesan saya yang belum sampai server
 * (mengirim/gagal) dipertahankan agar bisa dikirim ulang.
 */
export function harusMusnah(p: Pesan, sekarang: number, semua = false) {
  if (!p.senyap || p.musnah) return false
  if (p.saya && (p.status === 'mengirim' || p.status === 'gagal')) return false
  // tidak pernah dibuka: isi asli dimusnahkan setelah 7 hari
  if (p.dibukaPada == null) return sekarang - p.waktu >= BATAS_TAK_DIBUKA_MS
  return semua || sekarang - p.dibukaPada >= jedaSenyap(p)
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
  /** Merah menyala: mode senyap langsung terbedakan dari tema gelap biasa. */
  header: '#D50000',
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
export function useSisa(p: Pesan) {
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
  if (p.halaman) return <KartuDokumenSenyap p={p} teks={teks} sisa={sisa} />
  if (!sedangTerbuka(p) || sisa === 0) {
    return (
      <View style={{ gap: 3 }}>
        <Text style={{ fontSize: 15.5, lineHeight: 21, color: WARNA_SENYAP.acak, letterSpacing: 0.6 }} accessibilityLabel="Pesan senyap tersembunyi">
          {acak(p.id, p.panjang ?? 24)}
        </Text>
        {/* isi asli sudah musnah: hanya jejak huruf acak yang tersisa, tanpa keterangan */}
        {p.musnah ? null : (
          <Text style={{ fontSize: 11.5, color: WARNA_SENYAP.aksen, fontWeight: '600' }}>{`Ketuk untuk membaca · waktu baca ${lamaBaca(jedaSenyap(p))}`}</Text>
        )}
      </View>
    )
  }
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
        <View style={{ height: 3, width: `${((sisa ?? 0) / jedaSenyap(p)) * 100}%`, backgroundColor: WARNA_SENYAP.aksen }} />
      </View>
      <Text style={{ fontSize: 11, color: WARNA_SENYAP.aksen, marginTop: 2, fontWeight: '600' }}>Musnah dalam {lamaBaca(sisa ?? 0)}</Text>
    </View>
  )
}

/** Gelembung dokumen senyap: terkunci sebelum dibuka; selama waktu baca, ketuk untuk membuka pembaca terkunci. */
function KartuDokumenSenyap({ p, teks, sisa }: { p: Pesan; teks: string; sisa: number | null }) {
  const W = WARNA_SENYAP
  const terbuka = sedangTerbuka(p) && !!sisa
  return (
    <View style={{ gap: 6, minWidth: 220 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: terbuka ? W.aksen : 'rgba(255,255,255,0.08)' }}>
        <View style={{ width: 34, height: 42, borderRadius: 5, backgroundColor: p.musnah ? '#2A3038' : '#B3261E', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 10, fontWeight: '800' }}>PDF</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: p.musnah ? W.redup : W.teks, fontWeight: '700', fontSize: 14.5 }}>Dokumen senyap</Text>
          <Text style={{ color: W.redup, fontSize: 12 }}>{p.halaman} halaman · waktu baca {lamaBaca(jedaSenyap(p))}</Text>
        </View>
      </View>
      {terbuka && teks ? <Text style={{ fontSize: 15, lineHeight: 20, color: W.teks }} selectable={false}>{teks}</Text> : null}
      {terbuka ? (
        <>
          <View style={{ height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' }}>
            <View style={{ height: 3, width: `${((sisa ?? 0) / jedaSenyap(p)) * 100}%`, backgroundColor: W.aksen }} />
          </View>
          <Text style={{ fontSize: 11.5, color: W.aksen, fontWeight: '600' }}>Ketuk untuk membuka · musnah dalam {lamaBaca(sisa ?? 0)}</Text>
        </>
      ) : p.musnah ? null : (
        <Text style={{ fontSize: 11.5, color: W.aksen, fontWeight: '600' }}>Ketuk untuk membaca · terkunci biometrik</Text>
      )}
    </View>
  )
}
