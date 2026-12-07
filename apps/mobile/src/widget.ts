import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import Signal from '../modules/signal-protocol/src'
import { hapusDataWidget, simpanDataWidget } from '../modules/widget-apakabar/src'
import { adaAksara, keLatin } from './aksara'
import { biometrikAktif } from './biometrik'
import { ringkas } from './konten'
import { awalNama } from './gaya'
import { ISI_SENYAP_NYALA, ISI_SENYAP_PADAM, adalahPenandaSenyap } from './senyap'
import { berandaPengumuman, kunciGrup, type Anggota, type Pengumuman, type Pesan, type RingkasGrup, type Riwayat, type StatusHarian } from './server'
import { statusSudahDilihat } from './layar/Status'
import { TEMA, type Tema } from './tema'

/**
 * Widget layar utama (iOS WidgetKit, Android AppWidget): aplikasi menyusun ringkasan JSON lalu menuliskannya ke
 * penyimpanan bersama lewat modules/widget-apakabar. Widget tidak pernah membuka koneksi atau kunci Signal sendiri.
 *
 * Privasi (pesan terenkripsi ujung ke ujung):
 * - Bawaan: isi pesan TIDAK ditulis; cuplikan menjadi "Pesan baru"/"n pesan baru". Bisa dinyalakan di Pengaturan.
 * - Kunci biometrik menyala: isi pesan tidak pernah ditulis (cuplikan dimatikan); nama obrolan, kabar, dan boaboa tetap tampil.
 * - Pesan senyap tidak pernah ditulis isinya; penanda mode senyap ditulis sebagai kalimat biasa tanpa ikon.
 */

const KUNCI_CUPLIKAN = 'widget-cuplikan'
const KUNCI_BOABOA_DIBUKA = 'boaboa-dibuka'
/** Boaboa yang lebih tua dari ini tidak lagi diberi tanda "Baru". */
const BATAS_BARU_MS = 7 * 24 * 3600_000
/** Daftar boaboa diambil ulang paling sering tiap 10 menit (kecuali dipaksa saat aplikasi kembali aktif). */
const JEDA_BOABOA_MS = 10 * 60_000

// ── Pengaturan "Tampilkan cuplikan pesan di widget" (bawaan mati) ───────────────────────────────────

const pendengarCuplikan = new Set<(v: boolean) => void>()

export async function cuplikanWidgetAktif() {
  return (await Signal.baca(KUNCI_CUPLIKAN).catch(() => null)) === '1'
}

export async function aturCuplikanWidget(aktif: boolean) {
  await Signal.simpan(KUNCI_CUPLIKAN, aktif ? '1' : '0').catch(() => {})
  pendengarCuplikan.forEach(f => f(aktif))
  terakhirJson = ''
  if (terakhirBahan) jadwalkanWidget(terakhirBahan, 0)
}

export function useCuplikanWidget() {
  const [aktif, setAktif] = useState(false)
  useEffect(() => {
    cuplikanWidgetAktif().then(setAktif)
    pendengarCuplikan.add(setAktif)
    return () => { pendengarCuplikan.delete(setAktif) }
  }, [])
  return aktif
}

// ── Boaboa yang sudah dibuka (hanya di HP ini) ──────────────────────────────────────────────────────

let boaboaDibuka: Set<string> | null = null
async function muatBoaboaDibuka() {
  if (boaboaDibuka) return boaboaDibuka
  try { boaboaDibuka = new Set(JSON.parse((await Signal.baca(KUNCI_BOABOA_DIBUKA)) ?? '[]') as string[]) } catch { boaboaDibuka = new Set() }
  return boaboaDibuka
}

/** Dipanggil saat pengumuman dibuka; tanda "Baru" di widget hilang. */
export async function tandaiBoaboaDibuka(id: string) {
  const s = await muatBoaboaDibuka()
  if (s.has(id)) return
  s.add(id)
  // simpan paling banyak 200 id terakhir
  const daftar = [...s].slice(-200)
  boaboaDibuka = new Set(daftar)
  await Signal.simpan(KUNCI_BOABOA_DIBUKA, JSON.stringify(daftar)).catch(() => {})
  terakhirJson = ''
  if (terakhirBahan) jadwalkanWidget(terakhirBahan)
}

let cacheBoaboa: Pengumuman[] = []
let boaboaDiambil = 0
async function ambilBoaboa(token: string, paksa = false) {
  if (!paksa && Date.now() - boaboaDiambil < JEDA_BOABOA_MS) return cacheBoaboa
  boaboaDiambil = Date.now()
  try { cacheBoaboa = (await berandaPengumuman(token)).filter(p => p.status === 'RILIS') } catch { /* tetap pakai salinan lama */ }
  return cacheBoaboa
}

// ── Penyusunan data ────────────────────────────────────────────────────────────────────────────────

/** Bahan mentah dari layar utama (state aplikasi). */
export type BahanWidget = {
  token: string
  tema: Tema
  pesan: Riwayat
  belumBaca: Record<string, number>
  grup: RingkasGrup[]
  anggota: Anggota[]
  status: StatusHarian[]
}

/** `warna` = rona tua (huruf inisial di mode terang, lingkaran di mode gelap); `warnaMuda` = rona muda (kebalikannya). */
type ObrolanW = { kunci: string; nama: string; inisial: string; warna: string; warnaMuda: string; waktu: number; belum: number; cuplikan: string; grup: boolean }
type KabarW = { id: string; nama: string; teks: string; suasana: string; latar: string; huruf?: string; waktu: number; kedaluwarsa: number; baru: boolean; saya: boolean }
type BoaboaW = { id: string; judul: string; isi: string; kanal: string; waktu: number; baru: boolean }

/**
 * Permukaan widget satu mode (terang atau malam). Netral dipilih per tema dengan sedikit rona tema, bukan putih/abu bawaan;
 * aksen dipakai hemat: judul, penanda belum dibaca, nama kanal, tombol tulis.
 */
export type PermukaanWidget = {
  /** latar widget (datar, tanpa gradasi) */
  latar: string
  /** isian lembut: kartu "Bagikan kabar" */
  lembut: string
  /** garis rambut pemisah, pita boaboa yang sudah dibaca */
  garis: string
  /** teks kedua: waktu, cuplikan yang sudah dibaca */
  pudar: string
  /** tinta utama */
  teks: string
  /** warna tema untuk judul dan penanda */
  aksen: string
  /** teks di atas aksen padat (angka belum dibaca, tombol +) */
  diAksen: string
}

const GRAFIT: PermukaanWidget = { latar: '#101214', lembut: '#1A1D21', garis: '#25292E', pudar: '#8B949D', teks: '#E6E9EC', aksen: '#9CC7F0', diAksen: '#101214' }

/**
 * Palet widget per tema. Mode malam dirancang sendiri (bukan inversi): latar hampir hitam yang condong ke rona tema,
 * aksen versi terang agar terbaca. Tema Hitam selalu gelap.
 */
export const PALET_WIDGET: Record<Tema, { terang: PermukaanWidget; malam: PermukaanWidget }> = {
  // kertas biru pucat, tinta biru HKBP
  standar: {
    terang: { latar: '#F5F8FB', lembut: '#E8EEF5', garis: '#E0E6ED', pudar: '#5E6D7B', teks: '#15202B', aksen: '#0B4F8A', diAksen: '#FFFFFF' },
    malam: { latar: '#11161C', lembut: '#1A222C', garis: '#242D38', pudar: '#8C99A6', teks: '#E3E9EF', aksen: '#8DB8E6', diAksen: '#11161C' },
  },
  hitam: { terang: GRAFIT, malam: GRAFIT },
  // lavender pucat, tinta ungu Adven
  adven: {
    terang: { latar: '#F8F6FA', lembut: '#EFE9F5', garis: '#E7E0EE', pudar: '#6A6176', teks: '#211A2A', aksen: '#4A1F6E', diAksen: '#FFFFFF' },
    malam: { latar: '#15111A', lembut: '#221B2B', garis: '#2C2436', pudar: '#9C92A8', teks: '#EDE7F3', aksen: '#C6A8E8', diAksen: '#15111A' },
  },
  // krem hangat, merah Natal
  natal: {
    terang: { latar: '#FBF8F4', lembut: '#F5EAE4', garis: '#ECE2DC', pudar: '#6F6460', teks: '#241A18', aksen: '#B3141E', diAksen: '#FFFFFF' },
    malam: { latar: '#171213', lembut: '#241A1B', garis: '#302526', pudar: '#A3958F', teks: '#F1E9E6', aksen: '#F0908A', diAksen: '#171213' },
  },
  // gading, emas tua Paskah
  paskah: {
    terang: { latar: '#FBF9F3', lembut: '#F3EDDC', garis: '#EBE5D5', pudar: '#6E6757', teks: '#231E13', aksen: '#7A5810', diAksen: '#FFFFFF' },
    malam: { latar: '#16140F', lembut: '#232017', garis: '#2E2A1F', pudar: '#A39C89', teks: '#F0EBDD', aksen: '#E2C06F', diAksen: '#16140F' },
  },
  // kapas putih, tinta hitam, merah bolit
  batak: {
    terang: { latar: '#F9F7F5', lembut: '#F1EAE7', garis: '#E8E0DD', pudar: '#6B6260', teks: '#1A1414', aksen: '#A61B1B', diAksen: '#FFFFFF' },
    malam: { latar: '#141010', lembut: '#221A19', garis: '#2D2423', pudar: '#A0928F', teks: '#F2EBE9', aksen: '#E57B72', diAksen: '#141010' },
  },
}

export type DataWidget = {
  v: 1
  masuk: boolean
  diperbarui: number
  tema: {
    nama: string; header: string; aksen: string; aksenTua: string; aksenMuda: string; gelap: boolean; hiasan: string
    terang: PermukaanWidget; malam: PermukaanWidget
  }
  kunci: boolean
  belumBaca: number
  obrolan: ObrolanW[]
  kabar: KabarW[]
  kabarBelum: number
  boaboa: BoaboaW[]
  boaboaBaru: number
}

/**
 * Rona lingkaran inisial: enam warna redup sekeluarga (kecerahan dan kejenuhan setara), bukan pelangi Material.
 * Mode terang: lingkaran muda + huruf tua; mode gelap: lingkaran tua + huruf muda. Kontras huruf ≥ 4,5 : 1.
 */
export const RONA_INISIAL: { nama: string; tua: string; muda: string }[] = [
  { nama: 'laut', tua: '#3D5A7A', muda: '#E1E8F0' },
  { nama: 'daun', tua: '#4A6650', muda: '#E2EBE3' },
  { nama: 'tanah', tua: '#8A5340', muda: '#F2E4DD' },
  { nama: 'ulos', tua: '#6A4C6E', muda: '#EBE2EC' },
  { nama: 'toba', tua: '#36636A', muda: '#DEEBEC' },
  { nama: 'padi', tua: '#6E5A30', muda: '#EFE8D8' },
]
/** Rona tetap per orang/grup. */
export const ronaUntuk = (kunci: string) => {
  let h = 0
  for (let i = 0; i < kunci.length; i++) h = (h * 31 + kunci.charCodeAt(i)) | 0
  return RONA_INISIAL[Math.abs(h) % RONA_INISIAL.length]
}

/** Widget tidak membawa font aksara Batak: aksara ditulis dalam bacaan Latin. */
const latin = (t: string) => (adaAksara(t) ? keLatin(t) : t)
const pangkas = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t)
const polos = (isi: string) => isi.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|__|^#+\s*|^\s*[-*•]\s+|^>\s?/gm, '').replace(/_(.+?)_/g, '$1').replace(/\s+/g, ' ').trim()

const HIASAN: Partial<Record<Tema, string>> = { natal: 'natal', paskah: 'paskah', adven: 'adven', batak: 'batak' }

/**
 * Hiasan musiman kecil di samping judul widget: tanda padat berwarna, bukan teks transparan.
 * Natal: bintang Betlehem emas. Adven: empat lilin (ungu, ungu, merah muda Gaudete, ungu). Paskah: matahari fajar.
 * Batak: tiga bolit (merah, hitam, putih; yang senada latar digambar bergaris tepi).
 * Tabel yang sama ada di Penggambar.kt (Android); Tampilan.swift (iOS) memakai warna yang sama dengan bentuk SF Symbols setara.
 */
export const HIASAN_WIDGET: Record<string, { terang: [string, string][]; malam: [string, string][] }> = {
  natal: { terang: [['✦', '#B8862B']], malam: [['✦', '#E3C06A']] },
  adven: {
    terang: [['▮', '#8B63B5'], ['▮', '#8B63B5'], ['▮', '#D58DB7'], ['▮', '#8B63B5']],
    malam: [['▮', '#B08DD6'], ['▮', '#B08DD6'], ['▮', '#E7A5C9'], ['▮', '#B08DD6']],
  },
  paskah: { terang: [['✹', '#C99A2E']], malam: [['✹', '#EFCF7A']] },
  batak: {
    terang: [['◆', '#A61B1B'], ['◆', '#1A1414'], ['◇', '#1A1414']],
    malam: [['◆', '#E57B72'], ['◇', '#F2EBE9'], ['◆', '#F2EBE9']],
  },
}

function cuplikanObrolan(terakhir: Pesan | undefined, belum: number, grup: boolean, tampilIsi: boolean, nama: (id: string) => string) {
  const jumlah = belum > 1 ? `${belum} pesan baru` : belum === 1 ? 'Pesan baru' : ''
  if (!tampilIsi || !terakhir) return jumlah
  if (terakhir.dihapus) return 'Pesan ini dihapus'
  // isi pesan senyap tidak pernah keluar dari aplikasi
  if (terakhir.senyap || terakhir.musnah) return 'Pesan senyap'
  if (terakhir.teks === ISI_SENYAP_NYALA) return 'Menyalakan mode senyap'
  if (terakhir.teks === ISI_SENYAP_PADAM) return 'Mematikan mode senyap'
  if (adalahPenandaSenyap(terakhir.teks)) return 'Mode senyap'
  const pengirim = terakhir.saya ? 'Anda: ' : grup ? `${nama(terakhir.dari).split(' ')[0]}: ` : ''
  return pangkas(`${pengirim}${latin(ringkas(terakhir.teks))}`, 120)
}

async function susun(b: BahanWidget): Promise<DataWidget> {
  // Kunci biometrik tidak mengosongkan widget (widget tidak tahu aplikasi sedang terbuka atau tidak, sehingga
  // tulisan "terkunci" menyesatkan). Yang disembunyikan hanya isi pesan: nama obrolan & jumlah belum dibaca tetap tampil.
  const kunci = false
  const [biometrik, cuplikanAktif, dilihat, dibuka, boaboa] = await Promise.all([
    biometrikAktif().catch(() => false),
    cuplikanWidgetAktif(),
    statusSudahDilihat().catch(() => new Set<string>()),
    muatBoaboaDibuka(),
    ambilBoaboa(b.token),
  ])
  const tampilIsi = cuplikanAktif && !biometrik
  const t = TEMA[b.tema] ?? TEMA.standar
  const palet = PALET_WIDGET[b.tema] ?? PALET_WIDGET.standar
  const namaOrang = new Map(b.anggota.map(a => [a.id, a.nama]))
  const nama = (id: string) => namaOrang.get(id) ?? 'Anggota'

  // Obrolan berjalan (sama dengan beranda): grup biasa + orang yang punya riwayat, terbaru dulu. Kanal biro tidak.
  type Baris = { kunci: string; nama: string; grup: boolean }
  const semua: Baris[] = [
    ...b.grup.filter(g => !g.kanal).map(g => ({ kunci: kunciGrup(g.id), nama: g.nama, grup: true })),
    ...b.anggota.filter(a => (b.pesan[a.id] ?? []).length > 0).map(a => ({ kunci: a.id, nama: a.nama, grup: false })),
  ]
  const waktu = (k: string) => (b.pesan[k] ?? []).slice(-1)[0]?.waktu ?? 0
  const urut = semua.sort((x, y) => waktu(y.kunci) - waktu(x.kunci))
  const belumBaca = urut.reduce((n, x) => n + (b.belumBaca[x.kunci] ?? 0), 0)
  const obrolan: ObrolanW[] = kunci ? [] : urut.slice(0, 5).map(x => {
    const belum = b.belumBaca[x.kunci] ?? 0
    const rona = ronaUntuk(x.kunci)
    return {
      kunci: x.kunci, nama: pangkas(x.nama, 60), inisial: awalNama(x.nama), warna: rona.tua, warnaMuda: rona.muda, waktu: waktu(x.kunci), belum, grup: x.grup,
      cuplikan: cuplikanObrolan((b.pesan[x.kunci] ?? []).slice(-1)[0], belum, x.grup, tampilIsi, nama),
    }
  })

  // Kabar: yang belum dilihat dulu, lalu terbaru; milik sendiri di akhir.
  const kini = Date.now()
  const aktif = b.status.filter(s => Date.parse(s.kedaluwarsa) > kini)
  const kabarBelum = aktif.filter(s => !s.saya && !dilihat.has(s.id)).length
  const kabar: KabarW[] = kunci ? [] : [...aktif]
    .sort((x, y) => Number(x.saya) - Number(y.saya)
      || Number(dilihat.has(x.id) || x.saya) - Number(dilihat.has(y.id) || y.saya)
      || y.dibuatPada.localeCompare(x.dibuatPada))
    .slice(0, 8)
    .map(s => {
      const tautan = s.gaya?.tautan && s.teks === s.gaya.tautan.url ? s.gaya.tautan : null
      return {
        id: s.id, nama: pangkas(s.nama, 40), saya: s.saya, baru: !s.saya && !dilihat.has(s.id),
        teks: pangkas(tautan ? `🔗 ${tautan.judul}` : latin(s.teks), 200), suasana: s.suasana ?? '',
        latar: s.gaya?.latar ?? '#0B4F8A', huruf: s.gaya?.huruf,
        waktu: Date.parse(s.dibuatPada) || 0, kedaluwarsa: Date.parse(s.kedaluwarsa) || 0,
      }
    })

  // Boaboa: pengumuman resmi, bukan pesan E2E; judul & cuplikan isi boleh tampil.
  const daftarBoaboa: BoaboaW[] = boaboa.slice(0, 4).map(p => {
    const w = Date.parse(p.dirilisPada ?? p.dibuatPada) || 0
    return {
      id: p.id, judul: pangkas(p.judul, 120), kanal: pangkas(p.kanalNama, 40), waktu: w,
      isi: kunci ? '' : pangkas(polos(p.isi), 220), baru: !dibuka.has(p.id) && kini - w < BATAS_BARU_MS,
    }
  })

  return {
    v: 1, masuk: true, diperbarui: kini,
    tema: {
      nama: b.tema, header: t.header, aksen: t.aksen, aksenTua: t.aksenTua, aksenMuda: t.aksenMuda, gelap: !!t.gelap, hiasan: HIASAN[b.tema] ?? '',
      terang: palet.terang, malam: palet.malam,
    },
    kunci, belumBaca, obrolan, kabar, kabarBelum,
    boaboa: daftarBoaboa, boaboaBaru: daftarBoaboa.filter(x => x.baru).length,
  }
}

// ── Penjadwalan (debounce) ─────────────────────────────────────────────────────────────────────────

let terakhirBahan: BahanWidget | null = null
let terakhirJson = ''
let pewaktu: ReturnType<typeof setTimeout> | undefined
let berjalan: Promise<void> = Promise.resolve()
/** Token sesi yang sudah keluar: layar utama yang belum sempat dilepas tidak boleh menulis widget lagi. */
const tokenKeluar = new Set<string>()

async function tulis() {
  const b = terakhirBahan
  if (!b) return
  const data = await susun(b)
  if (terakhirBahan !== b || tokenKeluar.has(b.token)) return // sudah keluar atau ada bahan yang lebih baru
  // label waktu "diperbarui" tidak dihitung agar widget tidak dimuat ulang tanpa perubahan isi
  const banding = JSON.stringify({ ...data, diperbarui: 0 })
  if (banding === terakhirJson) return
  terakhirJson = banding
  await simpanDataWidget(JSON.stringify(data))
}

/** Perbarui widget dari state terbaru (dirapatkan ±1 detik agar banjir pesan tidak memuat ulang widget berkali-kali). */
export function jadwalkanWidget(b: BahanWidget, jeda = 1000) {
  if (tokenKeluar.has(b.token)) return
  terakhirBahan = b
  if (pewaktu) clearTimeout(pewaktu)
  pewaktu = setTimeout(() => { pewaktu = undefined; berjalan = berjalan.then(tulis).catch(() => {}) }, jeda)
}

/** Tulis sekarang juga (aplikasi ke latar belakang). */
function segera() {
  if (!terakhirBahan) return
  if (pewaktu) { clearTimeout(pewaktu); pewaktu = undefined }
  berjalan = berjalan.then(tulis).catch(() => {})
}

/** Saat aplikasi kembali aktif: ambil ulang boaboa; saat ke latar belakang: tulis data terakhir segera. */
AppState.addEventListener('change', st => {
  if (st === 'background') segera()
  else if (st === 'active' && terakhirBahan) {
    const b = terakhirBahan
    ambilBoaboa(b.token, true).then(() => jadwalkanWidget(b)).catch(() => {})
  }
})

/** Keluar akun: hapus data widget agar layar utama tidak lagi menampilkan apa pun. */
export async function kosongkanWidget() {
  if (terakhirBahan) tokenKeluar.add(terakhirBahan.token)
  if (pewaktu) { clearTimeout(pewaktu); pewaktu = undefined }
  terakhirBahan = null
  terakhirJson = ''
  cacheBoaboa = []
  boaboaDiambil = 0
  boaboaDibuka = null
  await berjalan.catch(() => {})
  await hapusDataWidget()
}
