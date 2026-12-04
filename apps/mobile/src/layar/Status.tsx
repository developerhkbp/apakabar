import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Alert, FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Avatar } from '../avatar'
import { HIJAU, HIJAU_TUA, s, waktuDaftar } from '../gaya'
import { useTarikSegarkan } from '../segarkan'
import type { Anggota, ArsipStatus, KomentarStatus, StatusHarian } from '../server'
import { TombolKembali } from '../ui'
import { FONT_BATAK, keBatak } from '../aksara'
import { gayaAksara, PratinjauAksara, TeksAksara, TombolAksara } from '../aksara-ui'

export const PERTANYAAN_STATUS = 'Apa Kabar Anda Hari Ini?'
const SUASANA = ['😊', '🙏', '💪', '😴', '😔', '🤒']
const MAKS_STATUS = 280

/** Sisa waktu tayang status, mis. "berakhir 5 jam lagi". */
function sisaWaktu(iso: string) {
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return 'berakhir'
  const jam = Math.floor(ms / 3600_000)
  return jam >= 1 ? `berakhir ${jam} jam lagi` : `berakhir ${Math.max(1, Math.floor(ms / 60_000))} menit lagi`
}

type Saya = { id: string; nama: string; v?: number }

/** Kolom tulis status gaya Facebook: foto sendiri + kolom ketik langsung "Apa kabar Anda hari ini?"; pilihan suasana dan tombol Bagikan muncul saat mengetik. */
function KolomTulisStatus({ saya, tambah }: { saya?: Saya; tambah: (teks: string, suasana?: string) => Promise<void> }) {
  const [teks, setTeks] = useState('')
  const [suasana, setSuasana] = useState<string | undefined>()
  const [fokus, setFokus] = useState(false)
  const [sibuk, setSibuk] = useState(false)
  const [aksara, setAksara] = useState(false)
  const terbuka = fokus || teks.length > 0 || aksara
  const kirim = async () => {
    if (sibuk || !teks.trim()) return
    const isi = aksara ? keBatak(teks.trim()) : teks.trim()
    if (isi.length > MAKS_STATUS) { Alert.alert('Status terlalu panjang', `Dalam aksara Batak status ini menjadi ${isi.length} karakter (maksimal ${MAKS_STATUS}).`); return }
    setSibuk(true)
    try {
      await tambah(isi, suasana)
      setTeks(''); setSuasana(undefined); setFokus(false); setAksara(false); Keyboard.dismiss()
    } catch (e) { Alert.alert('Status gagal dibagikan', (e as Error).message || 'Periksa koneksi lalu coba lagi.') } finally { setSibuk(false) }
  }
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: terbuka ? 'flex-start' : 'center', gap: 10 }}>
        {saya ? <Avatar jenis="anggota" id={saya.id} v={saya.v} nama={saya.nama} ukuran={42} /> : <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: '#DFE5E7' }} />}
        <TextInput
          value={teks}
          onChangeText={setTeks}
          onFocus={() => setFokus(true)}
          onBlur={() => setFokus(false)}
          maxLength={MAKS_STATUS}
          multiline
          placeholder={aksara ? 'Ketik huruf Latin…' : PERTANYAAN_STATUS}
          placeholderTextColor="#667781"
          style={{ flex: 1, minHeight: 42, maxHeight: 140, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, borderRadius: 21, backgroundColor: '#F4F7FA', borderWidth: 1.5, borderColor: fokus ? HIJAU : 'transparent', fontSize: 15.5, color: '#111B21', textAlignVertical: 'center' }}
        />
        <TombolAksara aktif={aksara} ubah={() => setAksara(v => !v)} ukuran={40} />
      </View>
      {aksara && teks.trim() ? <Text style={{ fontFamily: FONT_BATAK, fontSize: 20, lineHeight: 30, color: '#111B21', marginLeft: 52 }}>{keBatak(teks)}</Text> : null}
      {terbuka ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {SUASANA.map(e => (
            <Pressable key={e} onPress={() => setSuasana(suasana === e ? undefined : e)} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: suasana === e ? '#CFE6FA' : '#F0F2F5', borderWidth: suasana === e ? 2 : 0, borderColor: HIJAU }}>
              <Text style={{ fontSize: 18 }}>{e}</Text>
            </Pressable>
          ))}
          <View style={{ flex: 1 }} />
          <Pressable
            disabled={sibuk || !teks.trim()}
            onPress={kirim}
            style={{ borderRadius: 20, paddingVertical: 9, paddingHorizontal: 18, backgroundColor: HIJAU_TUA, opacity: sibuk || !teks.trim() ? 0.45 : 1 }}
          >
            {sibuk ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '700' }}>Bagikan</Text>}
          </Pressable>
        </View>
      ) : null}
    </View>
  )
}

/** Lembar penyusun status baru (dipakai dari beranda dan dari Profil saya). */
export function PenyusunStatus({ tampil, tutup, simpan }: { tampil: boolean; tutup: () => void; simpan: (teks: string, suasana?: string) => Promise<void> }) {
  const insets = useSafeAreaInsets()
  const [teks, setTeks] = useState('')
  const [suasana, setSuasana] = useState<string | undefined>()
  const [sibuk, setSibuk] = useState(false)
  const [aksara, setAksara] = useState(false)
  useEffect(() => { if (tampil) { setTeks(''); setSuasana(undefined); setAksara(false) } }, [tampil])

  const kirim = async () => {
    if (sibuk || !teks.trim()) return
    const isi = aksara ? keBatak(teks.trim()) : teks.trim()
    if (isi.length > MAKS_STATUS) { Alert.alert('Status terlalu panjang', `Dalam aksara Batak status ini menjadi ${isi.length} karakter (maksimal ${MAKS_STATUS}).`); return }
    setSibuk(true)
    try { await simpan(isi, suasana); tutup() } catch (e) { Alert.alert('Status gagal dibagikan', (e as Error).message || 'Periksa koneksi lalu coba lagi.') } finally { setSibuk(false) }
  }

  return (
    <Modal visible={tampil} transparent animationType="slide" onRequestClose={tutup}>
      <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000066' }} behavior="padding">
        <Pressable style={{ flex: 1 }} onPress={tutup} />
        <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingBottom: 18 + insets.bottom, gap: 12 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: HIJAU_TUA, letterSpacing: 0.6 }}>STATUS BARU</Text>
          <Text style={{ fontSize: 19, fontWeight: '700', color: '#111B21' }}>{PERTANYAAN_STATUS}</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <TombolAksara aktif={aksara} ubah={() => setAksara(v => !v)} ukuran={44} />
            {SUASANA.map(e => (
              <Pressable key={e} onPress={() => setSuasana(suasana === e ? undefined : e)} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: suasana === e ? '#CFE6FA' : '#F0F2F5', borderWidth: suasana === e ? 2 : 0, borderColor: HIJAU }}>
                <Text style={{ fontSize: 22 }}>{e}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={teks}
            onChangeText={setTeks}
            maxLength={MAKS_STATUS}
            multiline
            autoFocus
            placeholder={aksara ? 'Ketik huruf Latin, tampil sebagai aksara Batak…' : 'Ceritakan kabar Anda hari ini…'}
            placeholderTextColor="#8696A0"
            style={{ minHeight: 90, maxHeight: 180, textAlignVertical: 'top', fontSize: 16, color: '#111B21', backgroundColor: '#F7F9FB', borderRadius: 12, padding: 12 }}
          />
          {aksara ? <PratinjauAksara teks={teks} /> : null}
          <Text style={{ fontSize: 12, color: '#8696A0', textAlign: 'right' }}>{aksara ? keBatak(teks).length : teks.length}/{MAKS_STATUS}</Text>
          <Pressable
            disabled={sibuk || !teks.trim()}
            onPress={kirim}
            style={{ borderRadius: 24, paddingVertical: 13, alignItems: 'center', backgroundColor: HIJAU_TUA, opacity: sibuk || !teks.trim() ? 0.5 : 1 }}
          >
            {sibuk ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Bagikan status</Text>}
          </Pressable>
          <Text style={{ color: '#8696A0', fontSize: 12 }}>Tampil 24 jam untuk orang yang satu grup dengan Anda (selain grup Pelayan). Status Admin Utama terlihat semua orang. Boleh membagikan beberapa status. Status dan komentar tidak dienkripsi ujung ke ujung.</Text>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

/** Kartu di Profil saya: semua status saya yang masih tayang, tombol tambah, lihat komentar, dan hapus. */
export function KartuStatusSaya({ daftar, riwayat, tambah, hapus, hapusRiwayat, buka, saya }: {
  saya?: Saya
  daftar: StatusHarian[]
  /** Status lama yang sudah berakhir 24 jam tetapi masih tersimpan di HP ini. */
  riwayat: ArsipStatus[]
  tambah: (teks: string, suasana?: string) => Promise<void>
  hapus: (id: string) => Promise<void>
  hapusRiwayat: (id: string) => void
  buka: (id: string) => void
}) {
  const [banyak, setBanyak] = useState(false)
  const tampilRiwayat = banyak ? riwayat : riwayat.slice(0, 5)
  const [sibuk, setSibuk] = useState(false)
  const hapusStatus = (id: string) => Alert.alert('Hapus status?', 'Komentar pada status ini juga ikut terhapus.', [
    { text: 'Batal', style: 'cancel' },
    {
      text: 'Hapus', style: 'destructive',
      onPress: async () => {
        setSibuk(true)
        try { await hapus(id) } catch (e) { Alert.alert('Gagal menghapus', (e as Error).message || 'Periksa koneksi lalu coba lagi.') } finally { setSibuk(false) }
      },
    },
  ])

  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16, marginTop: 22, gap: 12 }}>
      <KolomTulisStatus saya={saya} tambah={tambah} />
      {daftar.length ? <Text style={{ fontSize: 13, fontWeight: '600', color: '#6B7A86', marginTop: 4 }}>Status saya · {daftar.length}</Text> : null}
      {daftar.map(st => (
        <View key={st.id} style={{ backgroundColor: '#F4F7FA', borderRadius: 14, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6, gap: 4 }}>
          <TeksAksara style={{ fontSize: 16, color: '#111B21', lineHeight: 22 }} teks={`${st.suasana ? `${st.suasana}  ` : ''}${st.teks}`} />
          <Text style={{ fontSize: 12, color: '#8696A0' }}>{waktuDaftar(new Date(st.dibuatPada).getTime())} · {sisaWaktu(st.kedaluwarsa)} · {st.jumlahKomentar} komentar</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
            <Pressable onPress={() => buka(st.id)} hitSlop={8} style={{ paddingVertical: 6, paddingHorizontal: 2 }}><Text style={{ color: '#1976D2', fontWeight: '600', fontSize: 14.5 }}>Lihat komentar</Text></Pressable>
            <View style={{ flex: 1 }} />
            <Pressable disabled={sibuk} onPress={() => hapusStatus(st.id)} hitSlop={8} style={{ paddingVertical: 6, paddingHorizontal: 2 }}><Text style={{ color: '#E53935', fontWeight: '600', fontSize: 14.5 }}>Hapus</Text></Pressable>
          </View>
        </View>
      ))}
      {riwayat.length ? (
        <View style={{ gap: 8, marginTop: 6 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: '#6B7A86' }}>Riwayat di HP ini · {riwayat.length}</Text>
          <Text style={{ fontSize: 12, color: '#8696A0' }}>Status yang sudah berakhir 24 jam hanya Anda yang bisa melihat, dan tersimpan di HP ini saja.</Text>
          {tampilRiwayat.map(a => (
            <View key={a.id} style={{ backgroundColor: '#F4F7FA', borderRadius: 14, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6, gap: 4 }}>
              <TeksAksara style={{ fontSize: 15, color: '#111B21', lineHeight: 21 }} teks={`${a.suasana ? `${a.suasana}  ` : ''}${a.teks}`} />
              <Text style={{ fontSize: 12, color: '#8696A0' }}>{waktuDaftar(new Date(a.dibuatPada).getTime())}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
                <Pressable
                  disabled={sibuk}
                  onPress={async () => { setSibuk(true); try { await tambah(a.teks, a.suasana ?? undefined) } catch (e) { Alert.alert('Gagal membagikan', (e as Error).message || 'Periksa koneksi lalu coba lagi.') } finally { setSibuk(false) } }}
                  hitSlop={8}
                  style={{ paddingVertical: 6, paddingHorizontal: 2 }}
                ><Text style={{ color: '#1976D2', fontWeight: '600', fontSize: 14.5 }}>Bagikan lagi</Text></Pressable>
                <View style={{ flex: 1 }} />
                <Pressable
                  onPress={() => Alert.alert('Hapus dari riwayat?', 'Hanya dihapus dari HP ini.', [{ text: 'Batal', style: 'cancel' }, { text: 'Hapus', style: 'destructive', onPress: () => hapusRiwayat(a.id) }])}
                  hitSlop={8}
                  style={{ paddingVertical: 6, paddingHorizontal: 2 }}
                ><Text style={{ color: '#E53935', fontWeight: '600', fontSize: 14.5 }}>Hapus</Text></Pressable>
              </View>
            </View>
          ))}
          {riwayat.length > 5 ? (
            <Pressable onPress={() => setBanyak(v => !v)} style={{ alignItems: 'center', paddingVertical: 6 }}>
              <Text style={{ color: HIJAU_TUA, fontWeight: '600' }}>{banyak ? 'Tampilkan lebih sedikit' : `Tampilkan semua (${riwayat.length})`}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

// Warna kartu kabar per orang: lembut, teks gelap tetap terbaca; tetap sama untuk orang yang sama.
const WARNA_KARTU = [
  { latar: '#E3F0FD', aksen: '#0B4F8A' },
  { latar: '#FCE8EF', aksen: '#9C2550' },
  { latar: '#E4F5EA', aksen: '#1D6A3A' },
  { latar: '#FFF0DC', aksen: '#8F4F0A' },
  { latar: '#ECE8FA', aksen: '#4A3A96' },
  { latar: '#DFF4F5', aksen: '#0E676D' },
]
const warnaKartu = (id: string) => {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0
  return WARNA_KARTU[Math.abs(h) % WARNA_KARTU.length]
}
/** Nama pendek untuk kartu: gelar (Pdt., St., ...) ikut kata sesudahnya. */
const namaPendek = (nama: string) => {
  const k = nama.trim().split(/\s+/)
  return k[0]?.endsWith('.') && k[1] ? `${k[0]} ${k[1]}` : k[0] ?? nama
}
const LEBAR_KARTU = 112
const TINGGI_KARTU = 158

/** Tanda + putih (digambar, tanpa huruf) di lingkaran kecil. */
function TandaTambah({ latar, tepi }: { latar: string; tepi: string }) {
  return (
    <View style={{ position: 'absolute', right: -4, bottom: -4, width: 22, height: 22, borderRadius: 11, backgroundColor: latar, borderWidth: 2.5, borderColor: tepi, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: 9, height: 2.2, borderRadius: 1, backgroundColor: '#fff' }} />
      <View style={{ position: 'absolute', width: 2.2, height: 9, borderRadius: 1, backgroundColor: '#fff' }} />
    </View>
  )
}

/** Kartu pertama deretan kabar: ajakan menulis status, membuka lembar penyusun. */
function KartuTulis({ saya, buka, sudahAda }: { saya?: Saya; buka: () => void; sudahAda: boolean }) {
  return (
    <Pressable
      onPress={buka}
      accessibilityRole="button"
      accessibilityLabel="Tulis status. Apa kabar hari ini?"
      style={({ pressed }) => ({
        width: LEBAR_KARTU, height: TINGGI_KARTU, borderRadius: 22, backgroundColor: HIJAU_TUA, padding: 12,
        overflow: 'hidden', justifyContent: 'space-between', transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <View pointerEvents="none" style={{ position: 'absolute', width: 124, height: 124, borderRadius: 62, right: -50, top: -44, backgroundColor: 'rgba(255,255,255,0.10)' }} />
      <View pointerEvents="none" style={{ position: 'absolute', width: 86, height: 86, borderRadius: 43, left: -34, bottom: -38, backgroundColor: 'rgba(66,165,245,0.32)' }} />
      <View style={{ alignSelf: 'flex-start' }}>
        <View style={{ padding: 2, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.92)' }}>
          {saya ? <Avatar jenis="anggota" id={saya.id} v={saya.v} nama={saya.nama} ukuran={40} /> : <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#DFE5E7' }} />}
        </View>
        <TandaTambah latar={HIJAU} tepi={HIJAU_TUA} />
      </View>
      <View>
        <Text style={{ color: '#fff', fontSize: 15.5, fontWeight: '800', lineHeight: 19 }}>Apa kabar hari ini?</Text>
        <Text style={{ color: '#BFDDF7', fontSize: 11.5, marginTop: 4 }}>{sudahAda ? 'Tambah kabar lagi' : 'Ketuk untuk berbagi'}</Text>
      </View>
    </Pressable>
  )
}

/** Satu kartu kabar per orang: status terbarunya, jumlah status, dan kapan dibagikan. */
function KartuKabar({ l, fotoV, buka }: { l: StatusHarian[]; fotoV?: number; buka: (id: string) => void }) {
  const x = l[0]
  const w = warnaKartu(x.anggotaId)
  return (
    <Pressable
      onPress={() => buka(x.id)}
      accessibilityRole="button"
      accessibilityLabel={`Status ${x.saya ? 'saya' : x.nama}: ${x.teks}`}
      style={({ pressed }) => ({
        width: LEBAR_KARTU, height: TINGGI_KARTU, borderRadius: 22, backgroundColor: w.latar, padding: 11,
        justifyContent: 'space-between', borderWidth: x.saya ? 2 : 0, borderColor: HIJAU, transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <View style={{ padding: 2, borderRadius: 22, borderWidth: 2, borderColor: w.aksen }}>
          <Avatar jenis="anggota" id={x.anggotaId} v={fotoV} nama={x.nama} ukuran={32} />
        </View>
        {l.length > 1 ? (
          <View style={{ backgroundColor: w.aksen, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1 }}>
            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>{l.length}</Text>
          </View>
        ) : x.suasana ? <Text style={{ fontSize: 19 }}>{x.suasana}</Text> : null}
      </View>
      <Text style={[{ fontSize: 13, lineHeight: 17, color: '#1B2733', fontWeight: '600' }, gayaAksara(x.teks)]} numberOfLines={3}>
        {l.length > 1 && x.suasana ? `${x.suasana} ` : ''}{x.teks}
      </Text>
      <View>
        <Text style={{ fontSize: 12, fontWeight: '800', color: w.aksen }} numberOfLines={1}>{x.saya ? 'Kabar saya' : namaPendek(x.nama)}</Text>
        <Text style={{ fontSize: 10.5, color: '#5B6B78', marginTop: 1 }} numberOfLines={1}>
          {waktuDaftar(new Date(x.dibuatPada).getTime())}{x.jumlahKomentar ? ` · ${x.jumlahKomentar} komentar` : ''}
        </Text>
      </View>
    </Pressable>
  )
}

/**
 * Deretan "Kabar hari ini" di beranda. Kartu pertama langsung bertanya "Apa kabar hari ini?" dan membuka lembar
 * penyusun status; sesudahnya satu kartu per orang (kabar saya lebih dulu, lalu yang terbaru).
 */
export function BarisStatus({ daftar, anggota, buka, tambah, saya }: { saya?: Saya; daftar: StatusHarian[]; anggota: Anggota[]; buka: (id: string) => void; tambah: (teks: string, suasana?: string) => Promise<void> }) {
  const [menulis, setMenulis] = useState(false)
  // Satu kartu per orang (status terbarunya, plus jumlah status) supaya deretan tetap ringkas walau status sudah banyak.
  const orang = useMemo(() => {
    const m = new Map<string, StatusHarian[]>()
    for (const x of daftar) { const l = m.get(x.anggotaId); if (l) l.push(x); else m.set(x.anggotaId, [x]) }
    return [...m.values()]
      .map(l => l.sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada)))
      .sort((a, b) => Number(b[0].saya) - Number(a[0].saya) || b[0].dibuatPada.localeCompare(a[0].dibuatPada))
  }, [daftar])
  const fotoV = useMemo(() => new Map(anggota.map(a => [a.id, a.fotoV])), [anggota])
  const lain = orang.filter(l => !l[0].saya).length
  return (
    <View style={{ paddingTop: 16, paddingBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 18, marginBottom: 10 }}>
        <Text style={{ fontSize: 17, fontWeight: '800', color: '#111B21' }}>Kabar hari ini</Text>
        {lain ? <Text style={{ fontSize: 12.5, color: '#8696A0', fontWeight: '600' }}>{lain} orang berbagi</Text> : null}
      </View>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        data={orang}
        keyExtractor={l => l[0].anggotaId}
        initialNumToRender={5}
        windowSize={5}
        contentContainerStyle={{ paddingHorizontal: 14, gap: 10 }}
        ListHeaderComponent={<KartuTulis saya={saya} buka={() => setMenulis(true)} sudahAda={orang.some(l => l[0].saya)} />}
        renderItem={({ item: l }) => <KartuKabar l={l} fotoV={fotoV.get(l[0].anggotaId)} buka={buka} />}
      />
      <PenyusunStatus tampil={menulis} tutup={() => setMenulis(false)} simpan={tambah} />
    </View>
  )
}

/** Versi ringkas BarisStatus untuk di atas layar percakapan: lingkaran foto kecil, satu per orang. */
export function BarisStatusRingkas({ daftar, anggota, buka, tambah, saya }: { saya?: Saya; daftar: StatusHarian[]; anggota: Anggota[]; buka: (id: string) => void; tambah: (teks: string, suasana?: string) => Promise<void> }) {
  const [menulis, setMenulis] = useState(false)
  const orang = useMemo(() => {
    const m = new Map<string, StatusHarian[]>()
    for (const x of daftar) { const l = m.get(x.anggotaId); if (l) l.push(x); else m.set(x.anggotaId, [x]) }
    return [...m.values()].map(l => l.sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada)))
  }, [daftar])
  const fotoV = useMemo(() => new Map(anggota.map(a => [a.id, a.fotoV])), [anggota])
  return (
    <View style={{ paddingVertical: 10 }}>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        data={orang}
        keyExtractor={l => l[0].anggotaId}
        contentContainerStyle={{ paddingHorizontal: 12, gap: 14 }}
        ListHeaderComponent={
          <Pressable onPress={() => setMenulis(true)} accessibilityLabel="Tulis status" style={{ alignItems: 'center', width: 58, marginRight: 14 }}>
            <View>
              {saya ? <Avatar jenis="anggota" id={saya.id} v={saya.v} nama={saya.nama} ukuran={44} /> : <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#DFE5E7' }} />}
              <View style={{ position: 'absolute', right: -3, bottom: -3, width: 18, height: 18, borderRadius: 9, backgroundColor: HIJAU_TUA, borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#fff', fontSize: 12, lineHeight: 14, fontWeight: '700' }}>+</Text>
              </View>
            </View>
            <Text style={{ fontSize: 11, color: HIJAU_TUA, marginTop: 3 }} numberOfLines={1}>Kabar saya</Text>
          </Pressable>
        }
        renderItem={({ item: l }) => {
          const x = l[0]
          return (
            <Pressable onPress={() => buka(x.id)} style={{ alignItems: 'center', width: 58 }}>
              <View style={{ padding: 2, borderRadius: 26, borderWidth: 2, borderColor: x.saya ? HIJAU : HIJAU_TUA }}>
                <Avatar jenis="anggota" id={x.anggotaId} v={fotoV.get(x.anggotaId)} nama={x.nama} ukuran={40} />
              </View>
              <Text style={{ fontSize: 11, color: '#54656f', marginTop: 3 }} numberOfLines={1}>{x.saya ? 'Saya' : x.nama.split(' ')[0]}</Text>
            </Pressable>
          )
        }}
      />
      <PenyusunStatus tampil={menulis} tutup={() => setMenulis(false)} simpan={tambah} />
    </View>
  )
}

/** Satu status beserta komentarnya. */
export function DetailStatus({ status, saudara, pilih, anggota, saya, muat, kirim, hapusKomentar, hapusStatus, kembali, berubah }: {
  status: StatusHarian
  /** Semua status aktif milik orang yang sama, terbaru dulu; pilih = pindah ke salah satunya. */
  saudara: StatusHarian[]
  pilih: (id: string) => void
  anggota: Anggota[]
  saya: string
  muat: () => Promise<KomentarStatus[]>
  kirim: (teks: string) => Promise<KomentarStatus>
  hapusKomentar: (id: string) => Promise<void>
  /** Hanya untuk status milik sendiri. */
  hapusStatus?: () => Promise<void>
  kembali: () => void
  berubah: () => unknown
}) {
  const insets = useSafeAreaInsets()
  const [daftar, setDaftar] = useState<KomentarStatus[] | null>(null)
  const [galat, setGalat] = useState('')
  const [isi, setIsi] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [papan, setPapan] = useState(false)
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setPapan(true))
    const b = Keyboard.addListener('keyboardDidHide', () => setPapan(false))
    return () => { a.remove(); b.remove() }
  }, [])

  const ambil = useCallback(
    () => muat().then(d => { setDaftar(d); setGalat('') }).catch(e => setGalat((e as Error).message || 'Gagal memuat komentar')),
    [muat],
  )
  const tarik = useTarikSegarkan(() => Promise.all([ambil(), berubah()]))
  useEffect(() => {
    ambil()
    const t = setInterval(ambil, 20_000)
    return () => clearInterval(t)
  }, [ambil])

  const kirimKomentar = async () => {
    const t = isi.trim()
    if (!t || sibuk) return
    setSibuk(true)
    try {
      const k = await kirim(t)
      setDaftar(d => [...(d ?? []), k])
      setIsi('')
      berubah()
    } catch (e) {
      Alert.alert('Komentar gagal dikirim', (e as Error).message || 'Periksa koneksi lalu coba lagi.')
    } finally { setSibuk(false) }
  }

  const hapus = (k: KomentarStatus) => {
    if (k.anggotaId !== saya && !status.saya) return
    Alert.alert('Hapus komentar?', undefined, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => hapusKomentar(k.id).then(() => { setDaftar(d => (d ?? []).filter(x => x.id !== k.id)); berubah() }).catch(e => Alert.alert('Gagal menghapus', (e as Error).message)) },
    ])
  }

  return (
    <KeyboardAvoidingView style={s.root} behavior="padding">
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <View style={{ flex: 1 }}>
          <Text style={s.judul} numberOfLines={1}>{status.saya ? 'Status saya' : `Status ${status.nama}`}</Text>
          <Text style={s.subjudul}>{sisaWaktu(status.kedaluwarsa)}</Text>
        </View>
        {saudara.length > 1 ? (() => {
          const i = saudara.findIndex(x => x.id === status.id)
          return (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <Pressable disabled={i >= saudara.length - 1} onPress={() => pilih(saudara[i + 1].id)} hitSlop={10} style={{ opacity: i >= saudara.length - 1 ? 0.35 : 1 }}><Text style={{ color: '#fff', fontSize: 22 }}>‹</Text></Pressable>
              <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>{saudara.length - i}/{saudara.length}</Text>
              <Pressable disabled={i <= 0} onPress={() => pilih(saudara[i - 1].id)} hitSlop={10} style={{ opacity: i <= 0 ? 0.35 : 1 }}><Text style={{ color: '#fff', fontSize: 22 }}>›</Text></Pressable>
            </View>
          )
        })() : null}
        {hapusStatus ? (
          <Pressable
            hitSlop={12}
            onPress={() => Alert.alert('Hapus status?', 'Komentar pada status ini juga ikut terhapus.', [
              { text: 'Batal', style: 'cancel' },
              { text: 'Hapus', style: 'destructive', onPress: () => hapusStatus().then(kembali).catch(e => Alert.alert('Gagal menghapus', (e as Error).message || 'Periksa koneksi lalu coba lagi.')) },
            ])}
          ><Text style={{ color: '#fff', fontSize: 20 }}>🗑</Text></Pressable>
        ) : null}
      </View>
      <FlatList
        data={daftar ?? []}
        refreshControl={tarik}
        keyExtractor={k => k.id}
        contentContainerStyle={{ paddingBottom: 12 }}
        ListHeaderComponent={
          <View style={{ backgroundColor: '#fff', margin: 12, borderRadius: 16, padding: 16, elevation: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Avatar jenis="anggota" id={status.anggotaId} v={anggota.find(a => a.id === status.anggotaId)?.fotoV} nama={status.nama} ukuran={44} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#111B21' }} numberOfLines={1}>{status.nama}</Text>
                <Text style={{ fontSize: 12, color: '#8696A0' }}>{waktuDaftar(new Date(status.dibuatPada).getTime())}</Text>
              </View>
            </View>
            <Text style={{ fontSize: 12, fontWeight: '700', color: HIJAU_TUA, marginTop: 14, letterSpacing: 0.4 }}>{PERTANYAAN_STATUS.toUpperCase()}</Text>
            <TeksAksara style={{ fontSize: 18, color: '#111B21', marginTop: 4, lineHeight: 25 }} teks={`${status.suasana ? `${status.suasana}  ` : ''}${status.teks}`} />
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#667781', marginTop: 16 }}>{status.saya ? 'Komentar' : 'Komentar Anda'}{daftar ? ` (${daftar.length})` : ''}</Text>
            {!status.saya ? <Text style={{ fontSize: 12, color: '#8696A0', marginTop: 4 }}>Komentar bersifat pribadi: hanya Anda dan {status.nama} yang bisa membacanya.</Text> : null}
            {galat ? <Text style={{ color: '#E53935', marginTop: 8 }}>{galat}</Text> : null}
            {!daftar && !galat ? <ActivityIndicator style={{ marginTop: 12 }} color={HIJAU_TUA} /> : null}
            {daftar && !daftar.length ? <Text style={{ color: '#8696A0', marginTop: 8 }}>{status.saya ? 'Belum ada komentar.' : 'Anda belum berkomentar.'}</Text> : null}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable onLongPress={() => hapus(item)} style={{ flexDirection: 'row', gap: 10, marginHorizontal: 12, marginBottom: 8, backgroundColor: '#fff', borderRadius: 14, padding: 12 }}>
            <Avatar jenis="anggota" id={item.anggotaId} v={anggota.find(a => a.id === item.anggotaId)?.fotoV} nama={item.nama} ukuran={34} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Text style={{ flex: 1, fontSize: 13.5, fontWeight: '700', color: '#111B21' }} numberOfLines={1}>{item.anggotaId === saya ? 'Anda' : item.nama}</Text>
                <Text style={{ fontSize: 11.5, color: '#8696A0' }}>{waktuDaftar(new Date(item.dibuatPada).getTime())}</Text>
              </View>
              <Text style={{ fontSize: 15, color: '#111B21', marginTop: 2 }}>{item.teks}</Text>
            </View>
          </Pressable>
        )}
      />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, paddingBottom: papan ? 10 : 10 + insets.bottom, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#E9EDEF' }}>
        <TextInput
          value={isi}
          onChangeText={setIsi}
          maxLength={300}
          multiline
          placeholder={status.saya ? 'Tulis komentar…' : `Balas status ${status.nama}…`}
          placeholderTextColor="#8696A0"
          style={{ flex: 1, maxHeight: 110, fontSize: 15.5, color: '#111B21', backgroundColor: '#F0F2F5', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9 }}
        />
        <Pressable onPress={kirimKomentar} disabled={sibuk || !isi.trim()} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: HIJAU_TUA, alignItems: 'center', justifyContent: 'center', opacity: sibuk || !isi.trim() ? 0.5 : 1 }}>
          {sibuk ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 18 }}>➤</Text>}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  )
}
