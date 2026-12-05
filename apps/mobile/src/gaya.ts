import { StyleSheet } from 'react-native'

export const HIJAU_TUA = '#0B4F8A'
export const HIJAU = '#42A5F5'
export const GELEMBUNG_KELUAR = '#D6EAFF'
export const LATAR_OBROLAN = '#E6EDF5'
export const EMAS_TUA = '#A67C00'
export const MERAH = '#E53935'
export const ABU = '#667781'
// Nada lembut (2026-12-03): latar abu kebiruan, kartu putih bersudut bulat, garis tipis, teks tidak hitam pekat.
export const LATAR = '#F2F5F9'
export const GARIS = '#E6EBF0'
export const TEKS = '#1B2733'

export const jam = (t: number) => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const awalHari = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }
const selisihHari = (t: number) => Math.round((awalHari(Date.now()) - awalHari(t)) / 86400000)

/** Pemisah hari di dalam percakapan: Hari ini, Kemarin, nama hari (7 hari terakhir), atau tanggal. */
export const labelHari = (t: number) => {
  const n = selisihHari(t)
  if (n <= 0) return 'Hari ini'
  if (n === 1) return 'Kemarin'
  const d = new Date(t)
  if (n < 7) return HARI[d.getDay()]
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`
}
export const sehari = (a: number, b: number) => awalHari(a) === awalHari(b)

/** Waktu di daftar obrolan: jam bila hari ini, selain itu Kemarin / nama hari / tanggal. */
export const waktuDaftar = (t: number) => {
  const n = selisihHari(t)
  if (n <= 0) return jam(t)
  if (n === 1) return 'Kemarin'
  const d = new Date(t)
  if (n < 7) return HARI[d.getDay()]
  return `${d.getDate()}/${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}`
}

/** Huruf awal untuk avatar; gelar di depan nama dilewati. */
export const awalNama = (nama: string) => nama.replace(/^(Pdt\.|St\.|Gr\.|Pdt|St|Gr|Dr\.|Ds\.)\s*/i, '').charAt(0).toUpperCase() || '?'

export const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: LATAR },
  header: { backgroundColor: HIJAU_TUA, paddingTop: 48, paddingBottom: 16, paddingHorizontal: 14, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden' },
  barisHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  judul: { color: '#fff', fontSize: 19, fontWeight: '700' },
  subjudul: { color: '#CFE3F7', fontSize: 12.5, marginTop: 2 },
  masukIsi: { flex: 1, padding: 28, paddingTop: 96, gap: 14 },
  masukJudul: { fontSize: 20, fontWeight: '600', color: HIJAU_TUA, textAlign: 'center' },
  masukUrai: { fontSize: 14, color: ABU, textAlign: 'center', lineHeight: 20 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: GARIS, borderRadius: 16, fontSize: 19, paddingVertical: 12, paddingHorizontal: 16, color: TEKS },
  info: { color: ABU, textAlign: 'center', fontSize: 13 },
  galat: { color: MERAH, textAlign: 'center', fontSize: 14 },
  tombol: { marginTop: 8, backgroundColor: HIJAU, borderRadius: 24, paddingVertical: 12, alignItems: 'center' },
  tombolTeks: { color: '#fff', fontSize: 16, fontWeight: '600' },
  tombolTepi: { marginTop: 8, borderRadius: 24, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: HIJAU },
  tombolTepiTeks: { color: HIJAU_TUA, fontSize: 16, fontWeight: '600' },
  kosong: { textAlign: 'center', color: ABU, padding: 32 },
  /** Baris daftar sebagai kartu putih lembut di atas latar abu. */
  barisObrolan: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11, backgroundColor: '#fff', borderRadius: 18, marginHorizontal: 12, marginVertical: 3 },
  /** Isi baris tanpa kartu (dipakai di dalam `kartuGeser`). */
  isiBaris: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11 },
  /** Pembungkus kartu untuk baris yang bisa digeser (BarisGeser). */
  kartuGeser: { borderRadius: 18, marginHorizontal: 12, marginVertical: 3, overflow: 'hidden', backgroundColor: '#fff' },
  /** Kartu umum: kelompok isian/pengaturan. */
  kartu: { backgroundColor: '#fff', borderRadius: 20, marginHorizontal: 12, marginVertical: 6, overflow: 'hidden' },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#E3EAF2', alignItems: 'center', justifyContent: 'center' },
  avatarGrup: { backgroundColor: '#BBDEFB' },
  avatarTeks: { fontSize: 18, fontWeight: '600', color: HIJAU_TUA },
  nama: { fontSize: 16, fontWeight: '600', color: TEKS },
  cuplikan: { fontSize: 14, color: ABU, marginTop: 2 },
  jamKecil: { fontSize: 12, color: ABU },
  lencana: { backgroundColor: HIJAU, minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  lencanaTeks: { color: '#fff', fontSize: 12, fontWeight: '700' },
  sistem: { alignSelf: 'center', backgroundColor: '#FFF8E1', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, margin: 8, maxWidth: '90%' },
  sistemTeks: { fontSize: 12, color: '#54656f', textAlign: 'center' },
  gelembung: { maxWidth: '80%', borderRadius: 18, paddingHorizontal: 11, paddingVertical: 7 },
  // sudut kecil di sisi pengirim seperti ekor gelembung
  keluar: { alignSelf: 'flex-end', backgroundColor: GELEMBUNG_KELUAR, borderBottomRightRadius: 6 },
  masuk: { alignSelf: 'flex-start', backgroundColor: '#fff', borderBottomLeftRadius: 6 },
  pengirim: { fontSize: 12, fontWeight: '700', color: HIJAU_TUA, marginBottom: 1 },
  isi: { fontSize: 15.5, lineHeight: 21, color: TEKS },
  meta: { fontSize: 11, color: ABU, alignSelf: 'flex-end', marginTop: 2 },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 8, backgroundColor: LATAR_OBROLAN },
  kolom: { flex: 1, backgroundColor: '#fff', borderRadius: 22, paddingHorizontal: 14, paddingVertical: 8, fontSize: 16, maxHeight: 120 },
  kirim: { width: 44, height: 44, borderRadius: 22, backgroundColor: HIJAU_TUA, alignItems: 'center', justifyContent: 'center' },
  // pencarian, tab, aksi
  cari: { backgroundColor: '#fff', borderWidth: 1, borderColor: GARIS, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, marginHorizontal: 12, marginTop: 12, marginBottom: 6, fontSize: 15.5, color: TEKS },
  // tab sebagai kontrol bersegmen: wadah abu, tab aktif berupa pil putih
  tab: { flexDirection: 'row', backgroundColor: '#E6ECF3', borderRadius: 14, padding: 4, marginHorizontal: 12, marginTop: 12, gap: 4 },
  tabItem: { flex: 1, paddingVertical: 8, paddingHorizontal: 2, alignItems: 'center', borderRadius: 10 },
  tabAktif: { backgroundColor: '#fff', elevation: 1 },
  tabTeks: { fontSize: 12.5, color: ABU, fontWeight: '600', textAlign: 'center' },
  tabTeksAktif: { color: HIJAU_TUA },
  seksi: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 6, fontSize: 12, color: '#8696A0', fontWeight: '800', letterSpacing: 0.6 },
  aksiBaris: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  aksi: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: HIJAU },
  aksiTeks: { fontSize: 13, fontWeight: '600', color: HIJAU_TUA },
  aksiBahaya: { borderColor: MERAH },
  aksiBahayaTeks: { color: MERAH },
  aksiPenuh: { backgroundColor: HIJAU },
  aksiPenuhTeks: { color: '#fff' },
  lencanaPeran: { alignSelf: 'flex-start', backgroundColor: '#E3F0FD', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1, marginTop: 3 },
  lencanaPeranTeks: { fontSize: 11, color: HIJAU_TUA, fontWeight: '700' },
  formKolom: { backgroundColor: '#F6F8FB', borderWidth: 1, borderColor: GARIS, borderRadius: 14, fontSize: 16, paddingVertical: 10, paddingHorizontal: 14, color: TEKS, marginBottom: 10 },
  centang: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#b0b8bc', alignItems: 'center', justifyContent: 'center' },
  centangAktif: { backgroundColor: HIJAU, borderColor: HIJAU },
  tabirMenu: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.25)' },
  menu: { position: 'absolute', top: 84, right: 12, backgroundColor: '#fff', borderRadius: 18, paddingVertical: 6, minWidth: 210, elevation: 8, shadowColor: '#0B2540', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
  menuItem: { paddingHorizontal: 18, paddingVertical: 13, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  menuTeks: { fontSize: 15, color: TEKS },
  tengah: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 },
  besar: { fontSize: 56 },
  kartuTautan: { backgroundColor: 'rgba(0,0,0,0.05)', borderRadius: 12, overflow: 'hidden', marginBottom: 4, minWidth: 220 },
  kartuGambar: { width: '100%', height: 130, backgroundColor: '#ddd' },
  kartuIsi: { paddingHorizontal: 8, paddingVertical: 6, gap: 1 },
  kartuJudul: { fontSize: 14, fontWeight: '600', color: '#111' },
  kartuDeskripsi: { fontSize: 12.5, color: '#444' },
  kartuSitus: { fontSize: 12, color: ABU },
  dihapusTeks: { fontSize: 14, fontStyle: 'italic', color: ABU },
})

/** Palet tema: header sampai badan aplikasi (tombol, kartu, gelembung pesan, kolom ketik, bilah bawah). */
export type Palet = {
  header: string; subjudul: string; latar: string
  aksen: string; aksenTua: string; aksenMuda: string
  gelembung: string; ruang: string; bilahKetik: string
  garis: string; garisAktif: string
  bilah: string; bilahPudar: string
  /** Tema gelap: latar, kartu, teks, dan kolom isian ikut gelap. */
  gelap?: boolean
  kartu: string; kartuTekan: string; teks: string; teksPudar: string
  kolom: string; masuk: string; pemisah: string; label: string
}
export const PALET_STANDAR: Palet = {
  header: HIJAU_TUA, subjudul: '#CFE3F7', latar: LATAR,
  aksen: '#1976D2', aksenTua: HIJAU_TUA, aksenMuda: '#E3EEF9',
  gelembung: GELEMBUNG_KELUAR, ruang: LATAR_OBROLAN, bilahKetik: '#EEF2F7',
  garis: '#EBEFF3', garisAktif: '#CFE3F8',
  bilah: HIJAU_TUA, bilahPudar: '#B9CDE2',
  kartu: '#FFFFFF', kartuTekan: '#F4F7FA', teks: TEKS, teksPudar: ABU,
  kolom: '#FFFFFF', masuk: '#FFFFFF', pemisah: '#EEF1F4', label: '#FFFFFFE6',
}
let palet: Palet = PALET_STANDAR
/** Warna tema yang sedang aktif; dibaca saat menggambar. */
export const warna = () => palet

let warnaTema = { header: HIJAU_TUA, subjudul: '#CFE3F7', latar: LATAR }
let adminAktif = false
function terapkanTema() {
  const b = s as unknown as Record<string, object>
  const p = palet
  b.keluar = { ...s.keluar, backgroundColor: p.gelembung }
  b.lencana = { ...s.lencana, backgroundColor: p.aksen }
  b.tombol = { ...s.tombol, backgroundColor: p.aksen }
  b.tombolTepi = { ...s.tombolTepi, borderColor: p.aksen }
  b.tombolTepiTeks = { ...s.tombolTepiTeks, color: p.aksenTua }
  b.pengirim = { ...s.pengirim, color: p.aksenTua }
  b.tabTeksAktif = { ...s.tabTeksAktif, color: p.aksenTua }
  b.aksi = { ...s.aksi, borderColor: p.aksen }
  b.aksiTeks = { ...s.aksiTeks, color: p.aksenTua }
  b.aksiPenuh = { ...s.aksiPenuh, backgroundColor: p.aksen }
  b.centangAktif = { ...s.centangAktif, backgroundColor: p.aksen, borderColor: p.aksen }
  b.lencanaPeran = { ...s.lencanaPeran, backgroundColor: p.aksenMuda }
  b.lencanaPeranTeks = { ...s.lencanaPeranTeks, color: p.aksenTua }
  b.avatarTeks = { ...s.avatarTeks, color: p.aksenTua }
  b.avatar = { ...s.avatar, backgroundColor: p.aksenMuda }
  // permukaan: kartu, teks, kolom isian, menu (tema gelap membalik semuanya)
  b.barisObrolan = { ...s.barisObrolan, backgroundColor: p.kartu }
  b.kartuGeser = { ...s.kartuGeser, backgroundColor: p.kartu }
  b.kartu = { ...s.kartu, backgroundColor: p.kartu }
  b.menu = { ...s.menu, backgroundColor: p.kartu }
  b.masuk = { ...s.masuk, backgroundColor: p.masuk }
  b.nama = { ...s.nama, color: p.teks }
  b.isi = { ...s.isi, color: p.teks }
  b.menuTeks = { ...s.menuTeks, color: p.teks }
  b.kartuJudul = { ...s.kartuJudul, color: p.teks }
  b.cuplikan = { ...s.cuplikan, color: p.teksPudar }
  b.jamKecil = { ...s.jamKecil, color: p.teksPudar }
  b.meta = { ...s.meta, color: p.teksPudar }
  b.kartuDeskripsi = { ...s.kartuDeskripsi, color: p.teksPudar }
  b.kartuSitus = { ...s.kartuSitus, color: p.teksPudar }
  b.dihapusTeks = { ...s.dihapusTeks, color: p.teksPudar }
  b.kosong = { ...s.kosong, color: p.teksPudar }
  b.info = { ...s.info, color: p.teksPudar }
  b.masukUrai = { ...s.masukUrai, color: p.teksPudar }
  b.masukJudul = { ...s.masukJudul, color: p.gelap ? p.teks : HIJAU_TUA }
  b.seksi = { ...s.seksi, color: p.teksPudar }
  b.tabTeks = { ...s.tabTeks, color: p.teksPudar }
  b.input = { ...s.input, backgroundColor: p.kolom, borderColor: p.garis, color: p.teks }
  b.cari = { ...s.cari, backgroundColor: p.kolom, borderColor: p.garis, color: p.teks }
  b.formKolom = { ...s.formKolom, backgroundColor: p.gelap ? p.kolom : '#F6F8FB', borderColor: p.garis, color: p.teks }
  b.kolom = { ...s.kolom, backgroundColor: p.kolom, color: p.teks }
  b.bar = { ...s.bar, backgroundColor: p.ruang }
  b.tab = { ...s.tab, backgroundColor: p.gelap ? p.kartu : '#E6ECF3' }
  b.tabAktif = { ...s.tabAktif, backgroundColor: p.gelap ? p.aksenMuda : '#fff' }
  b.sistem = { ...s.sistem, backgroundColor: p.gelap ? '#2B2717' : '#FFF8E1' }
  b.sistemTeks = { ...s.sistemTeks, color: p.gelap ? '#E8DDB5' : '#54656f' }
  b.kartuTautan = { ...s.kartuTautan, backgroundColor: p.gelap ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)' }
  // Header emas penanda admin hanya pada tema standar; tema lain tetap memakai warnanya (lencana ADMIN tetap tampil).
  const emas = adminAktif && warnaTema.header === HIJAU_TUA
  b.header = { ...s.header, backgroundColor: emas ? EMAS_TUA : warnaTema.header }
  b.subjudul = { ...s.subjudul, color: emas ? '#FFF1C7' : warnaTema.subjudul }
  b.root = { ...s.root, backgroundColor: warnaTema.latar }
}

/** Warna tema aplikasi (Standar, Hitam, Adven, Natal). */
export function setTemaWarna(p: Palet) {
  palet = p
  warnaTema = { header: p.header, subjudul: p.subjudul, latar: p.latar }
  terapkanTema()
}

/** Admin memakai header berwarna emas agar langsung terlihat; dipanggil saat peran berubah. */
export function setTemaAdmin(admin: boolean) {
  adminAktif = admin
  terapkanTema()
}
