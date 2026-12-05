import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native'
import { aturBiometrik, biometrikAktif, biometrikTersedia } from '../biometrik'
import { Logo, Wordmark } from '../logo'

type Halaman = { lencana: string; judul: string; isi: string; aksi?: 'biometrik' }

const HALAMAN: Halaman[] = [
  { lencana: '', judul: 'Selamat datang di ApaKabaR', isi: 'Kirim pesan kepada sesama anggota dengan cepat, ringan, dan dengan tampilan yang sudah Anda kenal.' },
  { lencana: '🔒', judul: 'Terenkripsi ujung ke ujung', isi: 'Setiap pesan diamankan dengan Protokol Signal. Hanya Anda dan lawan bicara yang dapat membacanya. Server pun tidak bisa.' },
  { lencana: '👥', judul: 'Grup hingga 2.000 anggota', isi: 'Admin membuat grup, menyetujui anggota baru, dan dapat menghapus pesan yang tidak pantas di grup.' },
  { lencana: '😊', judul: 'Lebih dari sekadar teks', isi: 'Kirim emoji, tautan dengan pratinjau, foto, dan video. Hapus pesan untuk semua orang atau hanya untuk diri sendiri.' + (Platform.OS === 'ios' ? '' : ' Tangkapan layar dilarang demi kerahasiaan.') },
  // iPhone tidak bisa melarang tangkapan layar → pengguna diberi tahu sejak awal bahwa tindakannya akan diberitahukan.
  ...(Platform.OS === 'ios'
    ? [{ lencana: '📸', judul: 'Tangkapan layar diberitahukan', isi: 'Bila Anda memotret layar percakapan, lawan bicara atau anggota grup akan langsung diberi tahu. Selama layar direkam atau ditayangkan, isi percakapan disembunyikan.' }]
    : []),
  {
    lencana: '🔏', judul: 'Dokumen bertanda nama Anda',
    isi: 'Foto dan dokumen yang Anda unduh atau buka di aplikasi lain diberi tanda air berisi nama, nomor HP, waktu, dan kode pelacak. Setiap salinan tercatat, sehingga dokumen yang bocor dapat ditelusuri asalnya. Saat dibaca di ApaKabaR pun layar diberi tanda air nama Anda.',
  },
  {
    lencana: '🕶', judul: 'Kunci biometrik & mode senyap', aksi: 'biometrik',
    isi: 'Pesan dalam mode senyap tampil sebagai huruf acak dan baru terbaca setelah Anda verifikasi dengan sidik jari atau wajah, lalu musnah setelah waktu bacanya habis (minimal semenit, lebih lama untuk pesan panjang). Hidupkan biometrik agar pesan senyap hanya bisa dibuka oleh Anda, dan ApaKabaR terkunci saat ditinggal.',
  },
]

/** Tombol menghidupkan kunci biometrik langsung dari halaman perkenalan. */
function AksiBiometrik() {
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
  if (status === 'memuat') return <ActivityIndicator color="#0B4F8A" />
  return (
    <View style={{ alignItems: 'center', gap: 10, alignSelf: 'stretch' }}>
      {status === 'aktif' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#E8F5E9', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 10 }}>
          <Text style={{ fontSize: 16, color: '#2E7D32' }}>✓</Text>
          <Text style={{ fontSize: 15, fontWeight: '700', color: '#2E7D32' }}>Kunci biometrik sudah hidup</Text>
        </View>
      ) : (
        <Pressable
          onPress={hidupkan}
          disabled={status === 'proses'}
          accessibilityRole="button"
          style={({ pressed }) => ({ alignSelf: 'stretch', borderRadius: 24, paddingVertical: 13, alignItems: 'center', borderWidth: 2, borderColor: '#0B4F8A', backgroundColor: pressed ? '#E3EEF9' : '#fff', opacity: status === 'proses' ? 0.6 : 1 })}
        >
          <Text style={{ color: '#0B4F8A', fontSize: 16, fontWeight: '700' }}>{status === 'proses' ? 'Menunggu verifikasi…' : '👆  Hidupkan biometrik'}</Text>
        </Pressable>
      )}
      {pesan ? <Text style={{ fontSize: 13.5, lineHeight: 19, color: '#B26A00', textAlign: 'center' }}>{pesan}</Text> : null}
    </View>
  )
}

export function Onboarding({ selesai }: { selesai: () => void }) {
  const [i, setI] = useState(0)
  const h = HALAMAN[i]
  const akhir = i === HALAMAN.length - 1
  return (
    <View style={{ flex: 1, backgroundColor: '#fff', paddingHorizontal: 28, paddingTop: 56, paddingBottom: 36 }}>
      <StatusBar style="dark" />
      <View style={{ alignItems: 'flex-end', height: 24 }}>
        {!akhir ? <Pressable onPress={selesai} hitSlop={12}><Text style={{ color: '#667781', fontSize: 15 }}>Lewati</Text></Pressable> : null}
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 }}>
        {i === 0 ? <View style={{ alignItems: 'center', gap: 14 }}><Logo ukuran={120} /><Wordmark tinggi={44} varian="gelap" /></View> : <Text style={{ fontSize: 72 }}>{h.lencana}</Text>}
        <Text style={{ fontSize: 24, fontWeight: '700', color: '#111B21', textAlign: 'center' }}>{h.judul}</Text>
        <Text style={{ fontSize: 16, lineHeight: 24, color: '#54656F', textAlign: 'center' }}>{h.isi}</Text>
        {h.aksi === 'biometrik' ? <AksiBiometrik /> : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 24 }}>
        {HALAMAN.map((_, n) => (
          <View key={n} style={{ width: n === i ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: n === i ? '#0B4F8A' : '#D1D7DB' }} />
        ))}
      </View>
      <Pressable
        style={{ backgroundColor: '#0B4F8A', borderRadius: 24, paddingVertical: 14, alignItems: 'center' }}
        onPress={() => (akhir ? selesai() : setI(i + 1))}
      >
        <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>{akhir ? 'Mulai' : 'Berikutnya'}</Text>
      </Pressable>
    </View>
  )
}
