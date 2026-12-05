import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native'
import { s, waktuDaftar } from '../gaya'
import { jejakPerBerkas, lacakJejak, type JejakBerkas } from '../server'
import { TombolKembali } from '../ui'
import { warna as permukaan } from '../gaya'

const ikon = (m: string) => (m.startsWith('image/') ? '🖼️' : /pdf/i.test(m) ? '📕' : m.startsWith('video/') ? '🎥' : '📄')

function Baris({ j, buka }: { j: JejakBerkas; buka?: () => void }) {
  return (
    <Pressable onPress={buka} disabled={!buka}
      style={({ pressed }) => ({ backgroundColor: pressed ? '#F3F7FB' : permukaan().kartu, borderRadius: 16, padding: 14, marginHorizontal: 12, marginVertical: 4, borderWidth: 1, borderColor: '#EBEFF3', gap: 4 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Text style={{ fontSize: 22 }}>{ikon(j.mime)}</Text>
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: permukaan().teks }} numberOfLines={2}>{j.namaBerkas}</Text>
      </View>
      <Text style={{ fontSize: 14.5, color: permukaan().teks }}>{j.anggota.nama} · {j.anggota.nomorHp}</Text>
      <Text style={{ fontSize: 12.5, color: '#667781' }}>
        {j.jenis === 'UNDUH' ? 'Mengunduh' : 'Membagikan ke aplikasi lain'} · {waktuDaftar(new Date(j.dibuatPada).getTime())} · {new Date(j.dibuatPada).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 }}>
        <View style={{ backgroundColor: '#EEF3F8', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
          <Text style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: '700', color: '#0B4F8A' }}>{j.kode}</Text>
        </View>
        <Text style={{ fontSize: 12, color: j.ditandai ? '#2E7D32' : '#B26A00' }}>{j.ditandai ? 'bertanda nama & nomor' : 'dicatat saja (tanpa penanda)'}</Text>
      </View>
    </Pressable>
  )
}

/**
 * Lacak kebocoran dokumen (khusus admin utama). Cari kode pelacak yang tertera di berkas/foto bocor, nama berkas,
 * nama orang, atau nomor HP. Ketuk satu hasil untuk melihat semua orang yang pernah mengunduh berkas yang sama.
 */
export function LacakDokumen({ kembali }: { kembali: () => void }) {
  const [q, setQ] = useState('')
  const [hasil, setHasil] = useState<JejakBerkas[] | null>(null)
  const [berkas, setBerkas] = useState<{ nama: string; daftar: JejakBerkas[] | null } | null>(null)
  const [galat, setGalat] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const cari = useCallback(async (kata: string) => {
    setSibuk(true); setGalat('')
    try { setHasil(await lacakJejak(kata.trim() || undefined)) } catch (e) { setGalat((e as Error).message) } finally { setSibuk(false) }
  }, [])
  useEffect(() => { cari('') }, [cari])
  const bukaBerkas = async (j: JejakBerkas) => {
    setBerkas({ nama: j.namaBerkas, daftar: null })
    try { setBerkas({ nama: j.namaBerkas, daftar: await jejakPerBerkas(j.berkasId) }) } catch (e) { setGalat((e as Error).message); setBerkas(null) }
  }
  const tampil = berkas ? berkas.daftar : hasil
  const orang = berkas?.daftar ? new Set(berkas.daftar.map(x => x.anggota.id)).size : 0
  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={berkas ? () => setBerkas(null) : kembali} />
        <View style={{ flex: 1 }}>
          <Text style={s.judul} numberOfLines={1}>{berkas ? berkas.nama : 'Lacak kebocoran dokumen'}</Text>
          <Text style={s.subjudul} numberOfLines={1}>{berkas ? (berkas.daftar ? `${orang} orang · ${berkas.daftar.length} kali dikeluarkan` : 'Memuat…') : 'Khusus admin utama'}</Text>
        </View>
      </View>
      {berkas ? null : (
        <View style={{ padding: 12, gap: 8 }}>
          <TextInput
            value={q} onChangeText={setQ} onSubmitEditing={() => cari(q)} returnKeyType="search" autoCapitalize="characters"
            placeholder="Kode (mis. K7Q2-M9XA), nama berkas, nama, atau nomor" placeholderTextColor="#8696A0"
            style={{ backgroundColor: permukaan().kartu, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 11, fontSize: 15, borderWidth: 1, borderColor: '#DCE3EA', color: permukaan().teks }}
          />
          <Text style={{ fontSize: 12, color: '#667781', paddingHorizontal: 6, lineHeight: 17 }}>
            Kode pelacak tertera di pita bawah foto dan di kaki halaman PDF yang dikeluarkan dari ApaKabaR. Ketuk satu hasil untuk melihat semua orang yang mengunduh berkas yang sama.
          </Text>
        </View>
      )}
      {galat ? <Text style={s.kosong}>{galat}</Text> : null}
      {(sibuk && !berkas) || (berkas && !berkas.daftar) ? <ActivityIndicator style={{ marginTop: 30 }} color="#0B4F8A" /> : (
        <FlatList
          data={tampil ?? []}
          keyExtractor={j => j.id}
          contentContainerStyle={{ paddingBottom: 40 }}
          ListEmptyComponent={tampil ? <Text style={s.kosong}>{q.trim() && !berkas ? 'Tidak ada yang cocok.' : 'Belum ada berkas yang dikeluarkan.'}</Text> : undefined}
          renderItem={({ item }) => <Baris j={item} buka={berkas ? undefined : () => bukaBerkas(item)} />}
        />
      )}
    </View>
  )
}
