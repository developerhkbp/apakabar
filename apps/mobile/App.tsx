import { StatusBar } from 'expo-status-bar'
import Signal from './modules/signal-protocol/src'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ActivityIndicator, Alert, AppState, BackHandler, FlatList, Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  adaOnline, adminRingkasan, blokirAnggota, bukaBlokirAnggota, bungkusReaksi, bungkusUbah, klaimRiwayat, mintaIzin, ringkasanKontak, statusKontak, terimaIzin, tolakIzin, daftarAnggota, daftarGrupLengkap, mulaiKanal, daftarKomentarStatus, daftarStatus, detailGrup, hapusKomentarStatus, hapusStatus, muatArsipStatus, simpanArsipStatus, keluar, kirimKomentarStatus, simpanStatus, kunciGrup, mintaOtp, mintaKodeAdmin, muatRiwayat, muatSesi, Obrolan,
  daftarAliasSebutan, muatDaftarTersimpan, profilAnggota, simpanDaftarTersimpan, simpanRiwayat, type AliasSebutan, sudahOnboarding, tandaiOnboarding, ubahFotoGrup, ubahFotoSaya, verifikasi, versiFotoSaya,
  GalatApi, type PermintaanObrolan, type StatusKontak, type Anggota, type DetailGrup, type ArsipStatus, type GayaStatus, type InfoKanalGrup, type StatusHarian, type Pengumuman, type Pesan, type RingkasGrup, type Riwayat, type Sesi,
  belumDukung, tandaiBerkasSenyap,
} from './src/server'
import { awalNama, EMAS_TUA, jam, s, setTemaAdmin, waktuDaftar, warna } from './src/gaya'
import { Menunggu } from './src/layar/Menunggu'
import { Admin } from './src/layar/Admin'
import { BuatGrup, InfoGrup } from './src/layar/Grup'
import { buka, bungkus, bungkusLampiran, cuplikanBalas, denganBalasan, gantiTeks, jadikanSenyap, ringkas, untukDiteruskan } from './src/konten'
import { harusMusnah, ISI_SENYAP_NYALA, ISI_SENYAP_PADAM, modeSenyap, musnahkan, penandaNyala } from './src/senyap'
import { biometrikAktif, useBiometrikAktif, verifikasiBiometrik } from './src/biometrik'
import { hapusSalinanSenyap, saring, unggahSemua, type Terpilih } from './src/lampiran'
import { TombolKembali } from './src/ui'
import { IkonGrup } from './src/ikon'
import { Galeri } from './src/layar/Galeri'
import { ambilPratinjau, cariTautan } from './src/pratinjau'
import { Percakapan } from './src/layar/Percakapan'
import { Favorit } from './src/layar/Favorit'
import { BarisGeser, type AksiGeser } from './src/layar/BarisGeser'
import { BarisPermintaan, BilahIzin } from './src/layar/Izin'
import { BarisStatus, DetailStatus, KartuStatusSaya, urutanStatus, useVersiDilihat } from './src/layar/Status'
import { jadwalkanWidget, kosongkanWidget, tandaiBoaboaDibuka } from './src/widget'
import { Teruskan } from './src/layar/Teruskan'
import { PengamanLayar } from './src/pengaman'
import { HiasanLatar, HiasanTema, muatTema, simpanTema, TEMA, temaAktif, type Tema } from './src/tema'
import { GerbangBiometrik } from './src/biometrik'
import { LambangKanal, LayarKanal, TabKanal } from './src/layar/Kanal'
import { EditorPengumuman, KelolaPengumuman, LayarPengumuman, TabPengumuman } from './src/layar/Pengumuman'
import { BilahTab, type Tab } from './src/layar/BilahTab'
import { Avatar, setTokenFoto } from './src/avatar'
import { Profil } from './src/layar/Profil'
import { TabProfil } from './src/layar/ProfilSaya'
import { TombolHapusAkun } from './src/layar/HapusAkun'
import { Kontak } from './src/layar/Kontak'
import { InfoPesan } from './src/layar/InfoPesan'
import { MenuPesan, type ItemMenu } from './src/layar/MenuPesan'
import { Onboarding } from './src/layar/Onboarding'
import { adaMasalah, PerangkatTidakAman, useKeamananPerangkat } from './src/layar/PerangkatTidakAman'
import { Pengaturan } from './src/layar/Pengaturan'
import { Bacaan, type IdBacaan } from './src/layar/Bacaan'
import { LacakDokumen } from './src/layar/LacakDokumen'
import { Logo, Wordmark } from './src/logo'
import { useTarikSegarkan } from './src/segarkan'
import { JamKecil, keadaanKirim, PutaranKecil } from './src/tanda'
import { ISI_TANGKAPAN, PelindungRekam, useTangkapanLayar } from './src/tangkapan'
import { useFonts } from 'expo-font'
import { NotoSansBatak_400Regular } from '@expo-google-fonts/noto-sans-batak'
import { FONT_BATAK } from './src/aksara'
import { gayaAksara } from './src/aksara-ui'
import { warna as permukaan } from './src/gaya'

/** Pesan boleh diubah paling lama 24 jam setelah dikirim. */
const BATAS_UBAH_MS = 24 * 3600_000
/** Isi pesan tanpa teks dan tanpa lampiran: mengubah pesan menjadi seperti ini sama dengan menghapusnya. */
const kosongIsi = (isi: string) => { const k = buka(isi); return !k.teks.trim() && !k.lampiran?.length }

export default function App() {
  // Font aksara Batak dibawa aplikasi (banyak HP, terutama iPhone, tidak memilikinya). Tidak menahan tampilan.
  useFonts({ [FONT_BATAK]: NotoSansBatak_400Regular })
  return (
    <SafeAreaProvider>
      <AppInti />
    </SafeAreaProvider>
  )
}

function AppInti() {
  const [sesi, setSesi] = useState<Sesi | null>(null)
  const [memuat, setMemuat] = useState(true)
  const [perkenalan, setPerkenalan] = useState(false)
  useEffect(() => {
    Promise.all([muatSesi(), sudahOnboarding()]).then(([x, sudah]) => { setSesi(x); setPerkenalan(!x && !sudah); setMemuat(false) })
  }, [])
  const keluarDariPerangkat = useCallback(async () => { await kosongkanWidget(); await keluar(); setSesi(null) }, [])
  const keamanan = useKeamananPerangkat()
  // Perangkat root/jailbreak atau mode pengembang menyala: aplikasi tidak dibuka sama sekali (data tidak dihapus).
  if (adaMasalah(keamanan.temuan)) return <PerangkatTidakAman temuan={keamanan.temuan} ulang={keamanan.ulang} />
  const isi = memuat ? <View style={s.root} />
    : !sesi && perkenalan ? <Onboarding selesai={() => { tandaiOnboarding(); setPerkenalan(false) }} />
    : !sesi ? <Masuk onMasuk={setSesi} />
    : sesi.status === 'MENUNGGU' ? <Menunggu sesi={sesi} onAktif={setSesi} onKeluar={keluarDariPerangkat} />
    : <Utama sesi={sesi} onKeluar={keluarDariPerangkat} />
  return (
    <View style={{ flex: 1 }}>
      {isi}
      {sesi && sesi.status !== 'MENUNGGU' ? <GerbangBiometrik /> : null}
      <PelindungRekam />
    </View>
  )
}

function Masuk({ onMasuk }: { onMasuk: (x: Sesi) => void }) {
  const [nomor, setNomor] = useState('')
  const [kode, setKode] = useState('')
  const [tahap, setTahap] = useState<'nomor' | 'kode'>('nomor')
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState('')
  const [info, setInfo] = useState('')
  const [lewatAdmin, setLewatAdmin] = useState(false)

  const jalan = async (fn: () => Promise<void>) => {
    setSibuk(true)
    setGalat('')
    try { await fn() } catch (e) { setGalat((e as Error).message) } finally { setSibuk(false) }
  }

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <View style={s.masukIsi}>
        <View style={{ alignItems: 'center', marginBottom: 20, gap: 10 }}><Logo ukuran={88} /><Wordmark tinggi={40} varian="gelap" /></View>
        <Text style={s.masukJudul}>Masukkan nomor HP Anda</Text>
        <Text style={s.masukUrai}>
          {tahap === 'nomor'
            ? 'Kode masuk 6 digit dikirim lewat WhatsApp. Tidak memakai WhatsApp? Minta kode ke admin.'
            : lewatAdmin
              ? 'Masukkan kode 6 digit yang disampaikan admin ApaKabaR kepada Anda.'
              : 'Masukkan kode 6 digit yang dikirim ke WhatsApp Anda.'}
        </Text>
        {tahap === 'nomor' ? (
          <TextInput style={s.input} value={nomor} onChangeText={setNomor} placeholder="Nomor HP, mis. 0812xxxxxxx" keyboardType="phone-pad" autoFocus />
        ) : (
          <TextInput style={[s.input, { letterSpacing: 8, textAlign: 'center' }]} value={kode} onChangeText={setKode} placeholder="------" keyboardType="number-pad" maxLength={6} autoFocus />
        )}
        {info ? <Text style={s.info}>{info}</Text> : null}
        {galat ? <Text style={s.galat}>{galat}</Text> : null}
        <Pressable
          style={[s.tombol, sibuk && { opacity: 0.5 }]}
          disabled={sibuk}
          onPress={() => jalan(async () => {
            if (tahap === 'nomor') {
              const r = await mintaOtp(nomor)
              if (r.kodeDev) setInfo(`(mode uji) kode: ${r.kodeDev}`)
              setTahap('kode')
            } else {
              onMasuk(await verifikasi(nomor, kode))
            }
          })}
        >
          {sibuk ? <ActivityIndicator color="#fff" /> : <Text style={s.tombolTeks}>{tahap === 'nomor' ? 'Kirim kode lewat WhatsApp' : 'Verifikasi'}</Text>}
        </Pressable>
        {tahap === 'nomor' ? (
          // Jalur tanpa aplikasi lain: admin utama menerbitkan kode dan menyampaikannya lewat telepon/tatap muka.
          <Pressable
            disabled={sibuk}
            onPress={() => jalan(async () => {
              const r = await mintaKodeAdmin(nomor)
              setLewatAdmin(true)
              setInfo(r.pesan)
              setTahap('kode')
            })}
            style={({ pressed }) => ({ marginTop: 12, paddingVertical: 13, borderRadius: 24, alignItems: 'center', borderWidth: 1.5, borderColor: '#0B4F8A', backgroundColor: pressed ? '#E3EEF9' : 'transparent', opacity: sibuk ? 0.5 : 1 })}
          >
            <Text style={{ color: '#0B4F8A', fontSize: 15, fontWeight: '700' }}>Minta kode ke admin (tanpa WhatsApp)</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => { setTahap('nomor'); setKode(''); setInfo(''); setGalat(''); setLewatAdmin(false) }} hitSlop={8} style={{ marginTop: 14, alignSelf: 'center' }}>
            <Text style={{ color: '#0B4F8A', fontSize: 14, fontWeight: '600' }}>Ganti nomor atau cara masuk</Text>
          </Pressable>
        )}
      </View>
    </View>
  )
}

type Layar =
  | { j: 'daftar' }
  | { j: 'orang'; anggota: Anggota }
  | { j: 'grup'; grup: RingkasGrup; balik?: Layar }
  | { j: 'infoGrup'; grup: RingkasGrup }
  | { j: 'galeri'; grup: RingkasGrup }
  | { j: 'kontak' }
  | { j: 'profil'; jenis: 'anggota' | 'grup'; anggota?: Anggota; grup?: RingkasGrup; balik: Layar }
  | { j: 'teruskan'; isi: string; kunciAsal: string; asal?: { d: string; n: string }; balik: Layar }
  | { j: 'infoPesan'; kunci: string; id: string; grup?: RingkasGrup; lawan?: Anggota; balik: Layar }
  | { j: 'buatGrup' }
  | { j: 'admin' }
  | { j: 'lacak' }
  | { j: 'pengaturan' }
  | { j: 'bacaan'; id: IdBacaan }
  | { j: 'favorit' }
  | { j: 'status'; id: string; balik: Layar; arah?: 1 | -1; urut?: string[] }
  | { j: 'bagikan'; teks: string; berkas: Terpilih[] }
  | { j: 'kanal'; id: string; nama: string }
  | { j: 'pengumuman'; id: string; balik: Layar }
  | { j: 'kelolaPengumuman' }
  | { j: 'editorPengumuman'; kanal: { id: string; nama: string; sayaPimpinan: boolean }; awal?: Pengumuman; balik: Layar }


/** Ikon kaca pembesar untuk kolom cari (digambar dengan View, tanpa emoji). */
function IkonCari({ warna = '#8696A0' }: { warna?: string }) {
  return (
    <View style={{ width: 18, height: 18 }}>
      <View style={{ width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: warna }} />
      <View style={{ position: 'absolute', left: 10, top: 12.4, width: 7, height: 2.2, borderRadius: 1, backgroundColor: warna, transform: [{ rotate: '45deg' }] }} />
    </View>
  )
}

/** Teks yang akan dienkripsi: bila memuat tautan, metadata situs diambil di perangkat ini dan ikut dikirim. */
async function siapkanIsi(teks: string): Promise<string> {
  const url = cariTautan(teks)
  if (!url) return teks
  return bungkus(teks, await ambilPratinjau(url))
}

/** Tautan pembuka aplikasi (dari widget) hanya ditangani sekali per proses, walau layar utama dipasang ulang. */
let tautanAwalDitangani = false

function Utama({ sesi, onKeluar }: { sesi: Sesi; onKeluar: () => void }) {
  const [peran, setPeran] = useState(sesi.peran ?? 'USER')
  const [anggota, setAnggota] = useState<Anggota[]>([])
  const [grup, setGrup] = useState<RingkasGrup[]>([])
  const [menunggu, setMenunggu] = useState(0)
  const [pesan, setPesan] = useState<Riwayat>({})
  const [dimuat, setDimuat] = useState(false)
  const [belumBaca, setBelumBaca] = useState<Record<string, number>>({})
  /** Reaksi terakhir orang lain per obrolan: tampil di pratinjau beranda dan menaikkan obrolan ke atas (seperti WhatsApp). */
  const [reaksiTerakhir, setReaksiTerakhir] = useState<Record<string, { oleh: string; emoji: string; ref: string; pengirimId: string; waktu: number }>>({})
  const [layar, setLayar] = useState<Layar>({ j: 'daftar' })
  const [tab, setTab] = useState<Tab>('obrolan')
  /** Profil sendiri kini satu halaman: tab Profil. */
  const bukaProfilSaya = () => { setLayar({ j: 'daftar' }); setTab('profil') }
  const [tema, setTema] = useState<Tema>(temaAktif())
  useEffect(() => { muatTema().then(setTema) }, [])
  const [online, setOnline] = useState<Record<string, boolean>>({})
  const [menuPesan, setMenuPesan] = useState<ItemMenu[] | null>(null)
  const kunciKanal = useRef(new Set<string>())
  const [fotoSaya, setFotoSaya] = useState(0)
  const [statusList, setStatusList] = useState<StatusHarian[]>([])
  const [izin, setIzin] = useState<Record<string, StatusKontak>>({})
  const [kontak, setKontak] = useState<{ masuk: PermintaanObrolan[]; diblokir: string[] }>({ masuk: [], diblokir: [] })
  const [sibukIzin, setSibukIzin] = useState(false)
  const [menuReaksi, setMenuReaksi] = useState<{ saatIni?: string; pilih: (emoji: string) => void } | null>(null)
  const insets = useSafeAreaInsets()
  /** Pesan yang sedang dibalas di percakapan `kunci`. */
  const [balasan, setBalasan] = useState<{ kunci: string; p: Pesan } | null>(null)
  /** Pesan saya yang sedang diubah isinya di percakapan `kunci`. */
  const [sunting, setSunting] = useState<{ kunci: string; p: Pesan } | null>(null)
  /** Percakapan yang sudah lolos biometrik untuk pesan senyap; batal saat keluar dari percakapan atau aplikasi ditinggalkan. */
  const senyapTerverifikasi = useRef<string | null>(null)
  const [cari, setCari] = useState('')
  const [pilahan, setPilahan] = useState<'semua' | 'pribadi' | 'grup'>('semua')
  /** Kolom cari di beranda terlipat; baru muncul setelah ikon cari diketuk. */
  const [cariBuka, setCariBuka] = useState(false)
  const tutupCari = () => { setCari(''); setCariBuka(false) }
  const [tersambung, setTersambung] = useState(false)
  // Hook harus di atas semua return dini (mis. layar Admin), kalau tidak React crash
  const [geserBuka, setGeserBuka] = useState<string | null>(null)
  const obrolan = useRef<Obrolan | null>(null)
  const sedangUlang = useRef(new Set<string>()) // id pesan yang sedang dikirim ulang
  const tersambungRef = useRef(false)
  const pesanRef = useRef<Riwayat>({})
  const layarRef = useRef<Layar>(layar)
  layarRef.current = layar
  // Tombol back bawaan Android mengikuti tombol kembali di aplikasi: tutup menu dulu, lalu mundur satu layar.
  const backRef = useRef<() => boolean>(() => false)
  backRef.current = () => {
    if (menuPesan) { setMenuPesan(null); return true }
    const l = layar
    switch (l.j) {
      case 'daftar':
        if (cariBuka) { tutupCari(); return true } // tombol kembali menutup kolom cari dulu
        if (tab !== 'obrolan') { setTab('obrolan'); return true }
        return false // di beranda: biarkan Android menutup aplikasi
      case 'profil': case 'teruskan': case 'infoPesan': case 'status': case 'pengumuman': setLayar(l.balik); return true
      case 'grup': setLayar(l.balik ?? { j: 'daftar' }); return true
      case 'editorPengumuman':
        Alert.alert('Tutup editor?', 'Perubahan yang belum disimpan akan hilang.', [{ text: 'Batal', style: 'cancel' }, { text: 'Tutup', style: 'destructive', onPress: () => setLayar(l.balik) }])
        return true
      case 'infoGrup': setLayar({ j: 'grup', grup: l.grup }); return true
      case 'galeri': setLayar({ j: 'infoGrup', grup: l.grup }); return true
      case 'bacaan': setLayar({ j: 'pengaturan' }); return true
      default: setLayar({ j: 'daftar' }); return true
    }
  }
  useEffect(() => {
    const b = BackHandler.addEventListener('hardwareBackPress', () => backRef.current())
    return () => b.remove()
  }, [])
  const adalahAdmin = peran !== 'USER'
  setTokenFoto(sesi.token)
  const muatFotoSaya = useCallback(() => versiFotoSaya(sesi.token, sesi.id).then(r => setFotoSaya(r.fotoV)).catch(() => {}), [sesi.token, sesi.id])
  useEffect(() => { muatFotoSaya() }, [muatFotoSaya])
  // Status harian: dimuat saat masuk, saat aplikasi kembali aktif, dan tiap menit.
  useEffect(() => { try { Signal.siapkanSaluranPesan() } catch { /* build lama tanpa fungsi ini */ } }, [])
  const muatStatus = useCallback(() => daftarStatus(sesi.token).then(setStatusList).catch(() => {}), [sesi.token])
  useEffect(() => {
    muatStatus()
    const t = setInterval(muatStatus, 60_000)
    const l = AppState.addEventListener('change', st => { if (st === 'active') muatStatus() })
    return () => { clearInterval(t); l.remove() }
  }, [muatStatus])
  const statusSaya = statusList.find(x => x.saya) ?? null
  // Arsip status saya di HP: status yang sudah lewat 24 jam hilang dari server, tetapi salinannya tetap ada di sini.
  const [arsip, setArsip] = useState<ArsipStatus[]>([])
  const [arsipSiap, setArsipSiap] = useState(false)
  useEffect(() => { muatArsipStatus().then(d => { setArsip(d); setArsipSiap(true) }) }, [])
  useEffect(() => {
    if (!arsipSiap) return
    const milik = statusList.filter(x => x.saya)
    if (!milik.length) return
    setArsip(lama => {
      const ada = new Set(lama.map(a => a.id))
      const baru = milik.filter(m => !ada.has(m.id)).map(({ id, teks, suasana, gaya, dibuatPada }) => ({ id, teks, suasana, gaya, dibuatPada }))
      if (!baru.length) return lama
      const hasil = [...baru, ...lama].sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada)).slice(0, 300)
      simpanArsipStatus(hasil)
      return hasil
    })
  }, [statusList, arsipSiap])
  const hapusArsip = (id: string) => setArsip(lama => { const hasil = lama.filter(a => a.id !== id); simpanArsipStatus(hasil); return hasil })
  const tambahStatus = async (teks: string, suasana?: string, gaya?: GayaStatus) => { await simpanStatus(sesi.token, teks, suasana, gaya); muatStatus() }
  // Permintaan izin pesan & daftar blokir: dimuat saat masuk, saat aplikasi aktif, tiap menit, dan saat ada kabar dari server.
  const muatKontak = useCallback(() => ringkasanKontak(sesi.token).then(setKontak).catch(() => {}), [sesi.token])
  const muatIzin = useCallback((id: string) => statusKontak(sesi.token, id).then(st => setIzin(x => ({ ...x, [id]: st }))).catch(() => {}), [sesi.token])
  useEffect(() => {
    muatKontak()
    const t = setInterval(muatKontak, 60_000)
    const l = AppState.addEventListener('change', st => { if (st === 'active') muatKontak() })
    return () => { clearInterval(t); l.remove() }
  }, [muatKontak])
  // Percakapan lama (riwayat ada di perangkat ini) diakui ke server; diterima otomatis begitu kedua pihak mengaku.
  const sudahKlaim = useRef(false)
  useEffect(() => {
    if (!dimuat || !tersambung || sudahKlaim.current) return
    const ids = Object.entries(pesan).filter(([k, v]) => !k.startsWith('g:') && v.length > 0).map(([k]) => k)
    sudahKlaim.current = true
    if (ids.length) klaimRiwayat(sesi.token, ids).then(() => { muatKontak(); const l = layarRef.current; if (l.j === 'orang') muatIzin(l.anggota.id) }).catch(() => { sudahKlaim.current = false })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dimuat, tersambung])
  /** Menjalankan aksi izin/blokir lalu menyimpan status terbaru lawan bicara. */
  const aksiIzin = async (id: string, jalankan: () => Promise<unknown>) => {
    setSibukIzin(true)
    try {
      const r = await jalankan()
      if (typeof r === 'string') setIzin(x => ({ ...x, [id]: r as StatusKontak }))
      else muatIzin(id)
      muatKontak()
    } catch (e) {
      Alert.alert('Tidak berhasil', (e as Error)?.message || 'Periksa koneksi lalu coba lagi.')
    } finally {
      setSibukIzin(false)
    }
  }
  setTemaAdmin(adalahAdmin) // header emas untuk admin (dipasang sebelum layar anak dirender)
  useEffect(() => () => setTemaAdmin(false), [])

  const tambah = (kunci: string, p0: Pesan) => setPesan(x => {
    const k0 = p0.senyap ? null : buka(p0.teks)
    const hal = k0?.senyap ? k0.lampiran?.[0]?.h : undefined
    const p: Pesan = k0?.senyap ? { ...p0, senyap: true, panjang: k0.teks.length, ...(hal ? { halaman: hal } : {}), dibukaPada: p0.saya ? p0.waktu : undefined } : p0
    const lama = x[kunci] ?? []
    const urut = lama.length > 0 && lama[lama.length - 1].waktu > p.waktu // hanya bila pesan lama dikirim ulang
    return { ...x, [kunci]: urut ? [...lama, p].sort((a, b) => a.waktu - b.waktu) : [...lama, p] }
  })
  const hapusLokal = (kunci: string, id: string) => setPesan(x => ({ ...x, [kunci]: (x[kunci] ?? []).filter(p => p.id !== id) }))
  /** Mengubah satu pesan (menurut id) di percakapan `kunci`; diam saja bila pesan itu sudah dihapus. */
  const ubahPesan = (kunci: string, id: string, ubah: (p: Pesan) => Pesan) =>
    setPesan(x => ({ ...x, [kunci]: (x[kunci] ?? []).map(p => (p.id === id ? ubah(p) : p)) }))

  /**
   * Mengirim isi ke percakapan (kunci orang atau `g:<id>`). Pesan LANGSUNG tampil bertanda "mengirim…" sebelum
   * enkripsi dan jaringan berjalan, jadi tidak tampak hilang saat sinyal lambat. `siapkan` (opsional) menyusun isi
   * akhir sesudah gelembung tampil (mis. pratinjau tautan). `idLama` = mengirim ulang pesan yang sudah ada di layar.
   * Gangguan jaringan → dikirim ulang sendiri di latar belakang; penolakan lain (mis. diblokir) → ⚠ ketuk untuk kirim ulang.
   */
  const kirimKe = async (kunci: string, isi: string, diam = false, waktuAsli?: number, siapkan?: () => Promise<string>, idLama?: string) => {
    const waktu = waktuAsli ?? Date.now()
    const id = idLama ?? `k${waktu}-${Math.random().toString(36).slice(2, 8)}`
    if (idLama) ubahPesan(kunci, id, p => ({ ...p, status: 'mengirim', gagalJaringan: undefined }))
    else tambah(kunci, { id, dari: sesi.id, teks: isi, waktu, saya: true, status: 'mengirim' })
    let akhir = isi
    try {
      if (siapkan) akhir = await siapkan().catch(() => isi)
      const o = obrolan.current!
      let hasil: Pesan
      if (kunci.startsWith('g:')) {
        const d: DetailGrup = await detailGrup(sesi.token, kunci.slice(2)) // daftar anggota & kunci grup terbaru
        hasil = await o.kirimGrup({ id: d.id, idDistribusi: d.idDistribusi, anggotaIds: d.anggota.map(a => a.id) }, akhir)
      } else {
        hasil = await o.kirim(kunci, akhir)
      }
      // id gelembung tetap (tidak berkedip); ref = id kiriman, dipakai tanda terima, hapus, ubah, dan balasan
      ubahPesan(kunci, id, p => ({ ...p, teks: hasil.teks, ref: hasil.ref, status: hasil.status, gagalJaringan: undefined }))
      return null
    } catch (e) {
      // Gangguan jaringan/koneksi: pesan tetap tampil bertanda "menunggu jaringan", tanpa peringatan, dan dikirim
      // ulang sendiri di latar belakang sampai berhasil. Hanya penolakan lain (mis. diblokir) yang dimunculkan.
      const jaringan = !(e instanceof GalatApi) || e.status === 0 || !tersambungRef.current
      if (!jaringan && !diam) Alert.alert('Pesan belum terkirim', ((e as Error)?.message || String(e)) + ' Ketuk pesan bertanda ⚠ untuk mengirim ulang.')
      ubahPesan(kunci, id, p => ({ ...p, teks: akhir, status: 'gagal', gagalJaringan: jaringan }))
      // Alasan kegagalan untuk pemanggil yang mengirim diam-diam (mis. meneruskan ke banyak tujuan).
      return jaringan ? 'Belum tersambung; akan dikirim otomatis saat koneksi pulih' : (e as Error)?.message || String(e)
    }
  }
  /** Teks dari kolom ketik: langsung tampil; pratinjau tautan (bila ada) disusun sesudah gelembung muncul. */
  const kirimTeks = async (kunci: string, teks: string): Promise<void | false> => {
    const b = balasan && balasan.kunci === kunci && balasan.p.ref ? { r: balasan.p.ref, d: balasan.p.dari, c: cuplikanBalas(balasan.p.teks) } : null
    if (b) setBalasan(null)
    const denganKutipan = (isi: string) => (b ? denganBalasan(isi, b) : isi)
    if (modeSenyap(pesanRef.current[kunci] ?? [])) {
      // peserta baru / perangkat lama: jangan kirim sama sekali daripada terbaca biasa
      if (!(await wajibBiometrik('mengirim pesan senyap')) || !(await semuaDukungSenyap(kunci))) { if (b) setBalasan(balasan); return false }
      await kirimKe(kunci, jadikanSenyap(denganKutipan(teks))); return
    }
    await kirimKe(kunci, denganKutipan(teks), false, undefined, cariTautan(teks) ? async () => denganKutipan(await siapkanIsi(teks)) : undefined)
  }
  /** iPhone: layar percakapan dipotret → lawan bicara / anggota grup diberi tahu lewat pesan terenkripsi. */
  useTangkapanLayar(() => {
    const l = layarRef.current
    if (l.j === 'orang') kirimKe(l.anggota.id, ISI_TANGKAPAN).catch(() => {})
    else if (l.j === 'grup') kirimKe(kunciGrup(l.grup.id), ISI_TANGKAPAN).catch(() => {})
  })
  /** Bila ada pesan yang sedang dibalas di percakapan ini, sisipkan kutipannya lalu tutup bilah balasan. */
  const denganBalas = (kunci: string, isi: string) => {
    if (!balasan || balasan.kunci !== kunci || !balasan.p.ref) return isi
    const hasil = denganBalasan(isi, { r: balasan.p.ref, d: balasan.p.dari, c: cuplikanBalas(balasan.p.teks) })
    setBalasan(null)
    return hasil
  }
  const kirimUlang = async (kunci: string, p: Pesan, diam = false) => {
    if (sedangUlang.current.has(p.id)) return // jangan kirim ganda bila percobaan sebelumnya masih berjalan
    sedangUlang.current.add(p.id)
    try {
      await kirimKe(kunci, p.teks, diam, p.waktu, undefined, p.id) // gelembung yang sama berubah jadi "mengirim…"
    } finally {
      sedangUlang.current.delete(p.id)
    }
  }
  /** Pesan sendiri boleh diubah paling lama 24 jam setelah dikirim. Pesan tidak dapat dihapus untuk semua oleh pengirimnya. */
  const bolehUbah = (p: Pesan) => p.saya && !!p.ref && !p.dihapus && !p.senyap && Date.now() - p.waktu < BATAS_UBAH_MS
  /** Menu hapus: untuk diri sendiri selalu ada; untuk semua hanya bila berwenang. */
  const menuHapus = (kunci: string, p: Pesan, untukSemua?: { keterangan: string; jalankan: () => void }) =>
    Alert.alert('Hapus pesan?', undefined, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus untuk saya', onPress: () => hapusLokal(kunci, p.id) },
      ...(untukSemua ? [{ text: 'Hapus untuk semua', style: 'destructive' as const, onPress: untukSemua.jalankan }] : []),
    ])
  const namaAnggota = useMemo(() => new Map(anggota.map(a => [a.id, a.nama])), [anggota])
  // Nama anggota grup yang belum/tidak aktif (mis. sudah dikeluarkan) diambil dari detail grup saat grup dibuka.
  const [namaGrup, setNamaGrup] = useState<Record<string, string>>({})
  const grupTerbuka = layar.j === 'grup' ? layar.grup.id : null
  // Anggota grup yang sedang dibuka (untuk saran @sebutan) dan alias jabatan yang dipesan (@ephorus, @sekjen, …)
  const [anggotaGrupTerbuka, setAnggotaGrupTerbuka] = useState<{ grupId: string; anggota: DetailGrup['anggota'] } | null>(null)
  const [aliasSebutan, setAliasSebutan] = useState<AliasSebutan[]>([])
  useEffect(() => {
    if (!grupTerbuka) return
    detailGrup(sesi.token, grupTerbuka)
      .then(d => {
        setNamaGrup(x => ({ ...x, ...Object.fromEntries(d.anggota.map(a => [a.id, a.nama])) }))
        setAnggotaGrupTerbuka({ grupId: grupTerbuka, anggota: d.anggota })
      })
      .catch(() => {})
    daftarAliasSebutan(sesi.token).then(setAliasSebutan).catch(() => {})
  }, [grupTerbuka, sesi.token])
  const sebutanGrup = useMemo(() => {
    if (!grupTerbuka || anggotaGrupTerbuka?.grupId !== grupTerbuka) return undefined
    const aliasDari = (id: string) => aliasSebutan.filter(a => a.anggotaId === id).map(a => ({ alias: a.alias, label: a.label }))
    const lain = anggotaGrupTerbuka.anggota
      .filter(a => a.id !== sesi.id && a.username)
      .map(a => ({ id: a.id, nama: a.nama, username: a.username!, alias: aliasDari(a.id) }))
    const sayaDiGrup = anggotaGrupTerbuka.anggota.find(a => a.id === sesi.id)
    const saya = [...(sayaDiGrup?.username ? [sayaDiGrup.username] : []), ...aliasDari(sesi.id).map(a => a.alias)]
    return { lain, saya }
  }, [grupTerbuka, anggotaGrupTerbuka, aliasSebutan, sesi.id])

  // Riwayat dimuat dari brankas terenkripsi dan disimpan kembali setiap ada perubahan.
  // Pesan yang masih "mengirim…" saat aplikasi ditutup dianggap tertunda jaringan, lalu dikirim ulang otomatis.
  useEffect(() => {
    muatRiwayat().then(r => {
      const pulih = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.map(p => (p.status === 'mengirim' ? { ...p, status: 'gagal' as const, gagalJaringan: true } : p))]))
      setPesan(x => ({ ...pulih, ...x }))
      setDimuat(true)
    })
  }, [])
  useEffect(() => {
    if (!dimuat) return
    const t = setTimeout(() => { simpanRiwayat(pesan).catch(() => {}) }, 400)
    return () => clearTimeout(t)
  }, [pesan, dimuat])

  // Daftar anggota & grup dari server; salinannya disimpan di HP agar obrolan tetap tampil saat dibuka tanpa internet.
  const anggotaSegar = useRef(false)
  const grupSegar = useRef(false)
  const muatGrup = useCallback(() => daftarGrupLengkap(sesi.token).then(g => { grupSegar.current = true; setGrup(g) }).catch(() => {}), [sesi.token])
  const muatAnggota = useCallback(() => daftarAnggota(sesi.token).then(a => { anggotaSegar.current = true; setAnggota(a) }).catch(() => {}), [sesi.token])
  const [daftarSiap, setDaftarSiap] = useState(false)
  useEffect(() => {
    // Salinan hanya dipakai untuk bagian yang belum sempat dimuat dari server
    muatDaftarTersimpan().then(d => {
      if (!anggotaSegar.current && d.anggota.length) setAnggota(d.anggota)
      if (!grupSegar.current && d.grup.length) setGrup(d.grup)
      setDaftarSiap(true)
    })
  }, [])
  useEffect(() => {
    if (!daftarSiap) return
    const t = setTimeout(() => simpanDaftarTersimpan({ anggota, grup }), 1000)
    return () => clearTimeout(t)
  }, [anggota, grup, daftarSiap])
  // Belum tersambung lebih dari 3 detik → keterangan di beranda (tidak berkedip sesaat saat aplikasi baru dibuka)
  const [luringLama, setLuringLama] = useState(false)
  useEffect(() => {
    if (tersambung) { setLuringLama(false); return }
    const t = setTimeout(() => setLuringLama(true), 3000)
    return () => clearTimeout(t)
  }, [tersambung])

  useEffect(() => {
    const o = new Obrolan(sesi)
    obrolan.current = o
    o.onSesiBerakhir = onKeluar
    o.onKoneksi = setTersambung
    o.onPeran = setPeran
    o.onPesan = p => {
      tambah(p.dari, p)
      const l = layarRef.current
      if (!(l.j === 'orang' && l.anggota.id === p.dari)) setBelumBaca(b => ({ ...b, [p.dari]: (b[p.dari] ?? 0) + 1 }))
    }
    o.onPesanGrup = (grupId, p) => {
      const k = kunciGrup(grupId)
      tambah(k, p)
      const l = layarRef.current
      if (!(l.j === 'grup' && l.grup.id === grupId)) setBelumBaca(b => ({ ...b, [k]: (b[k] ?? 0) + 1 }))
    }
    o.onHapus = (k, pengirimId, ref) => {
      setPesan(x => ({ ...x, [k]: (x[k] ?? []).map(p => (p.dari === pengirimId && p.ref === ref ? { ...p, teks: '', dihapus: true } : p)) }))
    }
    o.onGrupBerubah = () => {
      muatGrup()
      // grup yang sedang dibuka dihapus atau saya dikeluarkan → kembali ke daftar
      const l = layarRef.current
      if (l.j === 'grup' || l.j === 'infoGrup') {
        daftarGrupLengkap(sesi.token).then(g => { if (!g.some(x => x.id === l.grup.id)) setLayar({ j: 'daftar' }) }).catch(() => {})
      }
    }
    o.onReaksi = (kunci, pengirimId, ref, oleh, emoji) => {
      setPesan(x => ({ ...x, [kunci]: (x[kunci] ?? []).map(p => {
        if (p.dari !== pengirimId || p.ref !== ref) return p
        const { [oleh]: _lama, ...sisa } = p.reaksi ?? {}
        return { ...p, reaksi: emoji ? { ...sisa, [oleh]: emoji } : sisa }
      }) }))
      if (oleh === sesi.id) return
      setReaksiTerakhir(x => {
        const lama = x[kunci]
        // reaksi dicabut → pratinjau kembali ke pesan terakhir
        if (!emoji) return lama && lama.oleh === oleh && lama.ref === ref ? (({ [kunci]: _, ...sisa }) => sisa)(x) : x
        return { ...x, [kunci]: { oleh, emoji, ref, pengirimId, waktu: Date.now() } }
      })
    }
    o.onUbah = (kunci, pengirimId, ref, isiBaru) =>
      kunciKanal.current.has(kunci) ? undefined // pembicaraan di kanal tidak boleh diubah, juga dari klien lain
      : kosongIsi(isiBaru) ? undefined // perubahan yang mengosongkan pesan diabaikan (sama dengan menghapus)
      : setPesan(x => ({ ...x, [kunci]: (x[kunci] ?? []).map(p => (p.dari === pengirimId && p.ref === ref && !p.dihapus && !p.senyap
        // batas 24 jam (+1 jam kelonggaran jam HP) juga ditegakkan di sisi penerima
        && Date.now() - p.waktu < BATAS_UBAH_MS + 3600_000 ? { ...p, teks: isiBaru, diubah: true } : p)) }))
    o.onButuhIzin = untuk => {
      muatIzin(untuk)
      Alert.alert('Pesan belum terkirim', 'Anda perlu izin dulu dari penerima. Buka percakapannya lalu ketuk "Minta izin kirim pesan".')
    }
    o.onIzinBerubah = () => { muatKontak(); const l = layarRef.current; if (l.j === 'orang') muatIzin(l.anggota.id) }
    o.onTanda = (kunci, ref, oleh, t, waktu) =>
      setPesan(x => ({ ...x, [kunci]: (x[kunci] ?? []).map(p => p.saya && p.ref === ref
        ? { ...p, terima: { ...p.terima, [oleh]: p.terima?.[oleh] ?? waktu }, ...(t === 'baca' ? { baca: { ...p.baca, [oleh]: waktu } } : {}) }
        : p) }))
    o.onStatus = (idKlien, status) =>
      setPesan(x => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v.map(p => (p.id === idKlien || (p.saya && p.ref === idKlien) ? { ...p, status } : p))])))
    o.sambung()
    muatAnggota()
    muatGrup()
    const t = setInterval(muatAnggota, 15000)
    // Latar belakang lebih dari 5 detik: sambungan ditutup → tampil offline bagi orang lain dan pesan baru datang sebagai notifikasi.
    let jedaLatar: ReturnType<typeof setTimeout> | undefined
    const l = AppState.addEventListener('change', st => {
      if (jedaLatar) clearTimeout(jedaLatar)
      if (st === 'active') o.bangun()
      else if (st === 'background') jedaLatar = setTimeout(() => o.istirahat(), 5000)
    })
    return () => { clearInterval(t); if (jedaLatar) clearTimeout(jedaLatar); l.remove(); o.putus() }
  }, [sesi, muatGrup, muatAnggota, muatIzin, muatKontak])

  // Admin: jumlah permohonan yang menunggu persetujuan
  useEffect(() => {
    if (!adalahAdmin) return
    const muat = () => adminRingkasan(sesi.token).then(r => setMenunggu(r.MENUNGGU ?? 0)).catch(() => {})
    muat()
    const t = setInterval(muat, 15000)
    return () => clearInterval(t)
  }, [adalahAdmin, sesi.token])

  // Ketuk notifikasi "menunggu persetujuan" → langsung buka layar admin (saat aplikasi dibuka atau kembali aktif)
  // Ketuk notifikasi pengumuman → buka pengumumannya.
  useEffect(() => {
    const cek = () => {
      const t = Signal.tujuanNotifikasi()
      if (t === 'persetujuan' && adalahAdmin) setLayar({ j: 'admin' })
      else if (t?.startsWith('pengumuman:')) { setTab('pengumuman'); setLayar({ j: 'pengumuman', id: t.slice(11), balik: { j: 'daftar' } }) }
    }
    cek()
    const l = AppState.addEventListener('change', st => { if (st === 'active') cek() })
    return () => l.remove()
  }, [adalahAdmin])

  // Isi yang dibagikan dari aplikasi lain (menu Bagikan Android) → pilih tujuan percakapan.
  useEffect(() => {
    const cek = async () => {
      try {
        const b = await Signal.bagikanMasuk()
        if (!b) return
        const { lolos, ditolak } = saring(b.berkas.map(x => (x.uri ? x : { ...x, ukuran: 0 })), 0)
        const valid = lolos.filter(x => x.uri)
        if (ditolak.length) Alert.alert('Sebagian berkas tidak dapat dikirim', ditolak.join('\n'))
        if (!b.teks && !valid.length) return
        setLayar({ j: 'bagikan', teks: b.teks, berkas: valid })
      } catch { /* abaikan; bukan intent bagikan */ }
    }
    cek()
    const l = AppState.addEventListener('change', st => { if (st === 'active') cek() })
    return () => l.remove()
  }, [])

  const sesiSaya = { ...sesi, peran }

  // Pesan tertunda (gangguan jaringan) dikirim ulang otomatis: begitu koneksi pulih, saat aplikasi aktif
  // kembali, dan berkala dengan jeda yang makin panjang (4 dtk → maks. 30 dtk) selama masih ada yang tertunda.
  tersambungRef.current = tersambung
  pesanRef.current = pesan
  const adaTertunda = useMemo(() => Object.values(pesan).some(d => d.some(p => p.saya && p.status === 'gagal' && p.gagalJaringan)), [pesan])
  const kirimTertunda = () => {
    if (!tersambungRef.current) return
    const urut = Object.entries(pesanRef.current)
      .flatMap(([kunci, daftar]) => daftar.filter(p => p.saya && p.status === 'gagal' && p.gagalJaringan).map(p => [kunci, p] as const))
      .sort((a, b) => a[1].waktu - b[1].waktu) // yang paling lama lebih dulu agar urutan tetap
    ;(async () => { for (const [kunci, p] of urut) await kirimUlang(kunci, p, true) })()
  }
  useEffect(() => { if (tersambung && dimuat) kirimTertunda() // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tersambung, dimuat])
  useEffect(() => {
    if (!dimuat || !adaTertunda) return
    let jeda = 4000
    let t: ReturnType<typeof setTimeout>
    const putar = () => { kirimTertunda(); jeda = Math.min(jeda * 1.6, 30_000); t = setTimeout(putar, jeda) }
    t = setTimeout(putar, jeda)
    const l = AppState.addEventListener('change', st => { if (st === 'active') kirimTertunda() })
    return () => { clearTimeout(t); l.remove() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dimuat, adaTertunda])

  // Tarik ke bawah untuk menyegarkan: layar yang sedang terbuka memuat ulang data yang ditampilkannya,
  // sekaligus mengirim ulang pesan yang tertunda bila koneksi sudah ada.
  const segarkanLayar = () => {
    const l = layarRef.current
    kirimTertunda()
    const tugas: unknown[] = [muatAnggota()]
    switch (l.j) {
      case 'daftar': tugas.push(muatGrup(), muatStatus(), muatKontak(), muatFotoSaya()); break
      case 'orang': tugas.push(muatStatus(), muatKontak(), muatIzin(l.anggota.id)); break
      case 'grup': case 'galeri':
        tugas.push(muatGrup(), muatStatus(), detailGrup(sesi.token, l.grup.id)
          .then(d => setNamaGrup(x => ({ ...x, ...Object.fromEntries(d.anggota.map(a => [a.id, a.nama])) })))
          .catch(() => {}))
        break
      case 'pengaturan': tugas.push(muatFotoSaya()); break
      default: tugas.push(muatGrup())
    }
    return Promise.all(tugas)
  }
  const tarik = useTarikSegarkan(segarkanLayar)

  // Izin kirim pesan dengan lawan bicara di percakapan yang terbuka.
  const idOrang = layar.j === 'orang' ? layar.anggota.id : null
  // keluar dari percakapan (atau pindah ke percakapan lain) → biometrik pesan senyap diminta lagi
  const kunciChatTerbuka = layar.j === 'orang' ? layar.anggota.id : layar.j === 'grup' ? kunciGrup(layar.grup.id) : null
  useEffect(() => { if (senyapTerverifikasi.current !== kunciChatTerbuka) senyapTerverifikasi.current = null }, [kunciChatTerbuka])
  useEffect(() => { if (idOrang) muatIzin(idOrang) }, [idOrang, muatIzin])

  /** Reaksi emoji pada satu pesan (ketuk emoji yang sama lagi = cabut). Dikirim sebagai pesan terenkripsi biasa, tidak tampil sebagai pesan. */
  const reaksiPesan = async (kunci: string, p: Pesan, emoji: string) => {
    if (!p.ref) return
    const baru = p.reaksi?.[sesi.id] === emoji ? '' : emoji
    setPesan(x => ({ ...x, [kunci]: (x[kunci] ?? []).map(m => {
      if (m.id !== p.id) return m
      const { [sesi.id]: _lama, ...sisa } = m.reaksi ?? {}
      return { ...m, reaksi: baru ? { ...sisa, [sesi.id]: baru } : sisa }
    }) }))
    const isi = bungkusReaksi(p.dari, p.ref, baru)
    try {
      const o = obrolan.current!
      if (kunci.startsWith('g:')) {
        const d: DetailGrup = await detailGrup(sesi.token, kunci.slice(2))
        await o.kirimGrup({ id: d.id, idDistribusi: d.idDistribusi, anggotaIds: d.anggota.map(a => a.id) }, isi)
      } else await o.kirim(kunci, isi)
    } catch (e) {
      Alert.alert('Reaksi belum terkirim', (e as Error)?.message || 'Periksa koneksi lalu coba lagi.')
    }
  }

  /** Simpan perubahan teks pesan saya: diperbarui di sini lalu dikirim ke penerima sebagai pesan kontrol terenkripsi. */
  const simpanUbah = async (kunci: string, p: Pesan, teksBaru: string) => {
    setSunting(null)
    if (!p.ref) return
    if (!bolehUbah(p)) { Alert.alert('Pesan tidak dapat diubah', 'Pesan hanya dapat diubah dalam 24 jam setelah dikirim.'); return }
    const isiBaru = gantiTeks(p.teks, teksBaru)
    if (kosongIsi(isiBaru)) return // mengosongkan pesan sama dengan menghapus: tidak diizinkan
    if (isiBaru === p.teks) return
    setPesan(x => ({ ...x, [kunci]: (x[kunci] ?? []).map(m => (m.id === p.id ? { ...m, teks: isiBaru, diubah: true } : m)) }))
    const isi = bungkusUbah(p.dari, p.ref, isiBaru)
    try {
      const o = obrolan.current!
      if (kunci.startsWith('g:')) {
        const d: DetailGrup = await detailGrup(sesi.token, kunci.slice(2))
        await o.kirimGrup({ id: d.id, idDistribusi: d.idDistribusi, anggotaIds: d.anggota.map(a => a.id) }, isi)
      } else await o.kirim(kunci, isi)
    } catch (e) {
      Alert.alert('Perubahan belum terkirim', (e as Error)?.message || 'Periksa koneksi lalu coba lagi.')
    }
  }

  // Status online lawan bicara di percakapan yang terbuka (diperbarui tiap 15 detik).
  const idLawan = layar.j === 'orang' ? layar.anggota.id : layar.j === 'profil' && layar.jenis === 'anggota' && layar.anggota ? layar.anggota.id : null
  useEffect(() => {
    if (!idLawan || !tersambung) return
    let batal = false
    const cek = () => adaOnline(sesi.token, idLawan).then(v => { if (!batal) setOnline(x => ({ ...x, [idLawan]: v })) }).catch(() => {})
    cek()
    const t = setInterval(cek, 15000)
    return () => { batal = true; clearInterval(t) }
  }, [idLawan, tersambung, sesi.token])

  // Percakapan yang sedang terbuka: laporkan pesan masuk yang sudah terlihat sebagai "dibaca".
  const kunciTerbuka = layar.j === 'orang' ? layar.anggota.id : layar.j === 'grup' ? kunciGrup(layar.grup.id) : null
  /**
   * Jumlah pesan belum dibaca saat percakapan dibuka: percakapan langsung menuju pesan belum dibaca pertama
   * (atau ke paling bawah bila semua sudah dibaca). Dicatat sebelum hitungannya dinolkan.
   */
  const belumAwal = useRef<{ kunci: string; n: number } | null>(null)
  const bacaHabis = (kunci: string) => {
    belumAwal.current = { kunci, n: belumBaca[kunci] ?? 0 }
    setBelumBaca(b => ({ ...b, [kunci]: 0 }))
  }
  // dibuka lewat jalur lain (notifikasi, kontak, kanal): catat & nolkan di sini
  useEffect(() => {
    if (!kunciTerbuka) return
    const n = belumBaca[kunciTerbuka] ?? 0
    if (belumAwal.current?.kunci !== kunciTerbuka) belumAwal.current = { kunci: kunciTerbuka, n }
    if (n) setBelumBaca(b => ({ ...b, [kunciTerbuka]: 0 }))
  }, [kunciTerbuka]) // eslint-disable-line react-hooks/exhaustive-deps
  const belumAwalTerbuka = belumAwal.current && belumAwal.current.kunci === kunciTerbuka ? belumAwal.current.n : 0
  useEffect(() => {
    if (!kunciTerbuka || !tersambung) return
    const baru = (pesan[kunciTerbuka] ?? []).filter(p => !p.saya && p.ref && !p.dilapor && !p.dihapus && !(p.senyap && p.dibukaPada == null))
    if (!baru.length) return
    const perPengirim: Record<string, string[]> = {}
    for (const p of baru) (perPengirim[p.dari] ??= []).push(p.ref!)
    for (const [dari, refs] of Object.entries(perPengirim)) obrolan.current?.laporBaca(dari, refs)
    const ids = new Set(baru.map(p => p.id))
    setPesan(x => ({ ...x, [kunciTerbuka]: (x[kunciTerbuka] ?? []).map(p => (ids.has(p.id) ? { ...p, dilapor: true } : p)) }))
  }, [kunciTerbuka, pesan, tersambung])

  // ── Mode senyap ──────────────────────────────────────────────────────────────
  /** Musnahkan isi asli pesan senyap yang sudah lewat 60 detik (atau semua yang terbuka bila `semua`). */
  const jalankanPemusnah = useCallback((semua = false) => {
    const kini = Date.now()
    const ada = Object.values(pesanRef.current).some(d => d.some(p => harusMusnah(p, kini, semua)))
    if (!ada) return
    // dokumen senyap: berkas hasil dekripsi dan gambar halamannya ikut dihapus dari HP
    const lampiranMusnah = Object.values(pesanRef.current).flatMap(d => d.filter(p => p.halaman && harusMusnah(p, kini, semua)).flatMap(p => buka(p.teks).lampiran ?? []))
    if (lampiranMusnah.length) hapusSalinanSenyap(lampiranMusnah).catch(() => {})
    setPesan(x => Object.fromEntries(Object.entries(x).map(([k, d]) => [k, d.some(p => harusMusnah(p, kini, semua)) ? d.map(p => (harusMusnah(p, kini, semua) ? musnahkan(p) : p)) : d])))
  }, [])
  const adaTerbuka = useMemo(() => Object.values(pesan).some(d => d.some(p => p.senyap && !p.musnah && p.dibukaPada != null)), [pesan])
  useEffect(() => {
    if (!dimuat) return
    jalankanPemusnah()
    if (!adaTerbuka) return
    const t = setInterval(() => jalankanPemusnah(), 1000)
    return () => clearInterval(t)
  }, [dimuat, adaTerbuka, jalankanPemusnah])
  // pesan senyap yang 7 hari tidak dibuka: diperiksa tiap 10 menit (dan saat aplikasi dibuka)
  useEffect(() => {
    if (!dimuat) return
    const t = setInterval(() => jalankanPemusnah(), 10 * 60_000)
    return () => clearInterval(t)
  }, [dimuat, jalankanPemusnah])
  /**
   * Anggota yang masuk grup saat mode senyap menyala tidak menerima penanda "menyalakan" (riwayat lama tidak ikut).
   * Penyala mode — atau, bila ia sudah tidak di grup, admin grup dengan id terkecil — mengirim ulang penandanya.
   * Diperiksa setiap daftar grup berubah (anggota ditambah manual maupun otomatis).
   */
  const cekPenandaSenyap = useRef(false)
  useEffect(() => {
    if (!dimuat || cekPenandaSenyap.current) return
    const calon = grup.flatMap(g => {
      if (g.kanal) return []
      const m = penandaNyala(pesanRef.current[kunciGrup(g.id)] ?? [])
      if (!m) return []
      const penyala = m.saya ? sesi.id : m.dari
      return penyala === sesi.id || g.peranSaya === 'ADMIN_GRUP' ? [{ g, m, penyala }] : []
    })
    if (!calon.length) return
    cekPenandaSenyap.current = true
    ;(async () => {
      for (const { g, m, penyala } of calon) {
        const d = await detailGrup(sesi.token, g.id).catch(() => null)
        if (!d) continue
        if (penyala !== sesi.id) {
          if (d.anggota.some(a => a.id === penyala)) continue
          const admin = d.anggota.filter(a => a.peran === 'ADMIN_GRUP').map(a => a.id).sort()[0]
          if (admin !== sesi.id) continue
        }
        if (d.anggota.some(a => a.id !== sesi.id && (a.bergabung ?? 0) > m.waktu)) await kirimKe(kunciGrup(g.id), ISI_SENYAP_NYALA, true)
      }
    })().catch(() => {}).finally(() => { cekPenandaSenyap.current = false })
  }, [dimuat, grup]) // eslint-disable-line react-hooks/exhaustive-deps
  // Aplikasi ditinggalkan → semua isi senyap yang sedang terbuka langsung dimusnahkan.
  useEffect(() => {
    const l = AppState.addEventListener('change', st => { if (st === 'background') { senyapTerverifikasi.current = null; jalankanPemusnah(true) } })
    return () => l.remove()
  }, [jalankanPemusnah])
  /**
   * Mode senyap selalu memakai biometrik: menyalakan, mengirim, dan membaca pesan senyap hanya bisa
   * bila "Kunci dengan biometrik" sudah menyala di Pengaturan.
   */
  const wajibBiometrik = async (aksi: string) => {
    if (await biometrikAktif()) return true
    Alert.alert('Kunci biometrik belum aktif',
      `Untuk ${aksi}, nyalakan dulu "Kunci dengan biometrik" di Pengaturan. Mode senyap selalu memakai sidik jari atau wajah Anda, atau PIN/pola/kata sandi layar bila HP tanpa biometrik.`,
      [{ text: 'Nanti', style: 'cancel' }, { text: 'Buka Pengaturan', onPress: () => setLayar({ j: 'pengaturan' }) }])
    return false
  }
  /** Ketuk pesan senyap: wajib lolos biometrik, lalu isi asli terlihat selama waktu bacanya. */
  /**
   * Buka pesan senyap. Biometrik cukup sekali selama percakapan itu masih terbuka (diulang setelah keluar dari
   * percakapan atau aplikasi ditinggalkan). Membuka satu pesan teks sekaligus membuka pesan senyap masuk di bawahnya.
   */
  const bukaSenyap = async (kunci: string, p: Pesan) => {
    if (senyapTerverifikasi.current !== kunci) {
      if (!(await wajibBiometrik(p.halaman ? 'membuka dokumen senyap' : 'membaca pesan senyap'))) return false
      try {
        if (!(await verifikasiBiometrik(p.halaman ? 'Buka dokumen senyap' : 'Buka pesan senyap'))) return false
      } catch { return false }
      senyapTerverifikasi.current = kunci
    }
    const kini = Date.now()
    setPesan(x => ({ ...x, [kunci]: (x[kunci] ?? []).map(m => {
      if (m.musnah || m.dibukaPada != null) return m
      if (m.id === p.id) return { ...m, dibukaPada: kini }
      // pesan teks senyap yang masuk setelahnya ikut terbuka (dokumen tetap dibuka satu per satu di penampilnya)
      if (!p.halaman && m.senyap && !m.saya && !m.halaman && m.waktu >= p.waktu) return { ...m, dibukaPada: kini }
      return m
    }) }))
    return true
  }
  /**
   * Mode senyap hanya aman bila semua peserta memakai aplikasi yang mendukungnya: aplikasi lama menampilkan
   * pesan senyap sebagai pesan biasa (isi terbaca utuh dan tidak musnah). Hasil diingat 2 menit per percakapan.
   */
  const cekSenyap = useRef<Record<string, number>>({})
  /** null bila semua peserta mendukung `fitur`; selain itu pesan penjelasan untuk pengguna. */
  const periksaDukungan = async (kunci: string, fitur: 'senyap' | 'senyap-dokumen'): Promise<string | null> => {
    const kc = `${fitur}:${kunci}`
    if ((cekSenyap.current[kc] ?? 0) > Date.now()) return null
    try {
      const r = await belumDukung(sesi.token, fitur, kunci.startsWith('g:') ? { grupId: kunci.slice(2) } : { anggotaId: kunci })
      if (!r.jumlah) { cekSenyap.current[kc] = Date.now() + 120_000; return null }
      const nama = r.belum.slice(0, 5).map(x => x.nama).join(', ') + (r.jumlah > 5 ? `, dan ${r.jumlah - 5} lainnya` : '')
      const apa = fitur === 'senyap' ? 'pesan senyap tampil sebagai pesan biasa dan tidak musnah' : 'dokumen senyap tidak dapat dibuka dengan aman'
      return `${nama} masih memakai versi ApaKabaR lama. Di versi itu ${apa}. Minta ${r.jumlah > 1 ? 'mereka' : 'dia'} memperbarui aplikasi lebih dulu.`
    } catch {
      return 'Tidak dapat memeriksa versi aplikasi peserta. Periksa koneksi lalu coba lagi.'
    }
  }
  const semuaDukungSenyap = async (kunci: string) => {
    const galat = await periksaDukungan(kunci, 'senyap')
    if (galat) Alert.alert('Mode senyap belum bisa dipakai', galat)
    return !galat
  }
  /**
   * Dokumen senyap: hanya PDF, satu dokumen per pesan. Jumlah halaman menentukan waktu baca; blob di server
   * ditandai senyap sehingga dihapus setelah semua penerima mengunduhnya (paling lama 3 hari).
   */
  const kirimDokumenSenyap = async (kunci: string, teks: string, berkas: Terpilih[], progres: (n: number, total: number) => void, penerima: number) => {
    if (berkas.some(b => b.mime !== 'application/pdf' && !/\.pdf$/i.test(b.nama))) throw new Error('Dalam mode senyap hanya dokumen PDF yang dapat dikirim.')
    if (!(await biometrikAktif())) throw new Error('Nyalakan dulu "Kunci dengan biometrik" di Pengaturan untuk mengirim dokumen senyap.')
    const galat = await periksaDukungan(kunci, 'senyap-dokumen')
    if (galat) throw new Error(galat)
    for (let i = 0; i < berkas.length; i++) {
      const b = berkas[i]
      const halaman = await Signal.pdfJumlah(b.uri).catch(() => 0)
      if (!halaman) throw new Error(`${b.nama} tidak dapat dibaca sebagai PDF.`)
      const [l] = await unggahSemua(u => obrolan.current!.unggahBerkas(u), [b], () => progres(i + 1, berkas.length))
      await tandaiBerkasSenyap(sesi.token, l.id, Math.max(1, penerima))
      await kirimKe(kunci, jadikanSenyap(bungkusLampiran(i === 0 ? teks : '', [{ ...l, h: halaman }])))
    }
  }
  const ubahSenyap = async (kunci: string, aktif: boolean) => {
    if (!aktif && !(await wajibBiometrik('menyalakan mode senyap'))) return
    if (!aktif && !(await semuaDukungSenyap(kunci))) return
    Alert.alert(aktif ? 'Matikan mode senyap?' : 'Nyalakan mode senyap?',
      aktif ? 'Pesan berikutnya kembali seperti biasa dan tersimpan di riwayat.'
        : 'Semua peserta akan diberi tahu. Pesan berikutnya tampil acak, harus diketuk untuk dibaca, dan isi aslinya musnah dari setiap HP setelah waktu bacanya habis (minimal 60 detik, lebih lama untuk pesan panjang).',
      [{ text: 'Batal', style: 'cancel' }, { text: aktif ? 'Matikan' : 'Nyalakan', onPress: () => { kirimKe(kunci, aktif ? ISI_SENYAP_PADAM : ISI_SENYAP_NYALA) } }])
  }
  const tandaAir = `${sesi.nama} · ${jam(Date.now())}`

  /**
   * Percakapan kanal yang petugasnya tampil atas nama kanal bagi saya: semua kecuali kepala biro.
   * Pemohon melihat semua petugas sebagai kanal; petugas biasa tetap melihat nama pemohon.
   */
  /** Percakapan kanal resmi: pesannya tidak dapat diteruskan maupun diubah. */
  const adalahKanal = (kunci: string) => kunci.startsWith('g:') && !!grup.find(x => kunciGrup(x.id) === kunci)?.kanal
  kunciKanal.current = new Set(grup.filter(x => x.kanal).map(x => kunciGrup(x.id)))
  const kanalSamaran = (kunci: string) => {
    if (!kunci.startsWith('g:')) return null
    const kn = grup.find(x => kunciGrup(x.id) === kunci)?.kanal
    return kn && !kn.sayaPimpinan ? kn : null
  }
  const disamarkan = (kn: InfoKanalGrup | null | undefined, id: string) =>
    !!kn && !kn.sayaPimpinan && id !== sesi.id && (kn.sayaPemohon || id !== kn.pemohon.id)
  /** Pengirim asli sebuah pesan (id + nama) untuk dibawa saat diteruskan. */
  const asalPesan = (p: Pesan, kunci?: string) => {
    const kn = kunci && !p.saya ? kanalSamaran(kunci) : null
    if (kn && disamarkan(kn, p.dari)) return { d: `kanal:${kn.id}`, n: kn.nama }
    return { d: p.saya ? sesi.id : p.dari, n: p.saya ? sesi.nama : namaAnggota.get(p.dari) ?? namaGrup[p.dari] ?? 'Anggota' }
  }
  const gantiFavorit = (kunci: string, p: Pesan) =>
    setPesan(x => ({ ...x, [kunci]: (x[kunci] ?? []).map(m => (m.id === p.id ? { ...m, favorit: !m.favorit } : m)) }))
  /** Aksi geser pesan (kanan: balas; kiri: teruskan, favorit, hapus) untuk percakapan `kunci`. */
  const geserPesan = (kunci: string, untukSemua: (p: Pesan) => (() => void) | undefined) => ({
    balas: (p: Pesan) => setBalasan({ kunci, p }),
    ubah: adalahKanal(kunci) ? undefined : (p: Pesan) => { if (!bolehUbah(p)) return; setBalasan(null); setSunting({ kunci, p }) },
    teruskan: adalahKanal(kunci) ? undefined : (p: Pesan) => setLayar({ j: 'teruskan', isi: p.teks, kunciAsal: kunci, asal: asalPesan(p, kunci), balik: layarRef.current }),
    favorit: (p: Pesan) => gantiFavorit(kunci, p),
    hapus: (p: Pesan) => {
      const semua = untukSemua(p)
      const item: ItemMenu[] = [{ label: 'Hapus untuk saya', aksi: () => hapusLokal(kunci, p.id) }]
      if (semua) item.push({ label: 'Hapus untuk semua', bahaya: true, aksi: semua })
      setMenuReaksi(null)
      setMenuPesan(item)
    },
  })
  const favorit = useMemo(
    () => Object.entries(pesan).flatMap(([kunci, ps]) => ps.filter(p => p.favorit && !p.dihapus).map(p => ({ kunci, p }))).sort((a, b) => b.p.waktu - a.p.waktu),
    [pesan],
  )

  /** Menu tekan-lama: Info pesan (pesan sendiri), hapus untuk saya, hapus untuk semua bila berwenang. */
  const bukaMenu = (kunci: string, p: Pesan, info: Layar, untukSemua?: () => void) => {
    const item: ItemMenu[] = []
    const belum = p.status === 'gagal' || p.status === 'mengirim' // belum sampai server: tanpa balas/ubah/info/reaksi
    if (!p.dihapus && !belum && !p.senyap) {
      if (p.ref) item.push({ label: 'Balas', aksi: () => setBalasan({ kunci, p }) })
      const kanal = adalahKanal(kunci) // pembicaraan di kanal: tanpa ubah & teruskan
      if (bolehUbah(p) && !kanal) item.push({ label: 'Ubah pesan', aksi: () => { setBalasan(null); setSunting({ kunci, p }) } })
      if (!kanal) item.push({ label: 'Teruskan', aksi: () => setLayar({ j: 'teruskan', isi: p.teks, kunciAsal: kunci, asal: asalPesan(p, kunci), balik: layarRef.current }) })
      item.push({ label: p.favorit ? 'Hapus dari favorit' : 'Favoritkan', aksi: () => gantiFavorit(kunci, p) })
    }
    if (p.saya && !belum && !kanalSamaran(kunci)) item.push({ label: 'Info pesan', aksi: () => setLayar(info) })
    item.push({ label: 'Hapus untuk saya', aksi: () => hapusLokal(kunci, p.id) })
    if (untukSemua) item.push({ label: 'Hapus untuk semua', bahaya: true, aksi: untukSemua })
    setMenuReaksi(!p.dihapus && !belum && !p.senyap && p.ref ? { saatIni: p.reaksi?.[sesi.id], pilih: e => reaksiPesan(kunci, p, e) } : null)
    setMenuPesan(item)
  }

  // ── Widget layar utama ───────────────────────────────────────────────────────
  // Ringkasan obrolan, kabar, dan boaboa ditulis ke widget (dirapatkan ±1 detik); privasi diatur di src/widget.ts.
  const versiDilihat = useVersiDilihat()
  const kunciBiometrik = useBiometrikAktif() // menyala → widget hanya menampilkan jumlah
  useEffect(() => {
    jadwalkanWidget({ token: sesi.token, tema, pesan, belumBaca, grup, anggota, status: statusList })
  }, [sesi.token, tema, pesan, belumBaca, grup, anggota, statusList, versiDilihat, kunciBiometrik])
  // Boaboa yang dibuka: tanda "Baru" di widget hilang.
  const idPengumumanTerbuka = layar.j === 'pengumuman' ? layar.id : null
  useEffect(() => { if (idPengumumanTerbuka) tandaiBoaboaDibuka(idPengumumanTerbuka) }, [idPengumumanTerbuka])

  // Tautan dari widget: apakabar://obrolan/<kunci>, status/<id>, boaboa/<id>, kabar, boaboa, baru.
  // Bila obrolan/status tujuan belum dimuat (aplikasi baru dibuka), tautan ditahan sampai datanya ada (maks. 20 detik).
  const [tautan, setTautan] = useState<string | null>(null)
  useEffect(() => {
    if (!tautanAwalDitangani) {
      tautanAwalDitangani = true
      Linking.getInitialURL().then(u => { if (u) setTautan(u) }).catch(() => {})
    }
    const l = Linking.addEventListener('url', e => setTautan(e.url))
    return () => l.remove()
  }, [])
  useEffect(() => {
    if (!tautan) return
    const t = setTimeout(() => setTautan(null), 20_000)
    return () => clearTimeout(t)
  }, [tautan])
  useEffect(() => {
    if (!tautan) return
    const m = /^apakabar:\/\/([^/?#]*)\/?([^?#]*)/.exec(tautan)
    const jenis = m?.[1] ?? ''
    let id = ''
    try { id = decodeURIComponent(m?.[2] ?? '') } catch { id = '' }
    const selesai = () => setTautan(null)
    setMenuPesan(null)
    if (jenis === 'obrolan' && id) {
      const g = id.startsWith('g:') ? grup.find(x => kunciGrup(x.id) === id) : undefined
      const a = id.startsWith('g:') ? undefined : anggota.find(x => x.id === id)
      if (!g && !a) return // tunggu daftar grup/anggota dimuat
      bacaHabis(id)
      setTab('obrolan')
      setLayar(g ? { j: 'grup', grup: g } : { j: 'orang', anggota: a! })
      return selesai()
    }
    if (jenis === 'status' && id) {
      if (!statusList.some(x => x.id === id)) return // tunggu daftar kabar dimuat
      setTab('obrolan')
      setLayar({ j: 'status', id, balik: { j: 'daftar' }, urut: urutanStatus(statusList).map(x => x.id) })
      return selesai()
    }
    if (jenis === 'boaboa') {
      setTab('pengumuman')
      setLayar(id ? { j: 'pengumuman', id, balik: { j: 'daftar' } } : { j: 'daftar' })
      return selesai()
    }
    if (jenis === 'baru') { setLayar({ j: 'kontak' }); return selesai() }
    if (jenis === 'kabar') { setTab('obrolan'); setLayar({ j: 'daftar' }); return selesai() }
    selesai()
  }, [tautan, grup, anggota, statusList]) // eslint-disable-line react-hooks/exhaustive-deps

  if (layar.j === 'orang') {
    const lawan = layar.anggota
    return (
      <View style={{ flex: 1 }}>
      <PengamanLayar judul="Percakapan gagal dibuka" kembali={() => setLayar({ j: 'daftar' })}>
      <Percakapan
        jumlahPenerima={1}
        tarik={tarik}
        fotoPengirim={() => <Avatar jenis="anggota" id={lawan.id} v={anggota.find(a => a.id === lawan.id)?.fotoV} nama={lawan.nama} ukuran={28} />}
        avatar={<Avatar jenis="anggota" id={lawan.id} v={anggota.find(a => a.id === lawan.id)?.fotoV} nama={lawan.nama} ukuran={36} />}
        bukaInfo={() => setLayar({ j: 'profil', jenis: 'anggota', anggota: lawan, balik: layar })}
        judul={lawan.nama}
        saya={sesi.id}
        senyap={{ aktif: modeSenyap(pesan[lawan.id] ?? []), ubah: () => ubahSenyap(lawan.id, modeSenyap(pesan[lawan.id] ?? [])) }}
        bukaSenyap={p => bukaSenyap(lawan.id, p)}
        tandaAir={tandaAir}
        belumAwal={belumAwalTerbuka}
        bilahAtas={<BarisStatus saya={{ id: sesi.id, nama: sesi.nama, v: fotoSaya }} tambah={tambahStatus} daftar={statusList} anggota={anggota} buka={id => setLayar({ j: 'status', id, balik: layar, urut: urutanStatus(statusList).map(x => x.id) })} />}
        bilahIzin={izin[lawan.id] && izin[lawan.id] !== 'IZIN' ? (
          <BilahIzin
            nama={lawan.nama} status={izin[lawan.id]} sibuk={sibukIzin}
            minta={() => aksiIzin(lawan.id, () => mintaIzin(sesi.token, lawan.id))}
            terima={() => aksiIzin(lawan.id, () => terimaIzin(sesi.token, lawan.id))}
            tolak={() => aksiIzin(lawan.id, async () => { await tolakIzin(sesi.token, lawan.id); setLayar({ j: 'daftar' }) })}
            blokir={() => Alert.alert(`Blokir ${lawan.nama}?`, 'Anda tidak akan menerima pesan darinya, dan statusnya tidak akan terlihat satu sama lain.', [
              { text: 'Batal', style: 'cancel' },
              { text: 'Blokir', style: 'destructive', onPress: () => aksiIzin(lawan.id, () => blokirAnggota(sesi.token, lawan.id)) },
            ])}
            bukaBlokir={() => aksiIzin(lawan.id, () => bukaBlokirAnggota(sesi.token, lawan.id))}
          />
        ) : undefined}
        daftar={pesan[lawan.id] ?? []}
        kembali={() => setLayar({ j: 'daftar' })}
        ambil={l => obrolan.current!.ambilBerkas(l)}
        kirimLampiran={async (teks, berkas, progres) => {
          if (modeSenyap(pesanRef.current[lawan.id] ?? [])) return kirimDokumenSenyap(lawan.id, teks, berkas, progres, 1)
          const isi = bungkusLampiran(teks, await unggahSemua(u => obrolan.current!.unggahBerkas(u), berkas, progres))
          await kirimKe(lawan.id, denganBalas(lawan.id, isi))
        }}
        tekanLama={p => bukaMenu(lawan.id, p, { j: 'infoPesan', kunci: lawan.id, id: p.id, lawan, balik: layar })}
        kirim={teks => kirimTeks(lawan.id, teks)}
        kirimUlang={p => kirimUlang(lawan.id, p)}
        geser={geserPesan(lawan.id, () => undefined)}
        subjudul={tersambung && online[lawan.id] ? 'online' : undefined}
        balasan={balasan?.kunci === lawan.id ? balasan.p : null}
        sunting={sunting?.kunci === lawan.id ? sunting.p : null}
        batalSunting={() => setSunting(null)}
        simpanSunting={(p, t) => simpanUbah(lawan.id, p, t)}
        batalBalas={() => setBalasan(null)}
        namaBalas={id => (id === sesi.id ? 'Anda' : lawan.nama)}
      />
      </PengamanLayar>
      {menuPesan ? <MenuPesan item={menuPesan} reaksi={menuReaksi ?? undefined} tutup={() => { setMenuPesan(null); setMenuReaksi(null) }} /> : null}
      </View>
    )
  }

  if (layar.j === 'grup') {
    const g = layar.grup
    const k = kunciGrup(g.id)
    const kn = g.kanal
    const keluarGrup = () => setLayar(layar.balik ?? { j: 'daftar' })
    return (
      <View style={{ flex: 1 }}>
      <PengamanLayar judul="Percakapan gagal dibuka" kembali={keluarGrup}>
      <Percakapan
        jumlahPenerima={Math.max(1, g.jumlah - 1)}
        tarik={tarik}
        fotoPengirim={id => (kn && disamarkan(kn, id) ? <LambangKanal nama={kn.nama} id={kn.id} v={kn.fotoV} ukuran={28} /> : <Avatar jenis="anggota" id={id} v={anggota.find(a => a.id === id)?.fotoV} nama={namaAnggota.get(id) ?? namaGrup[id] ?? 'Anggota'} ukuran={28} />)}
        avatar={kn ? (kn.sayaPemohon ? <LambangKanal nama={kn.nama} id={kn.id} v={kn.fotoV} ukuran={36} /> : <Avatar jenis="anggota" id={kn.pemohon.id} v={kn.pemohon.fotoV} nama={kn.pemohon.nama} ukuran={36} />) : <Avatar jenis="grup" id={g.id} v={grup.find(x => x.id === g.id)?.fotoV} nama={g.nama} ukuran={36} />}
        judul={g.nama}
        kanal={kn ? { nama: kn.nama, sayaPemohon: kn.sayaPemohon } : undefined}
        saya={sesi.id}
        sebutan={kn ? undefined : sebutanGrup?.lain}
        sebutanSaya={kn ? undefined : sebutanGrup?.saya}
        aliasDikenal={kn ? undefined : aliasSebutan.map(a => a.alias)}
        senyap={{ aktif: modeSenyap(pesan[k] ?? []), ubah: !kn && (g.peranSaya === 'ADMIN_GRUP' || adalahAdmin) ? () => ubahSenyap(k, modeSenyap(pesan[k] ?? [])) : undefined }}
        bukaSenyap={p => bukaSenyap(k, p)}
        tandaAir={tandaAir}
        belumAwal={belumAwalTerbuka}
        bilahAtas={kn ? undefined : <BarisStatus saya={{ id: sesi.id, nama: sesi.nama, v: fotoSaya }} tambah={tambahStatus} daftar={statusList} anggota={anggota} buka={id => setLayar({ j: 'status', id, balik: layar, urut: urutanStatus(statusList).map(x => x.id) })} />}
        subjudul={kn ? (kn.sayaPemohon ? 'Kanal Kantor Pusat · pribadi & terenkripsi' : `Kanal ${kn.nama} · ${Math.max(0, g.jumlah - 1)} petugas`) : `${g.jumlah} anggota`}
        grup
        daftar={pesan[k] ?? []}
        kembali={keluarGrup}
        bukaInfo={() => setLayar(kn ? { j: 'kanal', id: kn.id, nama: kn.nama } : { j: 'infoGrup', grup: g })}
        ambil={l => obrolan.current!.ambilBerkas(l)}
        kirimLampiran={async (teks, berkas, progres) => {
          if (modeSenyap(pesanRef.current[k] ?? [])) return kirimDokumenSenyap(k, teks, berkas, progres, (grup.find(x => x.id === g.id)?.jumlah ?? g.jumlah) - 1)
          const isi = bungkusLampiran(teks, await unggahSemua(u => obrolan.current!.unggahBerkas(u), berkas, progres))
          await kirimKe(k, denganBalas(k, isi))
        }}
        namaPengirim={id => (kn && disamarkan(kn, id) ? kn.nama : namaAnggota.get(id) ?? namaGrup[id] ?? 'Anggota')}
        tekanLama={p => {
          // Server memeriksa ulang wewenangnya; di sini hanya menentukan apakah pilihan ditampilkan.
          // pengirim tidak dapat menghapus pesannya untuk semua; admin tetap dapat menghapus pesan orang lain (moderasi)
          const berwenang = !p.saya && (adalahAdmin || g.peranSaya === 'ADMIN_GRUP') && !!p.ref
          bukaMenu(k, p, { j: 'infoPesan', kunci: k, id: p.id, grup: g, balik: layar }, berwenang ? () => obrolan.current?.hapusPesanGrup(g.id, p.dari, p.ref!) : undefined)
        }}
        kirim={teks => kirimTeks(k, teks)}
        kirimUlang={p => kirimUlang(k, p)}
        geser={geserPesan(k, p => (!p.saya && (adalahAdmin || g.peranSaya === 'ADMIN_GRUP') && !!p.ref ? () => obrolan.current?.hapusPesanGrup(g.id, p.dari, p.ref!) : undefined))}
        balasan={balasan?.kunci === k ? balasan.p : null}
        sunting={sunting?.kunci === k ? sunting.p : null}
        batalSunting={() => setSunting(null)}
        simpanSunting={(p, t) => simpanUbah(k, p, t)}
        batalBalas={() => setBalasan(null)}
        namaBalas={id => (id === sesi.id ? 'Anda' : kn && disamarkan(kn, id) ? kn.nama : namaAnggota.get(id) ?? namaGrup[id] ?? 'Anggota')}
      />
      </PengamanLayar>
      {menuPesan ? <MenuPesan item={menuPesan} reaksi={menuReaksi ?? undefined} tutup={() => { setMenuPesan(null); setMenuReaksi(null) }} /> : null}
      </View>
    )
  }

  if (layar.j === 'kanal') {
    const l = layar
    return (
      <LayarKanal
        token={sesi.token}
        kanalId={l.id}
        namaAwal={l.nama}
        anggota={anggota}
        kembali={() => setLayar({ j: 'daftar' })}
        bukaPercakapan={async grupId => {
          let g = grup.find(x => x.id === grupId)
          if (!g) {
            const baru = await daftarGrupLengkap(sesi.token)
            setGrup(baru)
            g = baru.find(x => x.id === grupId)
          }
          if (g) { bacaHabis(kunciGrup(g!.id)); setLayar({ j: 'grup', grup: g, balik: l }) }
          else Alert.alert('Percakapan belum siap', 'Coba lagi sebentar lagi.')
        }}
        belumBaca={id => belumBaca[kunciGrup(id)] ?? 0}
        terakhir={id => {
          const p = (pesan[kunciGrup(id)] ?? []).slice(-1)[0]
          return p ? { waktu: p.waktu, cuplikan: p.dihapus ? 'Pesan ini dihapus' : `${p.saya ? 'Anda: ' : ''}${p.senyap ? 'Pesan senyap' : ringkas(p.teks)}` } : null
        }}
      />
    )
  }

  const unggahUntukPengumuman = (uri: string) => obrolan.current!.unggahBerkas(uri)
  const ambilBerkasPengumuman = (l: Parameters<Obrolan['ambilBerkas']>[0]) => obrolan.current!.ambilBerkas(l)

  if (layar.j === 'pengumuman') {
    const l = layar
    return (
      <LayarPengumuman
        key={l.id}
        token={sesi.token}
        id={l.id}
        ambil={ambilBerkasPengumuman}
        kembali={() => setLayar(l.balik)}
        sunting={p => setLayar({ j: 'editorPengumuman', kanal: { id: p.kanalId, nama: p.kanalNama, sayaPimpinan: !!p.bolehRilis }, awal: p, balik: l })}
      />
    )
  }

  if (layar.j === 'kelolaPengumuman') {
    return (
      <KelolaPengumuman
        token={sesi.token}
        ambil={ambilBerkasPengumuman}
        kembali={() => setLayar({ j: 'daftar' })}
        buka={id => setLayar({ j: 'pengumuman', id, balik: { j: 'kelolaPengumuman' } })}
        buat={kanal => setLayar({ j: 'editorPengumuman', kanal, balik: { j: 'kelolaPengumuman' } })}
      />
    )
  }

  if (layar.j === 'editorPengumuman') {
    const l = layar
    return (
      <EditorPengumuman
        token={sesi.token}
        kanal={l.kanal}
        awal={l.awal}
        anggota={anggota}
        unggah={unggahUntukPengumuman}
        ambil={ambilBerkasPengumuman}
        kembali={() => setLayar(l.balik)}
        selesai={id => setLayar({ j: 'pengumuman', id, balik: { j: 'kelolaPengumuman' } })}
      />
    )
  }

  /** Obrolan pribadi yang pernah ada, terbaru dulu (tujuan cepat saat meneruskan). */
  // Sengaja bukan hook: bagian ini berada sesudah `return` layar percakapan, jadi useMemo di sini akan mengubah urutan hook.
  const terakhirDiajak = () => Object.entries(pesan)
    .filter(([k, ps]) => !k.startsWith('g:') && ps.length)
    .sort((x, y) => (y[1][y[1].length - 1]?.waktu ?? 0) - (x[1][x[1].length - 1]?.waktu ?? 0))
    .map(([k]) => k)
  /** Nama percakapan tujuan (grup atau anggota) untuk pesan galat. */
  const namaTujuan = (kunci: string) =>
    kunci.startsWith('g:') ? grup.find(g => g.id === kunci.slice(2))?.nama ?? 'Grup' : anggota.find(a => a.id === kunci)?.nama ?? 'Anggota'
  const layarTujuan = (kunci: string): Layar | null => {
    const g = kunci.startsWith('g:') ? grup.find(x => x.id === kunci.slice(2)) : undefined
    const a = !kunci.startsWith('g:') ? anggota.find(x => x.id === kunci) : undefined
    return g ? { j: 'grup', grup: g } : a ? { j: 'orang', anggota: a } : null
  }

  if (layar.j === 'teruskan') {
    const t = layar
    return (
      <Teruskan
        anggota={anggota}
        grup={grup.filter(g => !g.kanal)}
        tarik={tarik}
        isi={t.isi}
        kunciAsal={t.kunciAsal}
        kembali={() => setLayar(t.balik)}
        terakhir={terakhirDiajak()}
        kirim={async tujuan => {
          const isi = untukDiteruskan(t.isi, t.asal)
          const gagal: string[] = []
          for (const kunci of tujuan) {
            const alasan = await kirimKe(kunci, isi, true)
            if (alasan) gagal.push(`• ${namaTujuan(kunci)}: ${alasan}`)
          }
          if (gagal.length) Alert.alert(gagal.length === tujuan.length ? 'Pesan belum diteruskan' : 'Sebagian belum diteruskan', gagal.join('\n'))
          // satu tujuan → langsung buka percakapannya agar pesan yang diteruskan terlihat
          setLayar(tujuan.length === 1 ? layarTujuan(tujuan[0]) ?? t.balik : t.balik)
        }}
      />
    )
  }

  if (layar.j === 'bagikan') {
    const t = layar
    const ringkasan = t.teks || `${t.berkas.length} berkas: ${t.berkas.map(x => x.nama).join(', ')}`
    return (
      <Teruskan
        anggota={anggota}
        grup={grup.filter(g => !g.kanal)}
        tarik={tarik}
        isi={ringkasan}
        kunciAsal=""
        kembali={() => setLayar({ j: 'daftar' })}
        kirim={async tujuan => {
          try {
            // Berkas dienkripsi dan diunggah sekali; kuncinya ikut di tiap pesan tujuan.
            const lampiran = t.berkas.length ? await unggahSemua(u => obrolan.current!.unggahBerkas(u), t.berkas, () => {}) : []
            const isi = lampiran.length ? bungkusLampiran(t.teks, lampiran) : await siapkanIsi(t.teks)
            for (const kunci of tujuan) await kirimKe(kunci, isi, true)
            // satu tujuan → langsung buka percakapannya (seperti WhatsApp); beberapa tujuan → kembali ke beranda
            const k = tujuan.length === 1 ? tujuan[0] : null
            const g = k?.startsWith('g:') ? grup.find(x => x.id === k.slice(2)) : undefined
            const a = k && !k.startsWith('g:') ? anggota.find(x => x.id === k) : undefined
            setLayar(g ? { j: 'grup', grup: g } : a ? { j: 'orang', anggota: a } : { j: 'daftar' })
          } catch (e) {
            Alert.alert('Gagal membagikan', (e as Error).message || 'Periksa koneksi lalu coba lagi.')
          }
        }}
      />
    )
  }

  if (layar.j === 'infoPesan') {
    const p = (pesan[layar.kunci] ?? []).find(x => x.id === layar.id)
    if (!p) return <View style={{ flex: 1 }} />
    return <InfoPesan token={sesi.token} p={p} grupId={layar.grup?.id} lawan={layar.lawan} saya={sesi.id} kembali={() => setLayar(layar.balik)} />
  }

  if (layar.j === 'infoGrup') {
    const g = layar.grup
    return (
      <InfoGrup
        sesi={sesiSaya}
        grupId={g.id}
        anggota={anggota}
        kembali={() => setLayar({ j: 'grup', grup: g })}
        jumlahMedia={(pesan[kunciGrup(g.id)] ?? []).reduce((n, p) => n + (p.dihapus ? 0 : (buka(p.teks).lampiran?.length ?? 0)), 0)}
        bukaGaleri={() => setLayar({ j: 'galeri', grup: g })}
        bukaProfilGrup={() => setLayar({ j: 'profil', jenis: 'grup', grup: g, balik: layar })}
        bubar={() => { muatGrup(); setLayar({ j: 'daftar' }) }}
      />
    )
  }

  if (layar.j === 'galeri') {
    const g = layar.grup
    return (
      <Galeri
        tarik={tarik}
        judul={g.nama}
        daftar={pesan[kunciGrup(g.id)] ?? []}
        namaPengirim={id => namaAnggota.get(id) ?? namaGrup[id] ?? 'Anggota'}
        ambil={l => obrolan.current!.ambilBerkas(l)}
        kembali={() => setLayar({ j: 'infoGrup', grup: g })}
      />
    )
  }

  if (layar.j === 'buatGrup') {
    return (
      <BuatGrup
        tarik={tarik}
        sesi={sesiSaya}
        anggota={anggota}
        kembali={() => setLayar({ j: 'daftar' })}
        selesai={d => {
          muatGrup()
          setLayar({ j: 'grup', grup: { id: d.id, nama: d.nama, idDistribusi: d.idDistribusi, jumlah: d.anggota.length, peranSaya: 'ADMIN_GRUP' } })
        }}
      />
    )
  }

  if (layar.j === 'favorit') {
    const namaTempat = (kunci: string) => (kunci.startsWith('g:') ? grup.find(g => g.id === kunci.slice(2))?.nama ?? 'Grup' : namaAnggota.get(kunci) ?? 'Obrolan')
    return (
      <Favorit
        tarik={tarik}
        daftar={favorit.map(({ kunci, p }) => ({ kunci, p, tempat: namaTempat(kunci), pengirim: p.saya ? 'Anda' : namaAnggota.get(p.dari) ?? namaGrup[p.dari] ?? 'Anggota' }))}
        buka={kunci => {
          if (kunci.startsWith('g:')) { const g = grup.find(x => x.id === kunci.slice(2)); if (g) setLayar({ j: 'grup', grup: g }) }
          else { const a = anggota.find(x => x.id === kunci); if (a) setLayar({ j: 'orang', anggota: a }) }
        }}
        lepas={gantiFavorit}
        kembali={() => setLayar({ j: 'daftar' })}
      />
    )
  }

  if (layar.j === 'bacaan') return <Bacaan id={layar.id} kembali={() => setLayar({ j: 'pengaturan' })} />
  if (layar.j === 'pengaturan') {
    return <Pengaturan tema={tema} ubahTema={t => { simpanTema(t); setTema(t) }} tarik={tarik} sesi={sesiSaya} fotoV={fotoSaya} bukaProfil={bukaProfilSaya} kembali={() => setLayar({ j: 'daftar' })} keluar={onKeluar} bukaBacaan={id => setLayar({ j: 'bacaan', id })} />
  }

  if (layar.j === 'kontak') {
    return <Kontak tarik={tarik} anggota={anggota} kembali={() => setLayar({ j: 'daftar' })} pilih={a => setLayar({ j: 'orang', anggota: a })} />
  }

  if (layar.j === 'profil') {
    const balik = layar.balik
    if (layar.jenis === 'grup' && layar.grup) {
      const g = layar.grup
      const gTerbaru = grup.find(x => x.id === g.id) ?? g
      return (
        <Profil
          jenis="grup" id={g.id} nama={gTerbaru.nama} subjudul={`${gTerbaru.jumlah} anggota`} v={gTerbaru.fotoV}
          bolehUbah={adalahAdmin || gTerbaru.peranSaya === 'ADMIN_GRUP'}
          segarkan={muatGrup}
          simpanFoto={async d => { await ubahFotoGrup(sesi.token, g.id, d); await muatGrup() }}
          kembali={() => setLayar(balik)}
        />
      )
    }
    const a = layar.anggota!
    return (
      <Profil
        jenis="anggota" id={a.id} nama={a.nama} v={anggota.find(x => x.id === a.id)?.fotoV} bolehUbah={false}
        simpanFoto={async () => {}}
        muat={() => profilAnggota(sesi.token, a.id)} online={tersambung && online[a.id]}
        segarkan={() => Promise.all([muatAnggota(), muatKontak()])}
        kirimPesan={() => setLayar({ j: 'orang', anggota: a })}
        menu={d => {
          // Admin utama tidak dapat diblokir
          if (d?.peran === 'ADMIN_UTAMA' || anggota.find(x => x.id === a.id)?.adminUtama) return []
          const diblokir = kontak.diblokir.includes(a.id) || izin[a.id] === 'DIBLOKIR_SAYA'
          return [diblokir
            ? { label: `Buka blokir ${a.nama.split(' ')[0]}`, onPress: () => aksiIzin(a.id, () => bukaBlokirAnggota(sesi.token, a.id)) }
            : {
              label: `Blokir ${a.nama.split(' ')[0]}`, warna: '#E53935',
              onPress: () => Alert.alert(`Blokir ${a.nama}?`, 'Anda tidak akan menerima pesan darinya, dan statusnya tidak akan terlihat satu sama lain.', [
                { text: 'Batal', style: 'cancel' },
                { text: 'Blokir', style: 'destructive', onPress: () => aksiIzin(a.id, () => blokirAnggota(sesi.token, a.id)) },
              ]),
            }]
        }}
        kembali={() => setLayar(balik)}
      />
    )
  }
  if (layar.j === 'status') {
    const st = statusList.find(x => x.id === layar.id)
    if (!st) { setLayar(layar.balik); return <View style={s.root} /> }
    return (
      <DetailStatus
        key={st.id}
        status={st} anggota={anggota} saya={sesi.id}
        saudara={statusList.filter(x => x.anggotaId === st.anggotaId).sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada))}
        // Urutan dibekukan saat mulai menonton: status yang baru dilihat tidak melompat ke belakang di tengah tontonan
        urutan={layar.urut ? layar.urut.map(id => statusList.find(x => x.id === id)).filter((x): x is StatusHarian => !!x) : urutanStatus(statusList)}
        arahMasuk={layar.arah}
        pilih={(id, arah) => setLayar({ ...layar, id, arah })}
        muat={() => daftarKomentarStatus(sesi.token, st.id)}
        kirim={t => kirimKomentarStatus(sesi.token, st.id, t)}
        hapusKomentar={async id => { await hapusKomentarStatus(sesi.token, st.id, id) }}
        hapusStatus={st.saya ? async () => { await hapusStatus(sesi.token, st.id); setStatusList(x => x.filter(y => y.id !== st.id)); hapusArsip(st.id) } : undefined}
        berubah={muatStatus}
        kembali={() => setLayar(layar.balik)}
      />
    )
  }
  if (layar.j === 'admin') return <Admin sesi={sesiSaya} kembali={() => setLayar({ j: 'daftar' })} />
  if (layar.j === 'lacak' && peran === 'ADMIN_UTAMA') return <LacakDokumen kembali={() => setLayar({ j: 'daftar' })} />

  // Beranda hanya memuat obrolan yang sudah berjalan, yang terbaru di atas. Anggota lain (bisa ribuan)
  // tidak ditampilkan semua: dicari lewat kolom cari, atau dipilih dari "Obrolan baru".
  const P = warna()
  const q = cari.trim().toLowerCase()
  const terakhirWaktu = (kunci: string) => Math.max((pesan[kunci] ?? []).slice(-1)[0]?.waktu ?? 0, reaksiTerakhir[kunci]?.waktu ?? 0)
  type Baris = { t: 'seksi'; label: string } | { t: 'grup'; g: RingkasGrup } | { t: 'orang'; a: Anggota }
  type Berjalan = { w: number; nama: string; b: Baris }
  const berjalanSemua: Berjalan[] = [
    ...grup.filter(g => !g.kanal).map(g => ({ w: terakhirWaktu(kunciGrup(g.id)), nama: g.nama, b: { t: 'grup', g } as Baris })),
    ...anggota.filter(a => (pesan[a.id] ?? []).length > 0).map(a => ({ w: terakhirWaktu(a.id), nama: a.nama, b: { t: 'orang', a } as Baris })),
  ]
    .filter(x => !q || x.nama.toLowerCase().includes(q))
    .sort((x, y) => y.w - x.w || x.nama.localeCompare(y.nama))
  const berjalan = pilahan === 'semua' ? berjalanSemua : berjalanSemua.filter(x => x.b.t === (pilahan === 'grup' ? 'grup' : 'orang'))
  const sudahBerjalan = new Set(berjalan.filter(x => x.b.t === 'orang').map(x => (x.b as { a: Anggota }).a.id))
  const BATAS_CARI = 30
  const lainnya = q && pilahan !== 'grup' ? anggota.filter(a => !(pesan[a.id] ?? []).length && a.nama.toLowerCase().includes(q) && !sudahBerjalan.has(a.id)) : []
  const data: Baris[] = [
    ...berjalan.map(x => x.b),
    ...(lainnya.length ? [{ t: 'seksi', label: 'ANGGOTA LAIN' } as Baris, ...lainnya.slice(0, BATAS_CARI).map(a => ({ t: 'orang', a }) as Baris)] : []),
    ...(lainnya.length > BATAS_CARI ? [{ t: 'seksi', label: `…dan ${lainnya.length - BATAS_CARI} lainnya. Persempit pencarian.` } as Baris] : []),
  ]

  const hapusObrolan = (kunci: string, judul: string, grupIni: boolean) => Alert.alert(
    grupIni ? `Hapus pesan di ${judul}?` : `Hapus percakapan dengan ${judul}?`,
    'Pesan hanya dihapus dari perangkat ini. Pesan baru tetap akan masuk.',
    [{ text: 'Batal', style: 'cancel' }, { text: 'Hapus', style: 'destructive', onPress: () => { setPesan(x => ({ ...x, [kunci]: [] })); setBelumBaca(b => ({ ...b, [kunci]: 0 })) } }],
  )
  const barisObrolan = (judul: string, kunci: string, grupIni: boolean, buka: () => void, avatar: ReactNode, lawanId?: string, jumlah?: number) => {
    const terakhir = (pesan[kunci] ?? []).slice(-1)[0]
    const n = belumBaca[kunci] ?? 0
    const diblokir = !!lawanId && (kontak.diblokir.includes(lawanId) || izin[lawanId] === 'DIBLOKIR_SAYA')
    const adminUtama = !!lawanId && !!anggota.find(x => x.id === lawanId)?.adminUtama
    const aksi: AksiGeser[] = [
      ...(lawanId && !adminUtama ? [{
        label: diblokir ? 'Buka blokir' : 'Blokir', warna: '#F57C00',
        onPress: () => (diblokir
          ? aksiIzin(lawanId, () => bukaBlokirAnggota(sesi.token, lawanId))
          : Alert.alert(`Blokir ${judul}?`, 'Anda tidak akan menerima pesan darinya, dan statusnya tidak akan terlihat satu sama lain.', [
            { text: 'Batal', style: 'cancel' },
            { text: 'Blokir', style: 'destructive', onPress: () => aksiIzin(lawanId, () => blokirAnggota(sesi.token, lawanId)) },
          ])),
      }] : []),
      { label: grupIni ? 'Hapus pesan' : 'Hapus', warna: '#E53935', onPress: () => hapusObrolan(kunci, judul, grupIni) },
    ]
    // Pratinjau: siapa pengirim pesan terakhir + cuplikannya
    let pengirim = ''
    if (terakhir && !terakhir.dihapus) {
      if (terakhir.saya) pengirim = 'Anda: '
      else if (grupIni) pengirim = `${(anggota.find(a => a.id === terakhir.dari)?.nama ?? 'Anggota').split(' ')[0]}: `
    }
    // Penanda mode senyap ditampilkan sebagai kalimat biasa, tanpa ikon
    const isiTerakhir = (t: Pesan) => (t.senyap ? 'Pesan senyap'
      : t.teks === ISI_SENYAP_NYALA ? 'Menyalakan mode senyap'
      : t.teks === ISI_SENYAP_PADAM ? 'Mematikan mode senyap'
      : ringkas(t.teks))
    // Reaksi yang lebih baru dari pesan terakhir: "Budi memberi reaksi 👍 pada: …"
    const rx = reaksiTerakhir[kunci]
    const reaksiBaru = rx && (!terakhir || rx.waktu >= terakhir.waktu) ? rx : null
    const pesanDireaksi = reaksiBaru ? (pesan[kunci] ?? []).find(p => p.dari === reaksiBaru.pengirimId && p.ref === reaksiBaru.ref) : undefined
    const cuplikan = reaksiBaru
      ? `${grupIni ? `${(anggota.find(a => a.id === reaksiBaru.oleh)?.nama ?? 'Anggota').split(' ')[0]} memberi` : 'Memberi'} reaksi ${reaksiBaru.emoji}${pesanDireaksi && !pesanDireaksi.dihapus && !pesanDireaksi.senyap ? ` pada: “${ringkas(pesanDireaksi.teks)}”` : ''}`
      : n > 0 && !terakhir ? (n > 1 ? `${n} pesan baru` : 'Pesan baru')
      : terakhir ? (terakhir.dihapus ? 'Pesan ini dihapus' : `${pengirim}${isiTerakhir(terakhir)}`) : 'Ketuk untuk mulai mengobrol'
    // Pesan terakhir saya yang masih diproses: tampilkan putaran/jam kecil di depan cuplikan
    const tahap = terakhir ? keadaanKirim(terakhir) : null
    return (
      <View style={{ borderRadius: 20, marginHorizontal: 12, marginVertical: 4, overflow: 'hidden', backgroundColor: permukaan().kartu, borderWidth: 1, borderColor: n > 0 ? P.garisAktif : P.garis }}>
        <BarisGeser
          aksi={aksi}
          terbuka={geserBuka === kunci}
          onBuka={() => setGeserBuka(kunci)}
          onTutup={() => setGeserBuka(k => (k === kunci ? null : k))}
          onPress={() => { bacaHabis(kunci); setReaksiTerakhir(x => (x[kunci] ? (({ [kunci]: _, ...sisa }) => sisa)(x) : x)); buka() }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 14, paddingVertical: 12 }}>
            <View>{avatar}</View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={[s.nama, { flexShrink: 1, fontWeight: n > 0 ? '800' : '700' }]} numberOfLines={1}>{judul}</Text>
                <View style={{ flex: 1 }} />
                {/* penanda grup di kanan atas baris, bukan di foto */}
                {grupIni ? (
                  <View style={{ backgroundColor: P.aksenMuda, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 1 }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: P.aksenTua, letterSpacing: 0.4 }}>GRUP{jumlah ? ` · ${jumlah}` : ''}</Text>
                  </View>
                ) : null}
                {diblokir ? <Text style={{ fontSize: 11, color: '#F57C00', fontWeight: '700' }}>DIBLOKIR</Text> : null}
                {terakhir || reaksiBaru ? <Text style={{ fontSize: 12, color: n > 0 ? P.aksen : '#8696A0', fontWeight: n > 0 ? '700' : '400' }}>{waktuDaftar(reaksiBaru ? reaksiBaru.waktu : terakhir!.waktu)}</Text> : null}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
                {tahap === 'mengirim' ? <PutaranKecil /> : tahap === 'menunggu' ? <JamKecil /> : null}
                <Text style={[s.cuplikan, { flex: 1, marginTop: 0 }, n > 0 && { color: permukaan().teks, fontWeight: '600' }, gayaAksara(cuplikan)]} numberOfLines={2}>
                  {n > 1 && terakhir ? `${n} pesan baru · ` : ''}{cuplikan}
                </Text>
                {n > 0 ? <View style={s.lencana}><Text style={s.lencanaTeks}>{n}</Text></View> : null}
              </View>
            </View>
          </View>
        </BarisGeser>
      </View>
    )
  }

  const belumBacaKanal = (kanalId?: string) => grup.filter(g => g.kanal && (!kanalId || g.kanal.id === kanalId)).reduce((n, g) => n + (belumBaca[kunciGrup(g.id)] ?? 0), 0)
  const pilihTab = (t: Tab) => { if (cariBuka) tutupCari(); setTab(t) }
  const belumBacaBaris = (x: Berjalan) => belumBaca[x.b.t === 'grup' ? kunciGrup(x.b.g.id) : x.b.t === 'orang' ? x.b.a.id : ''] ?? 0
  const totalBelumBaca = berjalanSemua.reduce((n, x) => n + (belumBaca[x.b.t === 'grup' ? kunciGrup(x.b.g.id) : x.b.t === 'orang' ? x.b.a.id : ''] ?? 0), 0)

  return (
    <View style={[s.root, { backgroundColor: TEMA[tema].latar }]}>
      <StatusBar style="light" />
      {/* Header ringkas satu baris; kolom cari baru muncul setelah ikon kaca pembesar diketuk */}
      <View style={[s.header, { paddingBottom: 12, borderBottomLeftRadius: 22, borderBottomRightRadius: 22 }]}>
        <HiasanTema tema={tema} />
        {cariBuka ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 40 }}>
            <TombolKembali onPress={tutupCari} />
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: permukaan().kartu, borderRadius: 14, paddingHorizontal: 12, height: 40 }}>
              <IkonCari />
              <TextInput
                autoFocus={!cari} // kembali dari obrolan hasil cari: hasil tetap tampil tanpa memunculkan keyboard
                style={{ flex: 1, fontSize: 15.5, paddingVertical: 0, color: permukaan().teks }}
                value={cari} onChangeText={setCari} returnKeyType="search"
                placeholder="Cari obrolan atau grup" placeholderTextColor="#8696A0"
              />
              {cari ? (
                <Pressable onPress={() => setCari('')} hitSlop={10} accessibilityLabel="Hapus pencarian">
                  <Text style={{ color: '#8696A0', fontSize: 15 }}>✕</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 40 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
              {/* logo sedikit lebih besar dan rapat ke wordmark */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Logo ukuran={36} />
                <Wordmark tinggi={30} varian={adalahAdmin ? 'putih' : 'terang'} />
              </View>
              {adalahAdmin ? (
                <View style={{ backgroundColor: permukaan().kartu, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 }}>
                  <Text style={{ color: EMAS_TUA, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 }}>{peran === 'ADMIN_UTAMA' ? 'ADMIN UTAMA' : 'ADMIN'}</Text>
                </View>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {tab === 'obrolan' ? <Pressable
                onPress={() => setCariBuka(true)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Cari obrolan atau grup"
                style={({ pressed }) => ({ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.16)' })}
              >
                <IkonCari warna="#fff" />
              </Pressable> : null}
              <Pressable onPress={bukaProfilSaya} hitSlop={6} accessibilityLabel={`Profil saya, ${tersambung ? 'online' : 'sedang menyambung'}`}>
                <View style={{ padding: 2, borderRadius: 20, borderWidth: 2, borderColor: statusSaya ? permukaan().kartu : 'transparent' }}>
                  <Avatar jenis="anggota" id={sesi.id} v={fotoSaya} nama={sesi.nama} ukuran={32} />
                </View>
                {/* titik sambungan: hijau = online, kuning = sedang menyambung */}
                <View style={{ position: 'absolute', right: 0, bottom: 0, width: 12, height: 12, borderRadius: 6, backgroundColor: tersambung ? '#4ADE80' : '#FBBF24', borderWidth: 2, borderColor: permukaan().kartu }} />
              </Pressable>
            </View>
          </View>
        )}
      </View>
      <View style={{ flex: 1 }}>
      <HiasanLatar tema={tema} />
      {tab === 'pengumuman' ? (
        <TabPengumuman
          token={sesi.token}
          header={null}
          ambil={l => obrolan.current!.ambilBerkas(l)}
          buka={id => setLayar({ j: 'pengumuman', id, balik: { j: 'daftar' } })}
          kelola={() => setLayar({ j: 'kelolaPengumuman' })}
        />
      ) : tab === 'kanal' ? (
        <TabKanal token={sesi.token} header={null} belumBacaKanal={belumBacaKanal} buka={k => setLayar({ j: 'kanal', id: k.id, nama: k.nama })}
          bukaChat={async k => {
            // satu ketukan: percakapan saya dengan kanal dibuat (bila belum ada) lalu langsung dibuka.
            // Percakapan yang sudah ada dibuka langsung dari daftar grup (juga saat belum tersambung);
            // mulaiKanal tetap dipanggil di latar belakang.
            let g = k.percakapanSaya ? grup.find(x => x.id === k.percakapanSaya) : undefined
            if (g) mulaiKanal(sesi.token, k.id).catch(() => {})
            else {
              const r = await mulaiKanal(sesi.token, k.id)
              g = grup.find(x => x.id === r.grupId)
              if (!g) {
                const baru = await daftarGrupLengkap(sesi.token)
                setGrup(baru)
                g = baru.find(x => x.id === r.grupId)
              }
            }
            if (!g) throw new Error('Percakapan belum siap. Coba lagi sebentar lagi.')
            bacaHabis(kunciGrup(g!.id))
            setLayar({ j: 'grup', grup: g, balik: { j: 'daftar' } })
          }}
          terakhir={id => {
            const p = (pesan[kunciGrup(id)] ?? []).slice(-1)[0]
            return p ? { waktu: p.waktu, cuplikan: p.dihapus ? 'Pesan ini dihapus' : `${p.saya ? 'Anda: ' : ''}${p.senyap ? 'Pesan senyap' : ringkas(p.teks)}` } : null
          }} />
      ) : tab === 'profil' ? (
        <TabProfil
          sesi={sesi}
          fotoSaya={fotoSaya}
          peran={peran}
          menunggu={menunggu}
          jumlahFavorit={favorit.length}
          jumlahStatus={statusList.filter(x => x.saya).length}
          simpanFoto={async d => setFotoSaya((await ubahFotoSaya(sesi.token, d)).fotoV)}
          muat={() => profilAnggota(sesi.token, sesi.id)}
          segarkan={() => Promise.all([muatStatus(), muatFotoSaya(), muatGrup()])}
          statusSaya={
            <KartuStatusSaya
              saya={{ id: sesi.id, nama: sesi.nama, v: fotoSaya }}
              daftar={statusList.filter(x => x.saya)}
              riwayat={arsip.filter(a => !statusList.some(x => x.id === a.id))}
              hapusRiwayat={hapusArsip}
              tambah={tambahStatus}
              hapus={async id => { await hapusStatus(sesi.token, id); setStatusList(x => x.filter(y => y.id !== id)); hapusArsip(id) }}
              buka={id => setLayar({ j: 'status', id, balik: { j: 'daftar' }, urut: urutanStatus(statusList).map(x => x.id) })}
            />
          }
          hapusAkun={<TombolHapusAkun token={sesi.token} peran={peran} selesai={onKeluar} />}
          bukaFavorit={() => setLayar({ j: 'favorit' })}
          bukaPengaturan={() => setLayar({ j: 'pengaturan' })}
          bukaAdmin={() => setLayar({ j: 'admin' })}
          bukaGrupBaru={() => setLayar({ j: 'buatGrup' })}
          bukaLacak={() => setLayar({ j: 'lacak' })}
          keluar={() => Alert.alert('Keluar?', 'Kunci dan riwayat pesan di perangkat ini akan dihapus.', [{ text: 'Batal', style: 'cancel' }, { text: 'Keluar', style: 'destructive', onPress: onKeluar }])}
        />
      ) : (<>
      <FlatList
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: q ? 10 : 0, paddingBottom: 40 }}
        refreshControl={tarik}
        data={data}
        keyExtractor={(b, i) => (b.t === 'seksi' ? `s${b.label}` : b.t === 'grup' ? `g${b.g.id}` : `a${b.a.id}`) + i}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={() => setGeserBuka(null)}
        ListHeaderComponent={q ? undefined : (
          <>
            {luringLama && berjalanSemua.length ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 14, marginTop: 10, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: permukaan().kartu, borderWidth: 1, borderColor: P.garis }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#FBBF24' }} />
                <Text style={{ flex: 1, fontSize: 13, color: permukaan().teks, lineHeight: 18 }}>
                  Belum tersambung ke internet. Obrolan yang tersimpan di HP tetap bisa dibaca; pesan baru terkirim otomatis begitu tersambung.
                </Text>
              </View>
            ) : null}
            <BarisPermintaan daftar={kontak.masuk} buka={r => setLayar({ j: 'orang', anggota: { id: r.id, nama: r.nama, fotoV: r.fotoV } })} />
            <BarisStatus saya={{ id: sesi.id, nama: sesi.nama, v: fotoSaya }} tambah={tambahStatus} daftar={statusList} anggota={anggota} buka={id => setLayar({ j: 'status', id, balik: { j: 'daftar' }, urut: urutanStatus(statusList).map(x => x.id) })} />
            {data.length || berjalanSemua.length ? (
              <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 18, marginTop: 12, marginBottom: 6 }}>
                <Text style={{ fontSize: 17, fontWeight: '800', color: permukaan().teks }}>Obrolan</Text>
                {totalBelumBaca ? <Text style={{ fontSize: 12.5, color: P.aksen, fontWeight: '700' }}>{totalBelumBaca} belum dibaca</Text> : null}
              </View>
            ) : null}
            {berjalanSemua.length ? (
              // Saring: obrolan pribadi dan grup dipisah agar tidak tertukar
              <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 14, marginBottom: 6 }}>
                {([['semua', 'Semua'], ['pribadi', 'Pribadi'], ['grup', 'Grup']] as const).map(([k, label]) => {
                  const aktif = pilahan === k
                  const n = k === 'semua' ? 0 : berjalanSemua.filter(x => x.b.t === (k === 'grup' ? 'grup' : 'orang')).reduce((t, x) => t + belumBacaBaris(x), 0)
                  return (
                    <Pressable key={k} onPress={() => setPilahan(k)} accessibilityRole="tab" accessibilityState={{ selected: aktif }}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 32, borderRadius: 16, backgroundColor: aktif ? P.aksen : permukaan().kartu, borderWidth: 1, borderColor: aktif ? P.aksen : P.garis }}>
                      {k === 'grup' ? <IkonGrup ukuran={14} warna={aktif ? '#fff' : P.aksenTua} /> : null}
                      <Text style={{ fontSize: 13.5, fontWeight: '700', color: aktif ? '#fff' : P.aksenTua }}>{label}</Text>
                      {n ? <View style={{ minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, backgroundColor: aktif ? permukaan().kartu : P.aksen, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 11, fontWeight: '800', color: aktif ? P.aksen : '#fff' }}>{n}</Text></View> : null}
                    </Pressable>
                  )
                })}
              </View>
            ) : null}
          </>
        )}
        ListEmptyComponent={q ? <Text style={s.kosong}>Tidak ada yang cocok dengan “{cari.trim()}”.</Text> : berjalanSemua.length ? <Text style={s.kosong}>{pilahan === 'grup' ? 'Belum ada obrolan grup.' : 'Belum ada obrolan pribadi.'}</Text> : !tersambung ? (
          // Belum ada salinan daftar (mis. pertama kali dibuka setelah pembaruan) dan belum tersambung: jangan bilang "belum ada obrolan"
          <View style={{ marginHorizontal: 14, marginTop: 16, backgroundColor: permukaan().kartu, borderRadius: 22, padding: 22, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: P.garis }}>
            {luringLama ? null : <ActivityIndicator color={P.aksen} />}
            <Text style={{ fontSize: 16, fontWeight: '800', color: permukaan().teks }}>{luringLama ? 'Belum tersambung ke internet' : 'Menyambungkan…'}</Text>
            <Text style={{ fontSize: 13.5, color: '#667781', textAlign: 'center', lineHeight: 19 }}>Obrolan Anda aman tersimpan dan akan tampil begitu HP tersambung.</Text>
          </View>
        ) : (
          <View style={{ marginHorizontal: 14, marginTop: 16, backgroundColor: permukaan().kartu, borderRadius: 22, padding: 22, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: P.garis }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: permukaan().teks }}>Belum ada obrolan</Text>
            <Text style={{ fontSize: 13.5, color: '#667781', textAlign: 'center', lineHeight: 19 }}>Ketuk tombol Pesan baru di tengah bawah untuk mulai mengobrol.</Text>
          </View>
        )}
        initialNumToRender={14}
        windowSize={7}
        renderItem={({ item }) => {
          if (item.t === 'seksi') return <Text style={{ paddingHorizontal: 18, paddingTop: 16, paddingBottom: 6, fontSize: 12, fontWeight: '800', color: '#8696A0', letterSpacing: 0.6 }}>{item.label}</Text>
          if (item.t === 'grup') return barisObrolan(item.g.nama, kunciGrup(item.g.id), true, () => setLayar({ j: 'grup', grup: item.g }), item.g.kanal ? (item.g.kanal.sayaPemohon ? <LambangKanal nama={item.g.kanal.nama} id={item.g.kanal.id} v={item.g.kanal.fotoV} ukuran={48} /> : <Avatar jenis="anggota" id={item.g.kanal.pemohon.id} v={item.g.kanal.pemohon.fotoV} nama={item.g.kanal.pemohon.nama} />) : <Avatar jenis="grup" id={item.g.id} v={item.g.fotoV} nama={item.g.nama} />, undefined, item.g.jumlah)
          return barisObrolan(item.a.nama, item.a.id, false, () => setLayar({ j: 'orang', anggota: item.a }), <Avatar jenis="anggota" id={item.a.id} v={item.a.fotoV} nama={item.a.nama} />, item.a.id)
        }}
      />
      </>)}
      </View>
      <BilahTab aktif={tab} pilih={pilihTab} lencana={{ obrolan: totalBelumBaca, kanal: belumBacaKanal(), profil: adalahAdmin ? menunggu : 0 }} pesanBaru={() => setLayar({ j: 'kontak' })} />
    </View>
  )
}

