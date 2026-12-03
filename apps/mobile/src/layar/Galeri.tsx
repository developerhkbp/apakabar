import { StatusBar } from 'expo-status-bar'
import { useMemo, useState, type ReactElement } from 'react'
import { FlatList, Pressable, Text, useWindowDimensions, View, type RefreshControlProps } from 'react-native'
import type { Pesan } from '../server'
import { s } from '../gaya'
import { adalahFoto, adalahVideo, buka, type Lampiran } from '../konten'
import { PetakMedia, Penampil, ukuranTeks } from '../lampiran'
import { TombolKembali } from '../ui'

/** Galeri semua media dan dokumen yang dibagikan dalam sebuah grup (dari riwayat di perangkat ini). */
export function Galeri({ judul, daftar, namaPengirim, ambil, kembali, tarik }: {
  tarik?: ReactElement<RefreshControlProps>
  judul: string
  daftar: Pesan[]
  namaPengirim: (id: string) => string
  ambil: (l: Lampiran) => Promise<string>
  kembali: () => void
}) {
  const [tab, setTab] = useState<'media' | 'dokumen'>('media')
  const [dibuka, setDibuka] = useState<Lampiran | null>(null)
  const { width } = useWindowDimensions()
  const kolom = 3
  const sisi = Math.floor((width - 4 * (kolom + 1)) / kolom)

  // terbaru di atas
  const semua = useMemo(() => {
    const hasil: { l: Lampiran; dari: string; waktu: number }[] = []
    for (const p of daftar) {
      if (p.dihapus) continue
      for (const l of buka(p.teks).lampiran ?? []) hasil.push({ l, dari: p.saya ? 'Anda' : namaPengirim(p.dari), waktu: p.waktu })
    }
    return hasil.reverse()
  }, [daftar, namaPengirim])
  const media = semua.filter(x => adalahFoto(x.l) || adalahVideo(x.l))
  const dokumen = semua.filter(x => !(adalahFoto(x.l) || adalahVideo(x.l)))

  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <View style={{ flex: 1 }}>
          <Text style={s.judul}>Media dan dokumen</Text>
          <Text style={s.subjudul} numberOfLines={1}>{judul}</Text>
        </View>
      </View>
      <View style={[s.tab, { marginBottom: 8 }]}>
        {(['media', 'dokumen'] as const).map(t => (
          <Pressable key={t} style={[s.tabItem, tab === t && s.tabAktif]} onPress={() => setTab(t)}>
            <Text style={[s.tabTeks, tab === t && s.tabTeksAktif]}>
              {t === 'media' ? `Media (${media.length})` : `Dokumen (${dokumen.length})`}
            </Text>
          </Pressable>
        ))}
      </View>
      {tab === 'media' ? (
        <FlatList
          key="media"
          data={media}
          refreshControl={tarik}
          numColumns={kolom}
          keyExtractor={(x, i) => x.l.id + i}
          contentContainerStyle={{ padding: 2, gap: 4 }}
          columnWrapperStyle={{ gap: 4, paddingHorizontal: 2 }}
          ListEmptyComponent={<Text style={s.kosong}>Belum ada foto atau video yang dibagikan.</Text>}
          renderItem={({ item }) => <PetakMedia l={item.l} ukuran={sisi} onPress={() => setDibuka(item.l)} />}
        />
      ) : (
        <FlatList
          key="dokumen"
          data={dokumen}
          refreshControl={tarik}
          keyExtractor={(x, i) => x.l.id + i}
          ListEmptyComponent={<Text style={s.kosong}>Belum ada dokumen yang dibagikan.</Text>}
          renderItem={({ item }) => (
            <Pressable style={s.barisObrolan} onPress={() => setDibuka(item.l)}>
              <Text style={{ fontSize: 28 }}>📄</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.nama} numberOfLines={1}>{item.l.n}</Text>
                <Text style={s.cuplikan}>{ukuranTeks(item.l.u)} · {item.dari} · {new Date(item.waktu).toLocaleDateString('id-ID')}</Text>
              </View>
            </Pressable>
          )}
        />
      )}
      {dibuka ? <Penampil l={dibuka} ambil={ambil} tutup={() => setDibuka(null)} /> : null}
    </View>
  )
}
