import { StatusBar } from 'expo-status-bar'
import * as DocumentPicker from 'expo-document-picker'
import * as ImagePicker from 'expo-image-picker'
import * as Sharing from 'expo-sharing'
import { VideoView, useVideoPlayer } from 'expo-video'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Alert, Dimensions, FlatList, Image, PanResponder, Platform, Pressable, StyleSheet, Text, ToastAndroid, View } from 'react-native'
import Signal from '../modules/signal-protocol/src'
import { adalahAudio, adalahFoto, adalahVideo, type Lampiran } from './konten'
import { PemutarSuara } from './suara'
import { TombolKembali } from './ui'
import { labelSaya, siapkanSalinan } from './jejak'
import { warna as permukaan } from './gaya'

/** Pesan singkat: toast di Android, peringatan sederhana di iOS (iOS tidak punya toast). */
const kabar = (pesan: string, lama = false) => {
  if (Platform.OS === 'android') ToastAndroid.show(pesan, lama ? ToastAndroid.LONG : ToastAndroid.SHORT)
  else Alert.alert(pesan)
}

/** Lembar Bagikan sistem. Di iOS berkas disalin dulu dengan nama aslinya agar "Simpan ke File" tidak memakai id blob. */
async function bagikanBerkas(uri: string, l: Lampiran) {
  if (!(await Sharing.isAvailableAsync())) return
  let u = uri
  if (Platform.OS === 'ios' && Signal.salinDenganNama) {
    try { u = 'file://' + encodeURI(await Signal.salinDenganNama(uri, l.n)) } catch { /* pakai berkas asli */ }
  }
  await Sharing.shareAsync(u, { mimeType: l.m, dialogTitle: l.n })
}

export const MAKS_BERKAS_PER_PESAN = 10
const MAKS_BYTE_BIASA = 25 * 1024 * 1024
const MAKS_BYTE_VIDEO = 64 * 1024 * 1024

/** Berkas yang dipilih pengguna dan belum diunggah. */
export type Terpilih = { uri: string; nama: string; mime: string; ukuran: number; durasi?: number }

export const ukuranTeks = (b: number) =>
  b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`

const batas = (mime: string) => (mime.startsWith('video/') ? MAKS_BYTE_VIDEO : MAKS_BYTE_BIASA)

/** Memeriksa berkas pilihan; mengembalikan yang lolos dan daftar alasan penolakan. */
export function saring(berkas: Terpilih[], sudah: number): { lolos: Terpilih[]; ditolak: string[] } {
  const lolos: Terpilih[] = []
  const ditolak: string[] = []
  for (const b of berkas) {
    if (sudah + lolos.length >= MAKS_BERKAS_PER_PESAN) { ditolak.push(`${b.nama}: maksimal ${MAKS_BERKAS_PER_PESAN} berkas per pesan`); continue }
    if (!b.ukuran) { ditolak.push(`${b.nama}: berkas kosong`); continue }
    if (b.ukuran > batas(b.mime)) { ditolak.push(`${b.nama}: melebihi ${b.mime.startsWith('video/') ? '64' : '25'} MB`); continue }
    lolos.push(b)
  }
  return { lolos, ditolak }
}

export async function pilihFotoVideo(sudah: number): Promise<{ lolos: Terpilih[]; ditolak: string[] }> {
  const sisa = MAKS_BERKAS_PER_PESAN - sudah
  if (sisa <= 0) return { lolos: [], ditolak: [`Maksimal ${MAKS_BERKAS_PER_PESAN} berkas per pesan`] }
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images', 'videos'],
    allowsMultipleSelection: true,
    selectionLimit: sisa,
    quality: 0.85,
  })
  if (r.canceled) return { lolos: [], ditolak: [] }
  return saring(
    r.assets.map(a => {
      const mime = a.mimeType ?? (a.type === 'video' ? 'video/mp4' : 'image/jpeg')
      return { uri: a.uri, nama: a.fileName ?? `${a.type === 'video' ? 'video' : 'foto'}-${Date.now()}`, mime, ukuran: a.fileSize ?? Signal.ukuranBerkas(a.uri) }
    }),
    sudah,
  )
}

export async function pilihDokumen(sudah: number, hanyaPdf = false): Promise<{ lolos: Terpilih[]; ditolak: string[] }> {
  if (sudah >= MAKS_BERKAS_PER_PESAN) return { lolos: [], ditolak: [`Maksimal ${MAKS_BERKAS_PER_PESAN} berkas per pesan`] }
  const r = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true, type: hanyaPdf ? 'application/pdf' : '*/*' })
  if (r.canceled) return { lolos: [], ditolak: [] }
  return saring(
    r.assets.map(a => ({ uri: a.uri, nama: a.name, mime: a.mimeType ?? 'application/octet-stream', ukuran: a.size ?? Signal.ukuranBerkas(a.uri) })),
    sudah,
  )
}

/** Mengenkripsi dan mengunggah semua berkas (berurutan agar memori hemat); mengembalikan lampiran untuk dimasukkan ke pesan. */
export async function unggahSemua(
  unggah: (uri: string) => Promise<{ id: string; kunci: string; iv: string; ukuran: number }>,
  berkas: Terpilih[],
  progres: (n: number, total: number) => void,
): Promise<Lampiran[]> {
  const hasil: Lampiran[] = []
  for (let i = 0; i < berkas.length; i++) {
    progres(i + 1, berkas.length)
    let b = berkas[i]
    // HEIC/HEIF diubah ke JPEG supaya terbuka di semua perangkat; bila gagal, kirim apa adanya
    if (/^image\/hei[cf]/i.test(b.mime) || /\.hei[cf]$/i.test(b.nama)) {
      try {
        const jpeg = await Signal.keJpeg(b.uri)
        if (jpeg) b = { ...b, uri: jpeg, mime: 'image/jpeg', nama: b.nama.replace(/\.hei[cf]$/i, '') + '.jpg', ukuran: Signal.ukuranBerkas(jpeg) }
      } catch { /* build lama tanpa fungsi ini */ }
    }
    const media = b.mime.startsWith('image/') || b.mime.startsWith('video/')
    const th = media ? await Signal.thumbnail(b.uri, b.mime.startsWith('video/'), 200).catch(() => null) : null
    const u = await unggah(b.uri)
    hasil.push({ id: u.id, k: u.kunci, iv: u.iv, n: b.nama, m: b.mime, u: b.ukuran, ...(th ? { th } : {}), ...(b.durasi ? { d: b.durasi } : {}) })
  }
  return hasil
}

const ikonBerkas = (l: Lampiran) => (adalahVideo(l) ? '🎥' : adalahFoto(l) ? '🖼️' : '📄')

/**
 * Foto yang sudah diunduh & didekripsi (id lampiran → berkas lokal). Disimpan di brankas agar setelah aplikasi
 * dibuka ulang gelembung tetap menampilkan foto utuh, bukan thumbnail kecil dari pengirim.
 */
const unduhan = new Map<string, string>()
const pendengarUnduhan = new Set<() => void>()
let muatUnduhanJalan: Promise<void> | null = null
const MAKS_CATATAN_UNDUHAN = 500
function muatUnduhan() {
  muatUnduhanJalan ??= Signal.baca('unduhan')
    .then(t => {
      if (!t) return
      for (const [k, v] of Object.entries(JSON.parse(t) as Record<string, string>)) if (!unduhan.has(k)) unduhan.set(k, v)
      pendengarUnduhan.forEach(f => f())
    })
    .catch(() => {})
  return muatUnduhanJalan
}
/** Dipanggil penampil setelah foto selesai diunduh: gelembung yang memuat foto ini langsung berganti ke foto utuh. */
export function catatUnduhan(id: string, uri: string) {
  unduhan.delete(id)
  unduhan.set(id, uri)
  while (unduhan.size > MAKS_CATATAN_UNDUHAN) unduhan.delete(unduhan.keys().next().value as string)
  Signal.simpan('unduhan', JSON.stringify(Object.fromEntries(unduhan))).catch(() => {})
  pendengarUnduhan.forEach(f => f())
}
function useUnduhan(id: string) {
  const [, setV] = useState(0)
  useEffect(() => {
    const f = () => setV(x => x + 1)
    pendengarUnduhan.add(f)
    muatUnduhan()
    return () => { pendengarUnduhan.delete(f) }
  }, [])
  return unduhan.get(id)
}

/** Petak thumbnail satu lampiran media (foto/video). */
export function PetakMedia({ l, ukuran, onPress, onLongPress }: { l: Lampiran; ukuran: number; onPress: () => void; onLongPress?: () => void }) {
  const lokal = useUnduhan(l.id)
  const [rusak, setRusak] = useState(false) // berkas lokal sudah terhapus (mis. cache dibersihkan) → kembali ke thumbnail
  const utuh = adalahFoto(l) && lokal && !rusak ? lokal : null
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} style={{ width: ukuran, height: ukuran, backgroundColor: '#CFD8DC', borderRadius: 6, overflow: 'hidden' }}>
      {utuh ? <Image source={{ uri: utuh }} style={{ width: ukuran, height: ukuran }} resizeMode="cover" resizeMethod="resize" onError={() => setRusak(true)} />
        : l.th ? <Image source={{ uri: l.th }} style={{ width: ukuran, height: ukuran }} resizeMode="cover" /> : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 30 }}>{ikonBerkas(l)}</Text></View>
      )}
      {adalahVideo(l) ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#0009', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontSize: 18 }}>▶</Text>
          </View>
        </View>
      ) : null}
    </Pressable>
  )
}

/** Isi lampiran di dalam gelembung: grid thumbnail untuk foto/video, baris untuk dokumen. */
export function IsiLampiran({ daftar, buka, tekanLama, ambil }: { daftar: Lampiran[]; buka: (l: Lampiran) => void; tekanLama?: () => void; ambil?: (l: Lampiran) => Promise<string> }) {
  const media = daftar.filter(l => adalahFoto(l) || adalahVideo(l))
  const suara = ambil ? daftar.filter(adalahAudio) : []
  const dokumen = daftar.filter(l => !(adalahFoto(l) || adalahVideo(l)) && !suara.includes(l))
  const sisi = media.length === 1 ? 230 : 112
  return (
    <View style={{ gap: 4 }}>
      {media.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3, width: media.length === 1 ? 230 : 227 }}>
          {media.map(l => <PetakMedia key={l.id} l={l} ukuran={sisi} onPress={() => buka(l)} onLongPress={tekanLama} />)}
        </View>
      ) : null}
      {suara.map(l => <PemutarSuara key={l.id} l={l} ambil={ambil!} tekanLama={tekanLama} />)}
      {dokumen.map(l => (
        <Pressable key={l.id} onPress={() => buka(l)} onLongPress={tekanLama} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#0000000D', borderRadius: 8, padding: 10, width: 230 }}>
          <Text style={{ fontSize: 26 }}>📄</Text>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontSize: 14, color: permukaan().teks, fontWeight: '500' }}>{l.n}</Text>
            <Text style={{ fontSize: 12, color: '#667781' }}>{ukuranTeks(l.u)}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  )
}

/** Tanda air samar berulang (nama · nomor pembaca) di atas penampil, agar foto layar dari HP lain bisa ditelusuri. */
function TandaAirLayar({ teks }: { teks: string }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden', justifyContent: 'space-around' }]}>
      {Array.from({ length: 9 }, (_, i) => (
        <Text key={i} numberOfLines={1} style={{ color: 'rgba(255,255,255,0.13)', fontSize: 15, fontWeight: '700', width: '220%', marginLeft: i % 2 ? '-40%' : '-70%', transform: [{ rotate: '-28deg' }] }}>
          {`${teks}      ${teks}      ${teks}`}
        </Text>
      ))}
    </View>
  )
}

const jarak = (t: readonly { pageX: number; pageY: number }[]) => Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY)

/** Gambar yang bisa diperbesar: cubit dua jari, geser saat diperbesar, ketuk dua kali untuk zoom/kembali. */
function GambarZoom({ uri }: { uri: string }) {
  const [tf, setTf] = useState({ s: 1, x: 0, y: 0 })
  const keadaan = useRef({ s: 1, x: 0, y: 0, awalJarak: 0, awalS: 1, awalX: 0, awalY: 0, ketukTerakhir: 0 })
  const terapkan = (s: number, x: number, y: number) => {
    const k = keadaan.current
    const bs = Math.min(5, Math.max(1, s))
    k.s = bs
    k.x = bs === 1 ? 0 : x
    k.y = bs === 1 ? 0 : y
    setTf({ s: k.s, x: k.x, y: k.y })
  }
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: e => {
        const k = keadaan.current
        k.awalJarak = 0
        k.awalS = k.s
        k.awalX = k.x
        k.awalY = k.y
        const t = e.nativeEvent.touches
        if (t.length === 1) {
          const sekarang = Date.now()
          if (sekarang - k.ketukTerakhir < 280) {
            if (k.s > 1) terapkan(1, 0, 0)
            else terapkan(2.5, 0, 0)
            k.ketukTerakhir = 0
          } else k.ketukTerakhir = sekarang
        }
      },
      onPanResponderMove: (e, g) => {
        const k = keadaan.current
        const t = e.nativeEvent.touches
        if (t.length >= 2) {
          const d = jarak(t)
          if (!k.awalJarak) { k.awalJarak = d; k.awalS = k.s; k.awalX = k.x; k.awalY = k.y; return }
          terapkan(k.awalS * (d / k.awalJarak), k.x, k.y)
        } else if (k.s > 1 && !k.awalJarak) {
          terapkan(k.s, k.awalX + g.dx, k.awalY + g.dy)
        }
      },
    }),
  ).current
  return (
    <View style={{ flex: 1 }} {...pan.panHandlers}>
      <Image source={{ uri }} style={{ flex: 1, transform: [{ translateX: tf.x }, { translateY: tf.y }, { scale: tf.s }] }} resizeMode="contain" />
    </View>
  )
}

/** Pembaca PDF internal (PdfRenderer bawaan Android): halaman dirender per layar lewat daftar. */
export function HalamanPdf({ uri, catat }: { uri: string; catat?: (jalur: string) => void }) {
  const [jumlah, setJumlah] = useState<number | null>(null)
  const lebar = Dimensions.get('window').width
  useEffect(() => { Signal.pdfJumlah(uri).then(setJumlah).catch(() => setJumlah(0)) }, [uri])
  if (jumlah === null) return <ActivityIndicator color="#fff" size="large" />
  if (!jumlah) return <Text style={{ color: '#fff', textAlign: 'center', padding: 24 }}>PDF tidak dapat dibuka. Gunakan tombol Unduh lalu buka dengan aplikasi PDF.</Text>
  return (
    <FlatList
      data={Array.from({ length: jumlah }, (_, i) => i)}
      keyExtractor={i => String(i)}
      initialNumToRender={2}
      windowSize={5}
      contentContainerStyle={{ gap: 6, paddingBottom: 24 }}
      renderItem={({ item }) => <PdfHal uri={uri} indeks={item} lebar={lebar} catat={catat} />}
    />
  )
}

function PdfHal({ uri, indeks, lebar, catat }: { uri: string; indeks: number; lebar: number; catat?: (jalur: string) => void }) {
  const [h, setH] = useState<{ uri: string; w: number; h: number } | null>(null)
  useEffect(() => {
    let batal = false
    Signal.pdfHalaman(uri, indeks, Math.round(lebar * 2)).then(x => { if (x) catat?.(x.uri); if (!batal) setH(x) }).catch(() => {})
    return () => { batal = true }
  }, [uri, indeks, lebar])
  const tinggi = h ? (lebar * h.h) / h.w : lebar * 1.4
  return (
    <View style={{ width: lebar, height: tinggi, backgroundColor: permukaan().kartu }}>
      {h ? <Image source={{ uri: `file://${h.uri}` }} style={{ width: lebar, height: tinggi }} resizeMode="contain" /> : <ActivityIndicator style={{ flex: 1 }} color="#999" />}
    </View>
  )
}

function PemutarVideo({ uri }: { uri: string }) {
  const p = useVideoPlayer(uri, x => { x.play() })
  return <VideoView player={p} style={{ flex: 1 }} nativeControls contentFit="contain" />
}

/**
 * Penampil layar penuh. Sengaja berupa tampilan biasa (bukan Modal) agar tetap tercakup FLAG_SECURE
 * milik jendela aplikasi — jendela Modal terpisah tidak ikut terlindungi dari tangkapan layar.
 */
export function Penampil({ l, ambil, tutup }: { l: Lampiran; ambil: (l: Lampiran) => Promise<string>; tutup: () => void }) {
  const [uri, setUri] = useState<string | null>(null)
  const [galat, setGalat] = useState('')
  const [ulang, setUlang] = useState(0)
  const [menyimpan, setMenyimpan] = useState(false)
  const dokumen = !(adalahFoto(l) || adalahVideo(l))
  const [label, setLabel] = useState<string | null>(null)
  useEffect(() => { labelSaya().then(setLabel).catch(() => {}) }, [])

  useEffect(() => {
    let batal = false
    setGalat('')
    ambil(l)
      .then(async p => {
        if (batal) return
        let u = p.startsWith('file://') ? p : `file://${p}`
        // Foto HEIC/HEIF (dari pengirim lain/build lama) dibuka lewat salinan JPEG agar tampil di semua perangkat
        if (!dokumen && /^image\/hei[cf]/i.test(l.m)) {
          try { const j = await Signal.keJpeg(u); if (j) u = `file://${j}` } catch { /* pakai berkas asli */ }
        }
        setUri(u)
        if (adalahFoto(l)) catatUnduhan(l.id, u)
      })
      .catch(e => { if (!batal) setGalat((e as Error).message || 'Gagal membuka berkas') })
    return () => { batal = true }
  }, [l, ulang])

  // Setiap berkas yang keluar dari aplikasi dicatat (kode pelacak) dan diberi penanda nama + nomor penerima.
  const simpan = async () => {
    if (!uri || menyimpan) return
    setMenyimpan(true)
    try {
      const iosDokumen = Platform.OS === 'ios' && dokumen
      const b = await siapkanSalinan(l, uri, iosDokumen ? 'BAGIKAN' : 'UNDUH')
      const kode = b.ditandai ? ` · kode ${b.kode}` : ''
      if (iosDokumen) {
        // iOS tidak punya folder Unduhan bersama: simpan lewat lembar Bagikan → "Simpan ke File"
        await bagikanBerkas(b.uri, { ...l, n: b.nama, m: b.mime })
      } else {
        const heif = /^image\/hei[cf]/i.test(b.mime)
        const nama = heif ? b.nama.replace(/\.hei[cf]$/i, '') + '.jpg' : b.nama
        const mime = heif ? 'image/jpeg' : b.mime
        const ok = await Signal.simpanKeGaleri(b.uri, nama, mime)
        if (Platform.OS === 'ios') kabar(ok ? `Tersimpan di app Foto${kode}` : 'Gagal menyimpan. Izinkan ApaKabaR menambah ke Foto di Pengaturan iPhone.', !ok)
        else kabar(ok ? (dokumen ? `Tersimpan di folder Unduhan (Apa Kabar)${kode}` : `Tersimpan di galeri (album Apa Kabar)${kode}`) : 'Gagal menyimpan', true)
      }
    } catch (e) {
      const pesan = (e as Error)?.message
      if (pesan) Alert.alert('Belum bisa diunduh', pesan)
      else kabar('Gagal menyimpan. Perbarui aplikasi lalu coba lagi.', true)
    }
    setMenyimpan(false)
  }
  const bukaLain = async () => {
    if (!uri || menyimpan) return
    setMenyimpan(true)
    try {
      const b = await siapkanSalinan(l, uri, 'BAGIKAN')
      await bagikanBerkas(b.uri, { ...l, n: b.nama, m: b.mime })
    } catch (e) {
      Alert.alert('Belum bisa dibuka di aplikasi lain', (e as Error)?.message || 'Coba lagi.')
    }
    setMenyimpan(false)
  }

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#000', zIndex: 50 }]}>
      <StatusBar style="light" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 44, paddingHorizontal: 16, paddingBottom: 10 }}>
        <TombolKembali onPress={tutup} />
        <Text style={{ color: '#fff', fontSize: 15, flex: 1 }} numberOfLines={1}>{l.n}</Text>
        {uri ? (
          <Pressable onPress={simpan} hitSlop={14} disabled={menyimpan} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF26', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7 }}>
            <Text style={{ color: '#fff', fontSize: 14, fontWeight: '600' }}>{menyimpan ? 'Menyiapkan…' : '⬇ Unduh'}</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        {galat ? (
          <View style={{ alignItems: 'center', padding: 24, gap: 14 }}>
            <Text style={{ color: '#fff', textAlign: 'center' }}>{galat}</Text>
            <Pressable onPress={() => setUlang(x => x + 1)} style={{ backgroundColor: '#1976D2', borderRadius: 20, paddingHorizontal: 22, paddingVertical: 10 }}>
              <Text style={{ color: '#fff', fontWeight: '600' }}>Coba lagi</Text>
            </Pressable>
          </View>
        ) : !uri ? (
          <View style={{ alignItems: 'center', gap: 12 }}>
            {l.th && !dokumen ? <Image source={{ uri: l.th }} style={{ width: 240, height: 240, opacity: 0.5 }} resizeMode="contain" /> : null}
            <ActivityIndicator color="#fff" size="large" />
            <Text style={{ color: '#ccc' }}>Mengunduh dan membuka kunci…</Text>
          </View>
        ) : dokumen ? (
          /pdf/i.test(l.m) || /\.pdf$/i.test(l.n) ? <HalamanPdf uri={uri} /> : (
            <View style={{ alignItems: 'center', padding: 24, gap: 16 }}>
              <Text style={{ fontSize: 56 }}>📄</Text>
              <Text style={{ color: '#fff', textAlign: 'center', fontSize: 15 }}>{l.n}</Text>
              <Text style={{ color: '#aaa', fontSize: 12.5 }}>{ukuranTeks(l.u)}</Text>
              <Pressable onPress={bukaLain} disabled={menyimpan} style={{ backgroundColor: '#1976D2', borderRadius: 22, paddingHorizontal: 24, paddingVertical: 11, opacity: menyimpan ? 0.6 : 1 }}>
                <Text style={{ color: '#fff', fontWeight: '600' }}>{menyimpan ? 'Menyiapkan…' : 'Buka dengan aplikasi lain'}</Text>
              </Pressable>
            </View>
          )
        ) : adalahVideo(l) ? (
          <PemutarVideo uri={uri} />
        ) : (
          <GambarZoom uri={uri} />
        )}
        {uri && label && !adalahVideo(l) ? <TandaAirLayar teks={label} /> : null}
      </View>
    </View>
  )
}

/**
 * Salinan lokal dokumen senyap: berkas hasil dekripsi dan gambar halaman yang sudah dirender.
 * Semuanya dihapus begitu waktu baca habis atau aplikasi ditinggalkan.
 */
const salinanSenyap = new Map<string, Set<string>>()
// Dicatat juga di brankas: bila aplikasi dimatikan paksa saat dokumen terbuka, salinannya tetap terhapus nanti.
let salinanDimuat: Promise<void> | null = null
const muatSalinan = () => (salinanDimuat ??= Signal.baca('salinanSenyap').then(t => {
  if (t) for (const [id, d] of Object.entries(JSON.parse(t) as Record<string, string[]>)) salinanSenyap.set(id, new Set([...(salinanSenyap.get(id) ?? []), ...d]))
}).catch(() => {}))
const simpanSalinan = () => Signal.simpan('salinanSenyap', JSON.stringify(Object.fromEntries([...salinanSenyap].map(([k, v]) => [k, [...v]])))).catch(() => {})
const catatSalinan = (id: string, jalur: string) => {
  muatSalinan().then(() => {
    const s = salinanSenyap.get(id) ?? new Set<string>()
    if (s.has(jalur)) return
    s.add(jalur)
    salinanSenyap.set(id, s)
    simpanSalinan()
  })
}

/** Menghapus semua salinan lokal dokumen senyap (dipanggil saat pesan dimusnahkan). */
export async function hapusSalinanSenyap(daftar: Lampiran[]) {
  await muatSalinan()
  for (const l of daftar) {
    const jalur = salinanSenyap.get(l.id) ?? new Set<string>()
    salinanSenyap.delete(l.id)
    // berkas hasil unduhan selalu bernama <id><ekstensi> di folder media; dicoba juga bila belum pernah dibuka di sesi ini
    if (unduhan.has(l.id)) { jalur.add(unduhan.get(l.id)!); unduhan.delete(l.id) }
    for (const j of jalur) await Signal.hapusBerkas?.(j).catch(() => false)
  }
  simpanSalinan()
}

/**
 * Pembaca dokumen senyap: hanya di dalam aplikasi, tanpa tombol unduh/bagikan, bertanda air nama dan nomor pembaca
 * di seluruh layar, dengan hitungan mundur. Tertutup sendiri saat waktu baca habis.
 */
export function PenampilSenyap({ l, ambil, sisa, tutup }: { l: Lampiran; ambil: (l: Lampiran) => Promise<string>; sisa: string; tutup: () => void }) {
  const [uri, setUri] = useState<string | null>(null)
  const [galat, setGalat] = useState('')
  const [label, setLabel] = useState<string | null>(null)
  useEffect(() => { labelSaya().then(setLabel).catch(() => setLabel('ApaKabaR')) }, [])
  useEffect(() => {
    let batal = false
    ambil(l)
      .then(p => { catatSalinan(l.id, p); if (!batal) setUri(p.startsWith('file://') ? p : `file://${p}`) })
      .catch(e => { if (!batal) setGalat((e as Error).message || 'Dokumen tidak dapat dibuka') })
    return () => { batal = true }
  }, [l])
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#07090B', zIndex: 60 }]}>
      <StatusBar style="light" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 44, paddingHorizontal: 16, paddingBottom: 10, backgroundColor: '#000' }}>
        <TombolKembali onPress={tutup} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }} numberOfLines={1}>Dokumen senyap</Text>
          <Text style={{ color: '#7CE0B5', fontSize: 12.5, fontWeight: '600' }}>Musnah dalam {sisa}</Text>
        </View>
      </View>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        {galat ? <Text style={{ color: '#fff', textAlign: 'center', padding: 24 }}>{galat}</Text>
          : !uri || !label ? <ActivityIndicator color="#fff" size="large" />
            : <HalamanPdf uri={uri} catat={j => catatSalinan(l.id, j)} />}
        {uri && label ? <TandaAirLayar teks={label} /> : null}
      </View>
    </View>
  )
}
