import { StatusBar } from 'expo-status-bar'
import { adalahTangkapan, DIAWASI_TANGKAPAN } from '../tangkapan'
import { adaAksara, keBatak, keLatin } from '../aksara'
import { gayaAksara, PratinjauAksara, TombolAksara } from '../aksara-ui'
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ActivityIndicator, Alert, FlatList, Image, Keyboard, KeyboardAvoidingView, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type RefreshControlProps } from 'react-native'
import type { Pesan } from '../server'
import { awalNama, jam, labelHari, sehari, s, warna } from '../gaya'
import { HiasanLatar, temaAktif } from '../tema'
import { buka, ringkas, type Lampiran } from '../konten'
import { GeserPesan } from '../geser'
import { BilahRekam } from '../suara'
import { TeksBertautan, type SorotSebutan } from '../tautan'
import { IsiLampiran, Penampil, PenampilSenyap, pilihDokumen, pilihFotoVideo, ukuranTeks, type Terpilih } from '../lampiran'
import { keadaanKirim, TandaKirim } from '../tanda'
import { IkonCentang, IkonKamera, IkonSenyap, IkonKirim, IkonKlip, IkonMik, IkonPapanKetik, IkonSenyum } from '../ikon'
import { TombolKembali } from '../ui'
import { adalahPenandaSenyap, IsiSenyap, ISI_SENYAP_NYALA, lamaBaca, sedangTerbuka, useSisa, WARNA_SENYAP } from '../senyap'
import { warna as permukaan } from '../gaya'

const EMOJI = (
  '😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😗 😙 😚 😋 😛 😜 🤪 😝 🤗 🤭 🤫 🤔 😐 😑 😶 😏 😒 🙄 😬 😔 😪 😴 😷 🤒 🤕 🤢 🤮 🥵 🥶 🥴 😵 🤯 🥳 😎 🤓 🧐 😕 😟 🙁 😮 😯 😲 😳 🥺 😦 😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 ' +
  '👍 👎 👌 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👏 🙌 👐 🤲 🤝 🙏 💪 ❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 💕 💞 💓 💗 💖 💘 💝 🔥 ✨ ⭐ 🌟 💫 🎉 🎊 🎁 🏆 🎶 🎵 ' +
  '⛪ ✝️ 🕊️ 📖 🕯️ 🌿 🌹 🌷 🌻 ☀️ 🌙 🌈 ☁️ ⚡ ❄️ 🌍 🍎 🍞 🍇 ☕ 🍰 🎂'
).split(' ')

type Baris = { t: 'hari'; id: string; label: string } | { t: 'pesan'; p: Pesan } | { t: 'belum'; id: string; n: number }

/** ✓ terkirim ke server, ✓✓ sudah sampai ke semua penerima, ✓✓ biru sudah dibaca semua penerima. */
function Centang({ p, total }: { p: Pesan; total: number }) {
  const baca = Object.keys(p.baca ?? {}).length
  const sampai = new Set([...Object.keys(p.terima ?? {}), ...Object.keys(p.baca ?? {})]).size
  const biru = total > 0 && baca >= total
  const ganda = total > 0 && sampai >= total
  return <Text style={{ color: biru ? '#34B7F1' : '#667781', fontWeight: '700' }}>{ganda ? '✓✓' : '✓'}</Text>
}

/** Satu tombol bundar berdasar warna pada bilah alat di atas papan ketik; ikonnya putih. */
function TombolAlat({ label, onPress, disabled, dasar, cincin, children }: { label: string; onPress: () => void; disabled?: boolean; dasar: string; /** tepi penanda tombol yang sedang menyala */ cincin?: string; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} hitSlop={4}
      style={({ pressed }) => ({
        width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: dasar,
        borderWidth: cincin ? 2 : 0, borderColor: cincin,
        opacity: disabled ? 0.4 : pressed ? 0.75 : 1, transform: [{ scale: pressed ? 0.92 : 1 }],
        elevation: 2, shadowColor: dasar, shadowOpacity: 0.35, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
      })}>
      {children}
    </Pressable>
  )
}

/** Percakapan 1:1 maupun grup. Untuk grup, `namaPengirim` menampilkan nama di atas gelembung masuk. */
export function Percakapan({ kanal, senyap, bukaSenyap, tandaAir, balasan, batalBalas, namaBalas, fotoPengirim, avatar, judul, subjudul, grup, jumlahPenerima, daftar, kirim, kirimLampiran, ambil, kembali, bukaInfo, namaPengirim, tekanLama, kirimUlang, geser, bilahIzin, bilahAtas, saya, sunting, batalSunting, simpanSunting, tarik, sebutan, sebutanSaya, aliasDikenal, belumAwal }: {
  /** Percakapan kanal resmi: tampilan dibedakan (hijau kanal) agar jelas sedang berbicara dengan kanal. */
  kanal?: { nama: string; sayaPemohon: boolean }
  /** Mode senyap: tampilan hitam & fokus. `ubah` ada bila saya boleh menyalakan/mematikannya. */
  senyap?: { aktif: boolean; ubah?: () => void }
  /** Membuka isi asli pesan senyap (biometrik bila tersedia, lalu hitungan mundur 60 detik). */
  /** Membuka pesan senyap (biometrik); false bila dibatalkan. */
  bukaSenyap?: (p: Pesan) => Promise<boolean | void>
  /** Nama pembaca untuk tanda air pada isi pesan senyap yang terbuka. */
  tandaAir?: string
  /** Tarik ke bawah untuk menyegarkan (status, izin, kirim ulang pesan tertunda). */
  tarik?: ReactElement<RefreshControlProps>
  /** Pesan saya yang sedang diubah isinya (kolom ketik terisi teks lamanya). */
  sunting?: Pesan | null
  batalSunting?: () => void
  simpanSunting?: (p: Pesan, teksBaru: string) => void
  /** Bila ada, menggantikan kolom ketik (mis. harus minta izin dulu). */
  bilahIzin?: ReactNode
  /** Bilah di bawah header, mis. deretan status teman. */
  bilahAtas?: ReactNode
  /** Id saya, untuk menandai reaksi milik sendiri. */
  saya?: string
  /** Anggota grup yang bisa disebut dengan @ (selain saya), beserta alias jabatannya (@ephorus, @sekjen, …). */
  sebutan?: { id: string; nama: string; username: string; alias: { alias: string; label: string }[] }[]
  /** Username dan alias jabatan saya: sebutan kepada saya disorot. */
  sebutanSaya?: string[]
  /** Semua alias jabatan yang dipesan: tetap disorot walau pemegangnya belum bergabung atau tidak di grup ini. */
  aliasDikenal?: string[]
  /** Jumlah pesan belum dibaca saat percakapan dibuka: dibuka di pesan belum dibaca pertama, bukan paling bawah. */
  belumAwal?: number
  judul: string
  subjudul?: string
  grup?: boolean
  /** Jumlah penerima selain saya (1 untuk percakapan pribadi); menentukan kapan centang jadi ✓✓. */
  jumlahPenerima: number
  daftar: Pesan[]
  /** Mengirim ulang pesan yang gagal (ketuk gelembung bertanda ⚠). */
  kirimUlang?: (p: Pesan) => void
  /** Mengembalikan false bila pesan tidak jadi dikirim (teks dikembalikan ke kolom ketik). */
  kirim: (t: string) => Promise<void | false>
  /** Mengenkripsi + mengunggah berkas lalu mengirim pesan berlampiran. Melempar galat bila gagal. */
  kirimLampiran: (teks: string, berkas: Terpilih[], progres: (n: number, total: number) => void) => Promise<void>
  /** Mengunduh + mendekripsi lampiran; mengembalikan jalur berkas lokal. */
  ambil: (l: Lampiran) => Promise<string>
  kembali: () => void
  bukaInfo?: () => void
  /** Foto di header (bulat 36); bila kosong tampil huruf awal. */
  avatar?: ReactNode
  namaPengirim?: (id: string) => string
  /** Foto kecil (±28) pengirim, ditampilkan di samping tiap pesan masuk. */
  fotoPengirim?: (id: string) => ReactNode
  /** Aksi geser pada pesan: kanan = balas, kiri = tombol Ubah/Teruskan/Favorit/Hapus. */
  geser?: { balas?: (p: Pesan) => void; ubah?: (p: Pesan) => void; teruskan?: (p: Pesan) => void; favorit: (p: Pesan) => void; hapus: (p: Pesan) => void }
  /** Menu saat gelembung ditekan lama (mis. hapus pesan). */
  tekanLama?: (p: Pesan) => void
  /** Pesan yang sedang dibalas (ditampilkan di atas kolom ketik). */
  balasan?: Pesan | null
  batalBalas?: () => void
  /** Nama pengirim untuk kutipan balasan ("Anda" bila pesan saya). */
  namaBalas?: (id: string) => string
}) {
  const insets = useSafeAreaInsets()
  // Tampilan gelap: mode menyala, atau ada pesan senyap yang belum musnah (pembaca ikut masuk mode senyap).
  const gelap = !!senyap?.aktif || daftar.some(p => p.senyap && !p.musnah)
  const W = WARNA_SENYAP
  const [dokSenyap, setDokSenyap] = useState<{ id: string; l: Lampiran } | null>(null)
  const P = warna()
  // Kanal resmi mengikuti warna tema aplikasi; pembedanya lencana RESMI di header (mode senyap tidak berlaku di kanal)
  const K = kanal && !gelap ? { header: (StyleSheet.flatten(s.header)?.backgroundColor as string | undefined) ?? P.header, latar: P.ruang, bilah: P.bilahKetik, garis: P.garisAktif, teks: P.aksenTua } : null
  const dasarAlat = senyap?.aktif ? '#1F7A5C' : K ? K.header : P.aksen
  const terakhirKirim = useRef(0)
  const daftarRef = useRef<FlatList<Baris>>(null)
  const [papan, setPapan] = useState(false)
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setPapan(true))
    const b = Keyboard.addListener('keyboardDidHide', () => setPapan(false))
    return () => { a.remove(); b.remove() }
  }, [])
  const [sorot, setSorot] = useState<string | null>(null)
  // Daftar tampilan: pesan disisipi pemisah hari ("Hari ini", "Kemarin", tanggal)
  // Pesan belum dibaca pertama saat dibuka (ditetapkan sekali): pembatas "N pesan belum dibaca" tampil di atasnya.
  const [batasBelum, setBatasBelum] = useState<{ id: string; n: number } | null>(null)
  const batasDitetapkan = useRef(false)
  useEffect(() => {
    if (batasDitetapkan.current || !belumAwal) return
    let sisa = belumAwal
    for (let i = daftar.length - 1; i >= 0; i--) {
      if (daftar[i].saya) continue
      if (--sisa === 0) { setBatasBelum({ id: daftar[i].id, n: belumAwal }); break }
      if (i === 0) setBatasBelum({ id: daftar[0].id, n: belumAwal })
    }
    batasDitetapkan.current = true
  }, [belumAwal, daftar])
  const baris = useMemo(() => {
    const r: Baris[] = []
    // pesan senyap yang sudah musnah tetap tampil sebagai jejak huruf acak (hanya isi aslinya yang dihapus)
    const tampil = daftar
    tampil.forEach((p, i) => {
      if (i === 0 || !sehari(tampil[i - 1].waktu, p.waktu)) r.push({ t: 'hari', id: 'h' + p.id, label: labelHari(p.waktu) })
      if (batasBelum?.id === p.id) r.push({ t: 'belum', id: 'belum', n: batasBelum.n })
      r.push({ t: 'pesan', p })
    })
    return r
  }, [daftar, batasBelum])
  // ── Gulir: saat dibuka menuju pesan belum dibaca pertama atau paling bawah; setelah itu hanya ikut ke bawah
  // bila sedang di dekat bawah atau pesan saya sendiri yang baru dikirim ──
  const menetap = useRef(true)
  const dekatBawah = useRef(true)
  const akhirTerlihat = useRef<string | null>(null)
  // daftar baru ditampilkan setelah posisi awalnya pas, supaya lompatan gulir tidak terlihat
  const [siap, setSiap] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => { menetap.current = false }, 1500)
    const cadangan = setTimeout(() => setSiap(true), 450)
    return () => { clearTimeout(t); clearTimeout(cadangan) }
  }, [])
  const gulirAwal = () => {
    const i = baris.findIndex(b => b.t === 'belum')
    if (i >= 0) daftarRef.current?.scrollToIndex({ index: i, animated: false, viewPosition: 0.05 })
    else daftarRef.current?.scrollToEnd({ animated: false })
  }
  const saatUkuranBerubah = () => {
    if (sorot) return
    const akhir = daftar[daftar.length - 1]
    const baruSaya = !!akhir && akhir.saya && akhir.id !== akhirTerlihat.current
    akhirTerlihat.current = akhir?.id ?? null
    if (menetap.current) {
      gulirAwal()
      if (!siap) requestAnimationFrame(() => requestAnimationFrame(() => setSiap(true)))
      return
    }
    if (dekatBawah.current || baruSaya) daftarRef.current?.scrollToEnd({ animated: true })
  }
  const lompat = (ref: string, dari: string) => {
    const i = baris.findIndex(b => b.t === 'pesan' && b.p.ref === ref && b.p.dari === dari)
    if (i < 0) { Alert.alert('Pesan asli tidak ditemukan', 'Mungkin sudah dihapus dari perangkat ini.'); return }
    daftarRef.current?.scrollToIndex({ index: i, animated: true, viewPosition: 0.4 })
    const id = (baris[i] as { p: Pesan }).p.id
    setSorot(id)
    setTimeout(() => setSorot(x => (x === id ? null : x)), 1600)
  }
  const [teks, setTeks] = useState('')
  const [kursor, setKursor] = useState(0)
  // ── Sebutan @: saran muncul saat mengetik @ di grup ──
  const sorotSebut = useMemo<SorotSebutan | undefined>(() => {
    if (!sebutan) return undefined
    const kenal = new Set<string>()
    for (const x of sebutan) { kenal.add(x.username); x.alias.forEach(a => kenal.add(a.alias)) }
    const sy = new Set(sebutanSaya ?? [])
    sy.forEach(u => kenal.add(u))
    aliasDikenal?.forEach(u => kenal.add(u))
    return { kenal, saya: sy }
  }, [sebutan, sebutanSaya, aliasDikenal])
  const kataSebut = useMemo(() => {
    if (!sebutan?.length) return null
    const m = /(?:^|\s)@([A-Za-z0-9._]*)$/.exec(teks.slice(0, Math.min(kursor, teks.length)))
    return m ? m[1].toLowerCase() : null
  }, [sebutan, teks, kursor])
  const saranSebut = useMemo(() => {
    if (kataSebut === null || !sebutan) return []
    const q = kataSebut
    const hasil: { kunci: string; kata: string; nama: string; urai: string; id: string }[] = []
    for (const x of sebutan) {
      for (const a of x.alias) if (a.alias.startsWith(q)) hasil.push({ kunci: `${x.id}:${a.alias}`, kata: a.alias, nama: x.nama, urai: `@${a.alias} · ${a.label}`, id: x.id })
      if (x.username.includes(q) || x.nama.toLowerCase().includes(q)) hasil.push({ kunci: `${x.id}:u`, kata: x.username, nama: x.nama, urai: `@${x.username}`, id: x.id })
    }
    return hasil.sort((a, b) => Number(!a.kata.startsWith(q)) - Number(!b.kata.startsWith(q)) || a.nama.localeCompare(b.nama)).slice(0, 6)
  }, [kataSebut, sebutan])
  const pakaiSebutan = (kata: string) => {
    const k = Math.min(kursor, teks.length)
    const depan = teks.slice(0, k).replace(/@([A-Za-z0-9._]*)$/, `@${kata} `)
    setTeks(depan + teks.slice(k).replace(/^\S*/, ''))
    setKursor(depan.length)
  }
  /** Mode aksara Batak: huruf Latin yang diketik dikirim sebagai aksara. */
  const [aksara, setAksara] = useState(false)
  /** Pesan beraksara yang sedang ditampilkan dalam bacaan Latin (dibuka lewat usap → Latin). */
  const [latin, setLatin] = useState<Set<string>>(() => new Set())
  const tukarLatin = (id: string) => setLatin(x => { const y = new Set(x); if (y.has(id)) y.delete(id); else y.add(id); return y })
  // Mode ubah pesan: isi kolom ketik dengan teks lama; batal mengosongkannya lagi
  useEffect(() => { if (sunting) { setTeks(buka(sunting.teks).teks); setEmoji(false) } }, [sunting?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const [emoji, setEmoji] = useState(false)
  const [terpilih, setTerpilih] = useState<Terpilih[]>([])
  const suntingBerlampiran = !!sunting && !!buka(sunting.teks).lampiran?.length
  const [progres, setProgres] = useState<string | null>(null)
  const [dibuka, setDibuka] = useState<Lampiran | null>(null)
  const [merekam, setMerekam] = useState(false)
  const kirimSuara = async (b: Terpilih) => {
    setMerekam(false)
    setProgres('Mengirim suara…')
    try {
      await kirimLampiran('', [b], () => {})
    } catch (e) {
      Alert.alert('Suara gagal dikirim', (e as Error).message || 'Periksa koneksi lalu coba lagi.')
    } finally {
      setProgres(null)
    }
  }

  const tambahBerkas = async (ambilPilihan: () => Promise<{ lolos: Terpilih[]; ditolak: string[] }>) => {
    try {
      const { lolos, ditolak } = await ambilPilihan()
      if (lolos.length) setTerpilih(x => [...x, ...lolos])
      if (ditolak.length) Alert.alert('Sebagian berkas tidak ditambahkan', ditolak.join(', '))
    } catch (e) {
      Alert.alert('Tidak dapat memilih berkas', (e as Error).message)
    }
  }
  const kirimSemua = async () => {
    const t = aksara ? keBatak(teks.trim()) : teks.trim()
    if (progres) return
    // mengosongkan pesan saat mengubah sama dengan menghapus: tidak diizinkan (keterangan lampiran boleh dikosongkan)
    if (sunting && simpanSunting) { if (!t && !suntingBerlampiran) return; setTeks(''); simpanSunting(sunting, t); return }
    if (!terpilih.length) { if (!t) return; setTeks(''); kirim(t).then(ok => { if (ok === false) setTeks(x => x || t) }); return }
    const berkas = terpilih
    setProgres(`Mengunggah 1 dari ${berkas.length}…`)
    try {
      await kirimLampiran(t, berkas, (n, total) => setProgres(`Mengunggah ${n} dari ${total}…`))
      setTeks('')
      setTerpilih([])
    } catch (e) {
      Alert.alert('Lampiran gagal dikirim', (e as Error).message || 'Periksa koneksi lalu coba lagi.')
    } finally {
      setProgres(null)
    }
  }
  // tombol besar menjadi mik saat kolom kosong (tidak saat menyunting atau mode senyap)
  const modeMik = !sunting && !senyap?.aktif && !progres && !teks.trim() && !terpilih.length
  const kosong = !teks.trim() && !terpilih.length && !suntingBerlampiran
  return (
    <KeyboardAvoidingView style={[s.root, gelap ? { backgroundColor: W.latar } : null]} behavior="padding">
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader, gelap ? { backgroundColor: W.header } : K ? { backgroundColor: K.header } : null]}>
        <TombolKembali onPress={kembali} />
        <Pressable style={[s.barisHeader, { flex: 1 }]} onPress={bukaInfo} disabled={!bukaInfo}>
          {avatar ?? (
            <View style={[s.avatar, grup && s.avatarGrup, { width: 36, height: 36 }]}>
              <Text style={s.avatarTeks}>{awalNama(judul)}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={s.judul} numberOfLines={1}>{judul}</Text>
            {gelap ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><IkonSenyap warna="#fff" ukuran={13} tebal={2.4} /><Text style={[s.subjudul, { color: '#fff', fontWeight: '800', letterSpacing: 0.4, flexShrink: 1 }]} numberOfLines={1}>MODE SENYAP{subjudul ? ` · ${subjudul}` : ''}</Text></View>
              : K ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                  <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 }}>
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 }}>KANTOR PUSAT</Text>
                  </View>
                  {subjudul ? <Text style={[s.subjudul, { marginTop: 0, flexShrink: 1 }]} numberOfLines={1}>{subjudul}</Text> : null}
                </View>
              )
              : subjudul ? <Text style={s.subjudul} numberOfLines={1}>{subjudul}</Text> : null}
          </View>
        </Pressable>
      </View>
      {/* Deretan kabar disembunyikan saat papan ketik terbuka, dan selama mode senyap (fokus pada percakapan). */}
      {papan || gelap ? null : bilahAtas}
      <View style={{ flex: 1, backgroundColor: gelap ? W.ruang : K ? K.latar : P.ruang }}>
        {gelap ? null : <HiasanLatar tema={temaAktif()} />}
        {gelap ? <TandaAirLatar teks={tandaAir} /> : null}
        {gelap ? (
          <View style={[s.sistem, { backgroundColor: '#11261F' }]}>
            <Text style={[s.sistemTeks, { color: W.aksen }]}>
              Mode senyap. Pesan tampil sebagai huruf acak dan baru terbaca setelah diketuk. Isi aslinya musnah dari HP setelah waktu baca habis (minimal 60 detik, lebih lama untuk pesan panjang), atau saat aplikasi ditinggalkan. Tidak bisa disalin, diteruskan, atau difavoritkan.
            </Text>
          </View>
        ) : K && kanal ? (
          <View style={s.sistem}>
            <Text style={s.sistemTeks}>
              {kanal.sayaPemohon
                ? `Anda sedang berbicara dengan kanal ${kanal.nama}, Kantor Pusat HKBP. Balasan dikirim atas nama kanal. Pembicaraan di kanal tidak dapat diteruskan maupun diubah.`
                : `Anda membalas atas nama kanal ${kanal.nama}. Pemohon hanya melihat nama kanal. Pembicaraan di kanal tidak dapat diteruskan maupun diubah.`}
            </Text>
          </View>
        ) : (
        <View style={s.sistem}>
          <Text style={s.sistemTeks}>
            🔒 Pesan dienkripsi ujung-ke-ujung. Tidak ada pihak di luar {grup ? 'grup' : 'percakapan'} ini, termasuk server, yang dapat membacanya.
            {DIAWASI_TANGKAPAN ? `
📸 Tangkapan layar percakapan ini akan diberitahukan kepada ${grup ? 'anggota grup' : 'lawan bicara'}.` : ''}
          </Text>
        </View>
        )}
        <FlatList
          ref={daftarRef}
          data={baris}
          refreshControl={tarik}
          keyExtractor={b => (b.t === 'pesan' ? b.p.id : b.id)}
          contentContainerStyle={{ padding: 8, gap: 4 }}
          onContentSizeChange={saatUkuranBerubah}
          onScroll={e => {
            const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent
            dekatBawah.current = contentSize.height - (contentOffset.y + layoutMeasurement.height) < 160
          }}
          scrollEventThrottle={100}
          onScrollBeginDrag={() => { menetap.current = false }}
          initialNumToRender={30}
          onScrollToIndexFailed={i => {
            // indeks belum terukur: gulir perkiraan dulu, lalu ulangi setelah baris-barisnya digambar
            daftarRef.current?.scrollToOffset({ offset: i.averageItemLength * i.index, animated: false })
            setTimeout(() => daftarRef.current?.scrollToIndex({ index: Math.min(i.index, baris.length - 1), animated: !menetap.current, viewPosition: menetap.current ? 0.05 : 0.4 }), 120)
          }}
          style={{ opacity: siap ? 1 : 0 }}
          windowSize={11}
          maxToRenderPerBatch={12}
          renderItem={({ item: b }) => {
            if (b.t === 'belum') {
              return (
                <View style={{ alignSelf: 'stretch', alignItems: 'center', backgroundColor: gelap ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.75)', paddingVertical: 5, marginVertical: 6 }}>
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: gelap ? W.aksen : P.aksenTua }}>{b.n} pesan belum dibaca</Text>
                </View>
              )
            }
            if (b.t === 'hari') {
              return (
                <View style={{ alignSelf: 'center', backgroundColor: gelap ? '#1A1F25' : permukaan().label, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 4, marginVertical: 6 }}>
                  <Text style={{ fontSize: 12, color: gelap ? W.redup : permukaan().teksPudar, fontWeight: '600' }}>{b.label}</Text>
                </View>
              )
            }
            const item = b.p
            if (adalahTangkapan(item.teks) && !item.dihapus) {
              const siapa = item.saya ? 'Anda' : (namaPengirim?.(item.dari) ?? judul)
              return (
                <View style={{ alignSelf: 'center', backgroundColor: '#FFF3D6', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, marginVertical: 4, maxWidth: '90%' }}>
                  <Text style={{ fontSize: 12.5, color: '#7A5A00', textAlign: 'center' }}>📸 {siapa} mengambil tangkapan layar percakapan ini</Text>
                </View>
              )
            }
            if (adalahPenandaSenyap(item.teks) && !item.dihapus) {
              const siapa = item.saya ? 'Anda' : (namaPengirim?.(item.dari) ?? judul)
              const nyala = item.teks === ISI_SENYAP_NYALA
              return (
                <View style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: nyala ? '#11261F' : gelap ? '#1A1F25' : '#E3E8EE', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, marginVertical: 4, maxWidth: '90%' }}>
                  <IkonSenyap warna={nyala ? W.aksen : gelap ? W.redup : '#54656f'} ukuran={14} tebal={2.2} />
                  <Text style={{ fontSize: 12.5, color: nyala ? W.aksen : gelap ? W.redup : permukaan().teksPudar, textAlign: 'center' }}>{siapa} {nyala ? 'menyalakan' : 'mematikan'} mode senyap · {jam(item.waktu)}</Text>
                </View>
              )
            }
            const k = buka(item.teks)
            const p = item.senyap ? undefined : k.pratinjau
            const sy = !!item.senyap && !item.dihapus
            const tahap = keadaanKirim(item)
            const gelembung = (
              <Pressable
                style={[s.gelembung, item.saya ? s.keluar : s.masuk, gelap ? { backgroundColor: item.saya ? W.keluar : W.masuk } : null, tahap ? { opacity: 0.82 } : null, sorot === item.id ? { backgroundColor: '#FFF3B0' } : null]}
                onLongPress={tekanLama && !item.dihapus ? () => tekanLama(item) : undefined}
                onPress={item.saya && item.status === 'gagal' && !item.gagalJaringan && kirimUlang ? () => Alert.alert('Pesan belum terkirim', 'Kirim ulang pesan ini?', [
                  { text: 'Batal', style: 'cancel' },
                  { text: 'Kirim ulang', onPress: () => kirimUlang(item) },
                ]) : sy && !item.musnah && item.halaman && k.lampiran?.[0] ? async () => {
                  // dokumen senyap: buka (biometrik) lalu langsung tampil di pembaca terkunci
                  if (item.dibukaPada == null) { if (!bukaSenyap || (await bukaSenyap(item)) === false) return }
                  setDokSenyap({ id: item.id, l: k.lampiran![0] })
                } : sy && !item.musnah && item.dibukaPada == null && bukaSenyap ? () => { bukaSenyap(item) } : undefined}
              >
                {grup && !item.saya && namaPengirim ? <Text style={[s.pengirim, gelap ? { color: W.aksen } : null]}>{namaPengirim(item.dari)}</Text> : null}
                {item.dihapus ? (
                  <Text style={[s.dihapusTeks, gelap ? { color: W.redup } : null]}>🚫 Pesan ini dihapus</Text>
                ) : sy ? (
                  <IsiSenyap p={item} teks={k.teks} tandaAir={tandaAir ?? ''} />
                ) : (
                  <>
                    {k.diteruskan ? <Text style={{ fontSize: 11.5, fontStyle: 'italic', color: '#667781', marginBottom: 2 }}>↪ Diteruskan{k.asal ? ` dari ${k.asal.n}` : ''}</Text> : null}
                    {k.balas ? (
                      <Pressable
                        onPress={() => lompat(k.balas!.r, k.balas!.d)}
                        style={{ backgroundColor: 'rgba(0,0,0,0.06)', borderLeftWidth: 4, borderLeftColor: P.aksen, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5, marginBottom: 4, minWidth: 140 }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '700', color: P.aksen }} numberOfLines={1}>{namaBalas ? namaBalas(k.balas.d) : 'Pesan'}</Text>
                        <Text style={{ fontSize: 13, color: permukaan().teksPudar }} numberOfLines={2}>{k.balas.c || 'Pesan'}</Text>
                      </Pressable>
                    ) : null}
                    {p ? (
                      <Pressable style={s.kartuTautan} onPress={() => Linking.openURL(p.url).catch(() => {})}>
                        {p.gambar ? <Image source={{ uri: p.gambar }} style={s.kartuGambar} resizeMode="cover" /> : null}
                        <View style={s.kartuIsi}>
                          <Text style={s.kartuJudul} numberOfLines={2}>{p.judul}</Text>
                          {p.deskripsi ? <Text style={s.kartuDeskripsi} numberOfLines={3}>{p.deskripsi}</Text> : null}
                          {p.situs ? <Text style={s.kartuSitus} numberOfLines={1}>{p.situs}</Text> : null}
                        </View>
                      </Pressable>
                    ) : null}
                    {k.lampiran?.length ? <IsiLampiran daftar={k.lampiran} buka={setDibuka} ambil={ambil} tekanLama={tekanLama ? () => tekanLama(item) : undefined} /> : null}
                    {k.teks ? (() => {
                      const tampil = latin.has(item.id) ? keLatin(k.teks) : k.teks
                      return <Text style={[s.isi, gelap ? { color: W.teks } : null, k.lampiran?.length ? { marginTop: 4 } : null, gayaAksara(tampil)]}><TeksBertautan teks={tampil} sorot={sorotSebut} /></Text>
                    })() : null}
                    {latin.has(item.id) ? <Text style={{ fontSize: 11, color: '#667781', marginTop: 2 }}>Bacaan Latin · usap untuk kembali ke aksara</Text> : null}
                  </>
                )}
                {!item.dihapus && item.reaksi && Object.keys(item.reaksi).length ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                    {Object.entries(Object.values(item.reaksi).reduce<Record<string, number>>((a, e) => ({ ...a, [e]: (a[e] ?? 0) + 1 }), {})).map(([e, n]) => (
                      <View key={e} style={{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 12, backgroundColor: saya && item.reaksi![saya] === e ? '#CFE3F8' : 'rgba(0,0,0,0.07)' }}>
                        <Text style={{ fontSize: 14 }}>{e}</Text>
                        {n > 1 ? <Text style={{ fontSize: 12, color: permukaan().teksPudar, fontWeight: '600' }}>{n}</Text> : null}
                      </View>
                    ))}
                  </View>
                ) : null}
                {tahap ? (
                  // Belum sampai server: jam + putaran "mengirim…" (atau jam "menunggu jaringan") supaya jelas sedang diproses
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-end', marginTop: 2 }}>
                    <Text style={[s.meta, { marginTop: 0 }, gelap ? { color: W.redup } : null]}>{item.favorit ? '★ ' : ''}{item.diubah ? 'diubah · ' : ''}{jam(item.waktu)}</Text>
                    <TandaKirim keadaan={tahap} />
                  </View>
                ) : (
                  <Text style={[s.meta, gelap ? { color: W.redup } : null]}>
                    {item.favorit ? '★ ' : ''}{item.diubah ? 'diubah · ' : ''}{jam(item.waktu)}
                    {item.saya ? (item.status === 'gagal' ? '  ⚠ ketuk untuk kirim ulang' : '  ') : ''}
                    {item.saya && item.status !== 'gagal' ? <Centang p={item} total={jumlahPenerima} /> : null}
                  </Text>
                )}
              </Pressable>
            )
            // Foto kecil si pengirim di sisi kiri gelembung masuk
            const isiBaris = item.saya || !fotoPengirim ? gelembung : (
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, alignSelf: 'flex-start', maxWidth: '92%' }}>
                {fotoPengirim(item.dari)}
                {gelembung}
              </View>
            )
            // Pesan senyap tidak bisa dibalas, diteruskan, diubah, atau difavoritkan (hapus tetap lewat tekan lama).
            if (!geser || sy || item.dihapus || item.status === 'gagal' || item.status === 'mengirim') return isiBaris
            return (
              <GeserPesan
                latar={gelap ? W.ruang : K ? K.latar : P.ruang}
                balas={geser.balas && item.ref ? () => geser.balas!(item) : undefined}
                aksi={[
                  ...(adaAksara(item.teks) ? [{ label: latin.has(item.id) ? 'Aksara' : 'Latin', warna: '#0B4F8A', aksi: () => tukarLatin(item.id) }] : []),
                  ...(geser.ubah && item.saya && item.ref && Date.now() - item.waktu < 24 * 3600_000 ? [{ label: 'Ubah', warna: '#2E7D32', aksi: () => geser.ubah!(item) }] : []),
                  ...(geser.teruskan ? [{ label: 'Teruskan', warna: '#1976D2', aksi: () => geser.teruskan!(item) }] : []),
                  { label: item.favorit ? 'Lepas' : 'Favorit', warna: '#F5A623', aksi: () => geser.favorit(item) },
                  { label: 'Hapus', warna: '#E53935', aksi: () => geser.hapus(item) },
                ]}
              >
                {isiBaris}
              </GeserPesan>
            )
          }}
        />
      </View>
      {bilahIzin ? bilahIzin : merekam ? <BilahRekam kirim={kirimSuara} batal={() => setMerekam(false)} bawah={papan ? 8 : Math.max(insets.bottom, 8) + 2} /> : <>
      {emoji ? (
        <View style={{ height: 230, backgroundColor: permukaan().kartu, borderTopWidth: 0.5, borderTopColor: permukaan().garis }}>
          <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', padding: 6 }} keyboardShouldPersistTaps="always">
            {EMOJI.map((e, n) => (
              <Pressable key={n} style={{ width: '12.5%', alignItems: 'center', paddingVertical: 6 }} onPress={() => setTeks(x => x + e)}>
                <Text style={{ fontSize: 26 }}>{e}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
      {terpilih.length ? (
        <View style={{ backgroundColor: permukaan().kartu, borderTopWidth: 0.5, borderTopColor: permukaan().garis, paddingVertical: 8 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 10 }}>
            {terpilih.map((b, n) => (
              <View key={b.uri + n} style={{ width: 76 }}>
                <View style={{ width: 76, height: 76, borderRadius: 8, backgroundColor: '#DDE3E6', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                  {b.mime.startsWith('image/') ? <Image source={{ uri: b.uri }} style={{ width: 76, height: 76 }} /> : <Text style={{ fontSize: 28 }}>{b.mime.startsWith('video/') ? '🎥' : '📄'}</Text>}
                </View>
                <Text numberOfLines={1} style={{ fontSize: 10, color: '#667781', marginTop: 2 }}>{ukuranTeks(b.ukuran)}</Text>
                {!progres ? (
                  <Pressable onPress={() => setTerpilih(x => x.filter((_, i) => i !== n))} hitSlop={8} style={{ position: 'absolute', top: -4, right: -4, width: 22, height: 22, borderRadius: 11, backgroundColor: '#111B21', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: '#fff', fontSize: 12 }}>✕</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </ScrollView>
          <Text style={{ fontSize: 12, color: '#667781', paddingHorizontal: 12, marginTop: 4 }}>
            {progres ?? `${terpilih.length} berkas dipilih · tambahkan keterangan (opsional) lalu kirim`}
          </Text>
        </View>
      ) : null}
      {sunting ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: permukaan().kartu, paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: 0.5, borderTopColor: '#E3E6E8' }}>
          <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: '#2E7D32' }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#2E7D32' }}>Mengubah pesan</Text>
            {!teks.trim() && !suntingBerlampiran
              ? <Text style={{ fontSize: 13, color: '#E53935' }} numberOfLines={2}>Isi pesan tidak boleh kosong. Pesan yang sudah terkirim tidak dapat dihapus.</Text>
              : <Text style={{ fontSize: 13.5, color: permukaan().teksPudar }} numberOfLines={1}>{ringkas(sunting.teks) || 'Pesan'}</Text>}
          </View>
          <Pressable onPress={() => { setTeks(''); batalSunting?.() }} hitSlop={10} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#EEF0F1', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#667781', fontSize: 14 }}>✕</Text>
          </Pressable>
        </View>
      ) : null}
      {balasan ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: permukaan().kartu, paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: 0.5, borderTopColor: '#E3E6E8' }}>
          <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: P.aksen }} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: P.aksen }} numberOfLines={1}>Membalas {namaBalas ? namaBalas(balasan.dari) : ''}</Text>
            <Text style={{ fontSize: 13.5, color: permukaan().teksPudar }} numberOfLines={1}>{ringkas(balasan.teks) || 'Pesan'}</Text>
          </View>
          <Pressable onPress={batalBalas} hitSlop={10} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#EEF0F1', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#667781', fontSize: 14 }}>✕</Text>
          </Pressable>
        </View>
      ) : null}
      {aksara && !sunting ? <PratinjauAksara teks={teks} /> : null}
      {saranSebut.length ? (
        <View style={{ backgroundColor: gelap ? W.bilah : permukaan().kartu, borderTopWidth: 1, borderTopColor: gelap ? 'rgba(255,255,255,0.08)' : permukaan().garis, maxHeight: 260 }}>
          <ScrollView keyboardShouldPersistTaps="always">
            {saranSebut.map(x => (
              <Pressable key={x.kunci} onPress={() => pakaiSebutan(x.kata)}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: pressed ? (gelap ? 'rgba(255,255,255,0.06)' : permukaan().kartuTekan) : 'transparent' })}>
                {fotoPengirim ? fotoPengirim(x.id) : null}
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '600', color: gelap ? W.teks : permukaan().teks }} numberOfLines={1}>{x.nama}</Text>
                  <Text style={{ fontSize: 12.5, color: gelap ? W.redup : permukaan().teksPudar }} numberOfLines={1}>{x.urai}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}
      <View style={{ backgroundColor: gelap ? W.bilah : K ? K.bilah : P.bilahKetik, borderTopWidth: K ? 1 : 0, borderTopColor: K?.garis, paddingTop: 8, paddingBottom: papan ? 4 : Math.max(insets.bottom, 6), gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 8 }}>
          <View style={{ flex: 1, backgroundColor: gelap ? W.kolom : permukaan().kartu, borderRadius: 24, paddingHorizontal: 14, minHeight: 48, justifyContent: 'center', elevation: 1 }}>
            <TextInput
              style={{ fontSize: 16.5, color: gelap ? W.teks : permukaan().teks, paddingVertical: 12, minHeight: 48, maxHeight: 170, textAlignVertical: 'center' }}
              value={teks} onChangeText={setTeks} onFocus={() => setEmoji(false)}
              onSelectionChange={e => setKursor(e.nativeEvent.selection.end)}
              placeholder={aksara ? 'Ketik huruf Latin…' : senyap?.aktif ? 'Pesan senyap' : kanal ? (kanal.sayaPemohon ? `Pesan ke kanal ${kanal.nama}` : `Balas atas nama ${kanal.nama}`) : 'Ketik pesan'} placeholderTextColor="#8696A0" multiline
            />
          </View>
          {/* Satu tombol besar: kirim bila ada isi, mik bila kosong. Mik tidak lagi berada tepat di bawah tombol kirim. */}
          <Pressable
            accessibilityLabel={modeMik ? 'Rekam pesan suara' : sunting ? 'Simpan perubahan' : 'Kirim'}
            disabled={!!progres || (!modeMik && kosong)}
            style={[{ width: 48, height: 48, borderRadius: 24, backgroundColor: dasarAlat, alignItems: 'center', justifyContent: 'center', elevation: 3, shadowColor: dasarAlat, shadowOpacity: 0.4, shadowRadius: 6, shadowOffset: { width: 0, height: 3 } }, progres || (!modeMik && kosong) ? { opacity: 0.45 } : null]}
            onPress={() => {
              if (modeMik) {
                // ketukan kedua tak sengaja sesaat setelah mengirim tidak langsung merekam
                if (Date.now() - terakhirKirim.current < 1200) return
                Keyboard.dismiss(); setEmoji(false); setMerekam(true)
                return
              }
              terakhirKirim.current = Date.now()
              kirimSemua()
            }}
          >
            {progres ? <ActivityIndicator color="#fff" /> : modeMik ? <IkonMik ukuran={23} /> : (sunting ? <IkonCentang ukuran={24} /> : <View style={{ marginLeft: -2, marginTop: 2 }}><IkonKirim ukuran={23} dasar={dasarAlat} /></View>)}
          </Pressable>
        </View>
        {/* Bilah alat sejajar tepat di atas papan ketik: emoji, aksara Batak, foto/video, dokumen, mode senyap */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingLeft: 6, paddingRight: 62, height: 44 }}>
          <TombolAlat dasar={dasarAlat} label={emoji ? 'Papan ketik' : 'Emoji'} onPress={() => { Keyboard.dismiss(); setEmoji(v => !v) }}>
            {emoji ? <IkonPapanKetik ukuran={21} /> : <IkonSenyum ukuran={21} />}
          </TombolAlat>
          {!sunting ? <TombolAksara aktif={aksara} ubah={() => setAksara(v => !v)} ukuran={38} dasar={dasarAlat} /> : null}
          {!sunting && !senyap?.aktif ? (
            <TombolAlat dasar={dasarAlat} label="Foto atau video" disabled={!!progres} onPress={() => tambahBerkas(() => pilihFotoVideo(terpilih.length))}>
              <IkonKamera ukuran={20} />
            </TombolAlat>
          ) : null}
          {!sunting && senyap?.aktif ? (
            <TombolAlat dasar={dasarAlat} label="Dokumen senyap (PDF)" disabled={!!progres} onPress={() => tambahBerkas(() => pilihDokumen(terpilih.length, true))}>
              <IkonKlip ukuran={20} />
            </TombolAlat>
          ) : null}
          {!sunting && !senyap?.aktif ? (
            <TombolAlat dasar={dasarAlat} label="Dokumen" disabled={!!progres} onPress={() => tambahBerkas(() => pilihDokumen(terpilih.length))}>
              <IkonKlip ukuran={20} />
            </TombolAlat>
          ) : null}
          {!sunting && senyap?.ubah ? (
            <TombolAlat dasar={dasarAlat} cincin={senyap.aktif ? W.aksen : undefined} label={senyap.aktif ? 'Matikan mode senyap' : 'Nyalakan mode senyap'} disabled={!!progres} onPress={senyap.ubah}>
              <IkonSenyap warna={senyap.aktif ? W.aksen : '#fff'} ukuran={20} />
            </TombolAlat>
          ) : null}
        </View>
      </View>
      </>}
      {dibuka ? <Penampil l={dibuka} ambil={ambil} tutup={() => setDibuka(null)} /> : null}
      {dokSenyap ? <PembacaSenyap p={daftar.find(x => x.id === dokSenyap.id)} l={dokSenyap.l} ambil={ambil} tutup={() => setDokSenyap(null)} /> : null}
    </KeyboardAvoidingView>
  )
}

/** Pembaca dokumen senyap untuk satu pesan: tertutup sendiri saat pesan dimusnahkan atau waktunya habis. */
function PembacaSenyap({ p, l, ambil, tutup }: { p?: Pesan; l: Lampiran; ambil: (l: Lampiran) => Promise<string>; tutup: () => void }) {
  const sisa = useSisa(p ?? ({ teks: '' } as Pesan))
  const habis = !p || p.musnah || !sedangTerbuka(p) || sisa === 0
  useEffect(() => { if (habis) tutup() }, [habis])
  if (habis) return null
  return <PenampilSenyap l={l} ambil={ambil} sisa={lamaBaca(sisa ?? 0)} tutup={tutup} />
}

/**
 * Tanda air di latar mode senyap: nama pembaca + "MODE SENYAP" berulang miring di seluruh layar, agar foto layar
 * dari HP lain dapat ditelusuri dan mode senyap tidak tertukar dengan tema gelap biasa.
 */
function TandaAirLatar({ teks }: { teks?: string }) {
  const baris = `${teks ? `${teks} · ` : ''}MODE SENYAP`
  const isi = `${baris}     ${baris}     ${baris}`
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -120, right: -120, top: -60, bottom: -60, justifyContent: 'space-between', transform: [{ rotate: '-24deg' }], overflow: 'hidden' }}>
      {Array.from({ length: 16 }, (_, i) => (
        <Text key={i} numberOfLines={1} style={{ fontSize: 13, fontWeight: '800', letterSpacing: 1.2, color: i % 2 ? 'rgba(213,0,0,0.10)' : 'rgba(255,255,255,0.06)', marginLeft: i % 2 ? 60 : 0 }}>{isi}</Text>
      ))}
    </View>
  )
}
