import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import { ActivityIndicator, Animated, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { aturBiometrik, biometrikAktif, biometrikTersedia } from '../biometrik'
import { IkonCentang, IkonGaleri, IkonGembok, IkonGrup, IkonKamera, IkonPalet, IkonSenyap, IkonWidget } from '../ikon'
import { Logo, Wordmark } from '../logo'
import { simpanTema, TEMA, temaAktif, type Tema } from '../tema'
import { PanelWidgetPerkenalan } from './Widget'

/**
 * Perkenalan sebelum masuk, mengikuti gaya superapp HKBP: halaman digeser ke samping, bilah progres bersegmen di atas,
 * judul besar rata kiri, butir bergaris tipis, dan satu tombol penuh di bawah. Warna mengikuti tema yang dipilih.
 */

type Halaman = { kunci: string; judul: string; isi: string; butir?: string[]; ikon?: (w: string) => ReactElement; logo?: boolean; jenis?: 'tema' | 'biometrik' | 'widget' }

const HALAMAN: Halaman[] = [
  { kunci: 'sambut', logo: true, judul: 'Selamat datang di ApaKabaR', isi: 'Kirim pesan kepada sesama anggota dengan cepat, ringan, dan aman.' },
  {
    kunci: 'enkripsi', ikon: w => <IkonGembok warna={w} ukuran={26} />, judul: 'Terenkripsi ujung ke ujung',
    isi: 'Setiap pesan diamankan dengan Protokol Signal.',
    butir: ['Hanya Anda dan lawan bicara yang bisa membaca', 'Server pun tidak bisa membukanya', 'Riwayat tersimpan terenkripsi di perangkat'],
  },
  {
    kunci: 'grup', ikon: w => <IkonGrup warna={w} ukuran={26} />, judul: 'Grup hingga 2.000 anggota',
    isi: 'Admin membuat grup, menyetujui anggota baru, dan menjaga percakapan tetap pantas.',
    butir: ['Panggil anggota dengan @username', 'Admin dapat menghapus pesan yang tidak pantas', 'Pengumuman resmi langsung ke penerima'],
  },
  {
    kunci: 'media', ikon: w => <IkonGaleri warna={w} ukuran={26} />, judul: 'Lebih dari sekadar teks',
    isi: 'Bagikan apa saja yang dibutuhkan pelayanan.' + (Platform.OS === 'ios' ? '' : ' Tangkapan layar dilarang demi kerahasiaan.'),
    butir: ['Foto, video, dan dokumen', 'Tautan dengan pratinjau dan emoji', 'Hapus pesan untuk semua orang atau diri sendiri'],
  },
  // iPhone tidak bisa melarang tangkapan layar → pengguna diberi tahu sejak awal bahwa tindakannya akan diberitahukan.
  ...(Platform.OS === 'ios'
    ? [{
        kunci: 'tangkapan', ikon: (w: string) => <IkonKamera warna={w} ukuran={26} />, judul: 'Tangkapan layar diberitahukan',
        isi: 'Bila Anda memotret layar percakapan, lawan bicara atau anggota grup langsung diberi tahu. Selama layar direkam atau ditayangkan, isi percakapan disembunyikan.',
      }]
    : []),
  {
    kunci: 'tandaair', ikon: w => <IkonGembok warna={w} ukuran={26} />, judul: 'Dokumen bertanda nama Anda',
    isi: 'Foto dan dokumen yang diunduh atau dibuka di aplikasi lain diberi tanda air. Saat dibaca di ApaKabaR pun layar bertanda nama Anda.',
    butir: ['Nama, nomor HP, dan waktu', 'Kode pelacak di setiap salinan', 'Dokumen bocor dapat ditelusuri asalnya'],
  },
  { kunci: 'tema', jenis: 'tema', ikon: w => <IkonPalet warna={w} ukuran={26} />, judul: 'Pilih tampilan', isi: 'Bisa diubah kapan saja di Pengaturan.' },
  {
    kunci: 'widget', jenis: 'widget', ikon: w => <IkonWidget warna={w} ukuran={26} />, judul: 'Pasang widget',
    isi: 'Kabar hari ini, boaboa, dan pesan baru langsung di layar utama, berwarna sesuai tema pilihan Anda.',
  },
  {
    kunci: 'senyap', jenis: 'biometrik', ikon: w => <IkonSenyap warna={w} ukuran={26} />, judul: 'Kunci biometrik & mode senyap',
    isi: 'Pesan senyap tampil sebagai huruf acak, baru terbaca setelah verifikasi sidik jari atau wajah, lalu musnah ketika waktu bacanya habis.',
  },
]

const URUTAN_TEMA: Tema[] = ['natal', 'paskah', 'adven', 'standar', 'batak', 'hitam']

/** Warna layar perkenalan dari tema terpilih (tema terang memakai latar putih bersih). */
const warnaDari = (t: Tema) => {
  const p = TEMA[t]
  return {
    gelap: !!p.gelap,
    latar: p.gelap ? p.latar : '#FFFFFF',
    kartu: p.gelap ? p.kartu : '#FFFFFF',
    teks: p.teks,
    pudar: p.teksPudar,
    garis: p.gelap ? p.garis : '#E3E8EE',
    utama: p.gelap ? p.aksen : p.header,
    utamaMuda: p.aksenMuda,
    utamaTua: p.aksenTua,
  }
}
type Warna = ReturnType<typeof warnaDari>

function PilihTema({ w, tema, pilih }: { w: Warna; tema: Tema; pilih: (t: Tema) => void }) {
  return (
    <View style={{ marginTop: 28, gap: 10 }}>
      {URUTAN_TEMA.map(k => {
        const c = TEMA[k]
        const aktif = tema === k
        return (
          <Pressable
            key={k}
            onPress={() => pilih(k)}
            accessibilityRole="radio"
            accessibilityState={{ selected: aktif }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 10, borderWidth: 1.5, borderColor: aktif ? w.utama : w.garis, backgroundColor: w.kartu, opacity: pressed ? 0.85 : 1 })}
          >
            {/* Pratinjau mini: header, kartu, dan gelembung pesan bertema */}
            <View style={{ width: 58, height: 58, borderRadius: 8, overflow: 'hidden', backgroundColor: c.latar, borderWidth: 1, borderColor: c.garis }}>
              <View style={{ height: 14, backgroundColor: c.header }} />
              <View style={{ padding: 6, gap: 4 }}>
                <View style={{ alignSelf: 'flex-start', width: '70%', height: 8, borderRadius: 4, backgroundColor: c.masuk, borderWidth: c.gelap ? 0 : StyleSheet.hairlineWidth, borderColor: c.garis }} />
                <View style={{ alignSelf: 'flex-end', width: '60%', height: 8, borderRadius: 4, backgroundColor: c.gelembung }} />
                <View style={{ alignSelf: 'flex-end', width: 14, height: 5, borderRadius: 3, backgroundColor: c.aksen }} />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: '600', color: w.teks }}>{c.nama}</Text>
              <Text style={{ fontSize: 13, color: w.pudar, marginTop: 1 }}>{c.urai}</Text>
            </View>
            <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: aktif ? w.utama : w.garis, alignItems: 'center', justifyContent: 'center' }}>
              {aktif ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: w.utama }} /> : null}
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Panel kunci biometrik: dihidupkan langsung dari halaman perkenalan. */
function AksiBiometrik({ w }: { w: Warna }) {
  const [status, setStatus] = useState<'memuat' | 'mati' | 'aktif' | 'proses'>('memuat')
  const [pesan, setPesan] = useState('')
  useEffect(() => {
    Promise.all([biometrikAktif(), biometrikTersedia()])
      .then(([aktif, t]) => { setStatus(aktif ? 'aktif' : 'mati'); if (!t.ada && !aktif) setPesan(`${t.alasan ?? 'Biometrik tidak tersedia.'} Anda bisa menghidupkannya nanti di Pengaturan.`) })
      .catch(() => { setStatus('mati'); setPesan('Biometrik belum didukung versi aplikasi ini.') })
  }, [])
  const hidupkan = async () => {
    setStatus('proses'); setPesan('')
    const galat = await aturBiometrik(true).catch(() => 'Biometrik belum didukung versi aplikasi ini.')
    if (galat) { setStatus('mati'); setPesan(galat) } else setStatus('aktif')
  }
  const butir = ['Pesan senyap hanya bisa dibuka oleh Anda', 'ApaKabaR terkunci saat ditinggal']
  return (
    <View style={{ marginTop: 28 }}>
      <View style={{ padding: 16, borderRadius: 10, backgroundColor: w.kartu, borderWidth: StyleSheet.hairlineWidth, borderColor: w.garis, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: w.teks }}>Kunci biometrik</Text>
            <Text style={{ fontSize: 13, color: status === 'aktif' ? '#2E9B5F' : w.pudar, marginTop: 1 }}>{status === 'aktif' ? 'Sudah hidup' : 'Disarankan'}</Text>
          </View>
          {status === 'memuat' || status === 'proses' ? (
            <ActivityIndicator color={w.utama} />
          ) : status === 'aktif' ? (
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: '#2E9B5F', alignItems: 'center', justifyContent: 'center' }}>
              <IkonCentang ukuran={16} />
            </View>
          ) : (
            <Pressable
              onPress={hidupkan}
              accessibilityRole="button"
              style={({ pressed }) => ({ borderRadius: 8, paddingHorizontal: 16, paddingVertical: 9, backgroundColor: w.utama, opacity: pressed ? 0.85 : 1 })}
            >
              <Text style={{ color: w.gelap ? '#0B0D10' : '#fff', fontSize: 14, fontWeight: '700' }}>Hidupkan</Text>
            </Pressable>
          )}
        </View>
        <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: w.garis }} />
        {butir.map(b => (
          <View key={b} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: w.utama }} />
            <Text style={{ flex: 1, fontSize: 14, color: w.teks }}>{b}</Text>
          </View>
        ))}
      </View>
      {pesan ? <Text style={{ marginTop: 14, fontSize: 14, lineHeight: 20, color: '#B26A00' }}>{pesan}</Text> : null}
    </View>
  )
}

/** Isi satu halaman; teks sedikit bergeser dan memudar saat digulir (animasi di thread native). */
function IsiHalaman({ h, i, gulir, lebar, w, atas, tema, pilihTema, lanjut }: {
  h: Halaman; i: number; gulir: Animated.Value; lebar: number; w: Warna; atas: number; tema: Tema; pilihTema: (t: Tema) => void; lanjut: () => void
}) {
  const rentang = [(i - 1) * lebar, i * lebar, (i + 1) * lebar]
  const gaya = {
    opacity: gulir.interpolate({ inputRange: rentang, outputRange: [0, 1, 0], extrapolate: 'clamp' }),
    transform: [{ translateX: gulir.interpolate({ inputRange: rentang, outputRange: [lebar * 0.25, 0, -lebar * 0.25], extrapolate: 'clamp' }) }],
  }
  const isi = (
      <Animated.View style={gaya}>
        {h.logo ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 28 }}>
            <Logo ukuran={64} />
            <Wordmark tinggi={34} varian={w.gelap ? 'terang' : 'gelap'} />
          </View>
        ) : h.ikon ? (
          <View style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: w.utamaMuda, alignItems: 'center', justifyContent: 'center', marginBottom: 28 }}>
            {h.ikon(w.gelap ? w.utamaTua : w.utama)}
          </View>
        ) : null}
        <Text style={{ fontSize: 34, lineHeight: 40, fontWeight: '700', letterSpacing: -0.5, color: w.teks, marginBottom: 12 }}>{h.judul}</Text>
        <Text style={{ fontSize: 17, lineHeight: 26, color: w.pudar, maxWidth: 420 }}>{h.isi}</Text>
        {h.butir ? (
          <View style={{ marginTop: 28, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: w.garis }}>
            {h.butir.map(b => (
              <View key={b} style={{ minHeight: 52, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: w.garis }}>
                <Text style={{ fontSize: 16, color: w.teks }}>{b}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {h.jenis === 'tema' ? <PilihTema w={w} tema={tema} pilih={pilihTema} /> : null}
        {h.jenis === 'biometrik' ? <AksiBiometrik w={w} /> : null}
        {h.jenis === 'widget' ? <PanelWidgetPerkenalan tema={tema} w={w} lanjut={lanjut} /> : null}
      </Animated.View>
  )
  // Halaman widget lebih panjang dari layar HP kecil: dapat digulir ke bawah.
  if (h.jenis === 'widget') {
    return (
      <ScrollView style={{ width: lebar, flex: 1 }} contentContainerStyle={{ paddingHorizontal: 24, paddingTop: atas + 76, paddingBottom: 130 }} showsVerticalScrollIndicator={false}>
        {isi}
      </ScrollView>
    )
  }
  return <View style={{ width: lebar, flex: 1, paddingHorizontal: 24, paddingTop: atas + 76, paddingBottom: 130 }}>{isi}</View>
}

/** Segmen progres: terisi sampai halaman aktif. */
function Segmen({ i, gulir, lebar, warna }: { i: number; gulir: Animated.Value; lebar: number; warna: string }) {
  const opacity = i === 0 ? 1 : gulir.interpolate({ inputRange: [(i - 1) * lebar, i * lebar], outputRange: [0.22, 1], extrapolate: 'clamp' })
  return <Animated.View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: warna, opacity }} />
}

export function Onboarding({ selesai }: { selesai: () => void }) {
  const { width: lebar } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const [i, setI] = useState(0)
  const [tema, setTema] = useState<Tema>(temaAktif())
  const w = warnaDari(tema)
  const gulir = useRef(new Animated.Value(0)).current
  const daftar = useRef<{ scrollToOffset: (o: { offset: number; animated: boolean }) => void }>(null)
  const akhir = i === HALAMAN.length - 1

  const keHalaman = useCallback((n: number) => daftar.current?.scrollToOffset({ offset: n * lebar, animated: true }), [lebar])
  // Halaman aktif dibaca dari item yang terlihat (andal di iOS maupun Android)
  const saatTerlihat = useRef(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    const n = viewableItems[0]?.index
    if (typeof n === 'number') setI(n)
  }).current
  const aturTerlihat = useRef({ itemVisiblePercentThreshold: 60 }).current
  const pilihTema = (t: Tema) => { setTema(t); simpanTema(t) }

  return (
    <View style={{ flex: 1, backgroundColor: w.latar }}>
      <StatusBar style={w.gelap ? 'light' : 'dark'} />
      <Animated.FlatList
        ref={daftar as never}
        data={HALAMAN}
        keyExtractor={h => h.kunci}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: gulir } } }], { useNativeDriver: true })}
        onViewableItemsChanged={saatTerlihat}
        viewabilityConfig={aturTerlihat}
        getItemLayout={(_, n) => ({ length: lebar, offset: lebar * n, index: n })}
        extraData={tema}
        renderItem={({ item, index }) => (
          <IsiHalaman h={item} i={index} gulir={gulir} lebar={lebar} w={w} atas={insets.top} tema={tema} pilihTema={pilihTema} lanjut={() => keHalaman(index + 1)} />
        )}
      />

      {/* Progres + Lewati */}
      <View style={{ position: 'absolute', left: 24, right: 24, top: insets.top + 12 }}>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {HALAMAN.map((h, n) => <Segmen key={h.kunci} i={n} gulir={gulir} lebar={lebar} warna={w.utama} />)}
        </View>
        {!akhir ? (
          <Pressable onPress={() => keHalaman(HALAMAN.length - 1)} hitSlop={8} accessibilityLabel="Lewati perkenalan" style={{ alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: w.pudar, fontSize: 15 }}>Lewati</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24, paddingBottom: Math.max(insets.bottom, 16) + 8 }}>
        <Pressable
          onPress={() => (akhir ? selesai() : keHalaman(i + 1))}
          accessibilityRole="button"
          style={({ pressed }) => ({ height: 54, borderRadius: 8, backgroundColor: w.utama, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.88 : 1 })}
        >
          <Text style={{ fontSize: 17, fontWeight: '700', color: w.gelap ? '#0B0D10' : '#FFFFFF' }}>{akhir ? 'Mulai' : 'Lanjut'}</Text>
        </Pressable>
      </View>
    </View>
  )
}
