import { Asset } from 'expo-asset'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Text, View } from 'react-native'
import { s } from '../gaya'
import { HalamanPdf } from '../lampiran'
import { TombolKembali } from '../ui'

/** Bacaan standar keamanan aplikasi: makalah yang menjelaskan cara ApaKabaR melindungi pesan dan dokumen. */
export const BACAAN = [
  {
    id: 'signal',
    judul: 'Implementasi Protokol Signal',
    urai: 'Cara pesan dienkripsi ujung ke ujung sehingga server pun tidak dapat membacanya.',
    berkas: require('../../assets/bacaan/jurnal-signal.pdf'),
  },
  {
    id: 'senyap',
    judul: 'Mode Senyap',
    urai: 'Pesan yang tampil acak, dibuka dengan biometrik, lalu musnah semenit setelah dibaca.',
    berkas: require('../../assets/bacaan/jurnal-mode-senyap.pdf'),
  },
  {
    id: 'jejak',
    judul: 'Penanda Jejak Salinan',
    urai: 'Tanda nama, nomor, dan kode pelacak pada dokumen yang dikeluarkan dari aplikasi.',
    berkas: require('../../assets/bacaan/jurnal-penanda-jejak.pdf'),
  },
] as const

export type IdBacaan = (typeof BACAAN)[number]['id']

export function Bacaan({ id, kembali }: { id: IdBacaan; kembali: () => void }) {
  const b = BACAAN.find(x => x.id === id) ?? BACAAN[0]
  const [uri, setUri] = useState<string | null>(null)
  const [galat, setGalat] = useState(false)
  useEffect(() => {
    // berkas dibundel di aplikasi; disalin ke penyimpanan lokal agar bisa dibaca pembaca PDF bawaan
    Asset.fromModule(b.berkas).downloadAsync()
      .then(a => (a.localUri ? setUri(a.localUri) : setGalat(true)))
      .catch(() => setGalat(true))
  }, [b])
  return (
    <View style={[s.root, { backgroundColor: '#2B3035' }]}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <View style={{ flex: 1 }}>
          <Text style={s.judul} numberOfLines={1}>{b.judul}</Text>
          <Text style={s.subjudul} numberOfLines={1}>Standar keamanan aplikasi</Text>
        </View>
      </View>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        {galat ? <Text style={{ color: '#fff', textAlign: 'center', padding: 24 }}>Bacaan tidak dapat dibuka.</Text>
          : uri ? <HalamanPdf uri={uri} /> : <ActivityIndicator color="#fff" size="large" />}
      </View>
    </View>
  )
}
