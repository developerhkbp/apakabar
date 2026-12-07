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

type ObrolanW = { kunci: string; nama: string; inisial: string; warna: string; waktu: number; belum: number; cuplikan: string; grup: boolean }
type KabarW = { id: string; nama: string; teks: string; suasana: string; latar: string; huruf?: string; waktu: number; kedaluwarsa: number; baru: boolean; saya: boolean }
type BoaboaW = { id: string; judul: string; isi: string; kanal: string; waktu: number; baru: boolean }
export type DataWidget = {
  v: 1
  masuk: boolean
  diperbarui: number
  tema: { nama: string; header: string; aksen: string; aksenTua: string; aksenMuda: string; gelap: boolean; hiasan: string }
  kunci: boolean
  belumBaca: number
  obrolan: ObrolanW[]
  kabar: KabarW[]
  kabarBelum: number
  boaboa: BoaboaW[]
  boaboaBaru: number
}

/** Warna lingkaran inisial (tetap per orang/grup). */
const WARNA_INISIAL = ['#0B4F8A', '#C2185B', '#2E7D32', '#6A1B9A', '#E65100', '#00838F', '#5D4037', '#AD1457', '#283593', '#1B7F3B']
const warnaUntuk = (kunci: string) => {
  let h = 0
  for (let i = 0; i < kunci.length; i++) h = (h * 31 + kunci.charCodeAt(i)) | 0
  return WARNA_INISIAL[Math.abs(h) % WARNA_INISIAL.length]
}

/** Widget tidak membawa font aksara Batak: aksara ditulis dalam bacaan Latin. */
const latin = (t: string) => (adaAksara(t) ? keLatin(t) : t)
const pangkas = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t)
const polos = (isi: string) => isi.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|__|^#+\s*|^\s*[-*•]\s+|^>\s?/gm, '').replace(/_(.+?)_/g, '$1').replace(/\s+/g, ' ').trim()

const HIASAN: Partial<Record<Tema, string>> = { natal: 'natal', paskah: 'paskah', adven: 'adven', batak: 'batak' }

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
    return {
      kunci: x.kunci, nama: pangkas(x.nama, 60), inisial: awalNama(x.nama), warna: warnaUntuk(x.kunci), waktu: waktu(x.kunci), belum, grup: x.grup,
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
    tema: { nama: b.tema, header: t.header, aksen: t.aksen, aksenTua: t.aksenTua, aksenMuda: t.aksenMuda, gelap: !!t.gelap, hiasan: HIASAN[b.tema] ?? '' },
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
