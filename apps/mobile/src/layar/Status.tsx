import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Alert, Animated, Easing, FlatList, PanResponder, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Avatar } from '../avatar'
import { HIJAU, HIJAU_TUA, s, waktuDaftar, warna as permukaan } from '../gaya'
import { useTarikSegarkan } from '../segarkan'
import type { Anggota, ArsipStatus, GayaStatus, KomentarStatus, StatusHarian } from '../server'
import { LATAR_BAWAAN, PanelStatus, PenyusunStatus as Penyusun, gayaHuruf } from './StatusGaya'
import { TombolKembali } from '../ui'
import { IkonSampah } from '../ikon'
import { FONT_BATAK, keBatak } from '../aksara'
import { gayaAksara, PratinjauAksara, TeksAksara, TombolAksara } from '../aksara-ui'
import Signal from '../../modules/signal-protocol/src'

// ── Status yang sudah dilihat ─────────────────────────────────────────────────────────────────────
// Disimpan di HP saja (brankas terenkripsi). Orang yang semua statusnya sudah dilihat pindah ke belakang deretan.
const KUNCI_DILIHAT = 'status-dilihat'
const dilihat = new Set<string>()
const pendengarDilihat = new Set<() => void>()
let versiDilihat = 0
let muatDilihatJalan: Promise<void> | null = null
const beritahuDilihat = () => { versiDilihat++; pendengarDilihat.forEach(f => f()) }
function muatDilihat() {
  muatDilihatJalan ??= Signal.baca(KUNCI_DILIHAT)
    .then(t => { if (t) { for (const id of JSON.parse(t) as string[]) dilihat.add(id); beritahuDilihat() } })
    .catch(() => {})
  return muatDilihatJalan
}
/** Tandai status sudah dilihat; daftar dipangkas ke status yang masih aktif agar tidak membengkak. */
export function tandaiDilihat(id: string, aktif?: StatusHarian[]) {
  if (dilihat.has(id)) return
  dilihat.add(id)
  if (aktif?.length) { const ada = new Set(aktif.map(x => x.id)); for (const x of [...dilihat]) if (!ada.has(x)) dilihat.delete(x) }
  beritahuDilihat()
  muatDilihat().then(() => Signal.simpan(KUNCI_DILIHAT, JSON.stringify([...dilihat])).catch(() => {}))
}
/** Render ulang saat daftar status yang sudah dilihat berubah. */
export function useStatusDilihat() {
  const [, setV] = useState(versiDilihat)
  useEffect(() => {
    const f = () => setV(versiDilihat)
    pendengarDilihat.add(f)
    muatDilihat()
    return () => { pendengarDilihat.delete(f) }
  }, [])
  return dilihat
}
/** Versi daftar status yang sudah dilihat; berubah setiap ada status yang baru dilihat (untuk widget). */
export function useVersiDilihat() {
  const [v, setV] = useState(versiDilihat)
  useEffect(() => {
    const f = () => setV(versiDilihat)
    pendengarDilihat.add(f)
    muatDilihat()
    return () => { pendengarDilihat.delete(f) }
  }, [])
  return v
}
/** Salinan id status yang sudah dilihat (dibaca widget layar utama). */
export const statusSudahDilihat = async () => { await muatDilihat(); return new Set(dilihat) }
/** Semua status orang ini sudah dilihat (status milik sendiri dianggap tidak perlu dilihat). */
const semuaDilihat = (l: StatusHarian[]) => !l[0].saya && l.every(x => dilihat.has(x.id))

export const PERTANYAAN_STATUS = 'Apa KabaR Anda Hari Ini?'
const SUASANA = ['😊', '🙏', '💪', '😴', '😔', '🤒']
const MAKS_STATUS = 280
/** Sama dengan batas di gateway (MAKS_STATUS_AKTIF): status yang masih tayang per orang. */
export const MAKS_STATUS_AKTIF = 10
/** Lama satu status tampil sebelum otomatis pindah ke status berikutnya. */
export const DURASI_STATUS_MS = 15_000
const PESAN_PENUH = `Sudah ${MAKS_STATUS_AKTIF} status aktif. Hapus salah satu dulu untuk menulis lagi.`

/** Sisa waktu tayang status, mis. "berakhir 5 jam lagi". */
function sisaWaktu(iso: string) {
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return 'berakhir'
  const jam = Math.floor(ms / 3600_000)
  return jam >= 1 ? `berakhir ${jam} jam lagi` : `berakhir ${Math.max(1, Math.floor(ms / 60_000))} menit lagi`
}

type Saya = { id: string; nama: string; v?: number }

/** Kolom tulis status gaya Facebook: foto sendiri + kolom ketik langsung "Apa kabar Anda hari ini?"; pilihan suasana dan tombol Bagikan muncul saat mengetik. */
function KolomTulisStatus({ saya, tambah, penuh }: { saya?: Saya; tambah: (teks: string, suasana?: string, gaya?: GayaStatus) => Promise<void>; penuh?: boolean }) {
  const [teks, setTeks] = useState('')
  const [suasana, setSuasana] = useState<string | undefined>()
  const [fokus, setFokus] = useState(false)
  const [sibuk, setSibuk] = useState(false)
  const [aksara, setAksara] = useState(false)
  const terbuka = !penuh && (fokus || teks.length > 0 || aksara)
  const kirim = async () => {
    if (sibuk || penuh || !teks.trim()) return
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
          editable={!penuh}
          placeholder={penuh ? PESAN_PENUH : aksara ? 'Ketik huruf Latin…' : PERTANYAAN_STATUS}
          placeholderTextColor={permukaan().teksPudar}
          style={{ flex: 1, minHeight: 42, maxHeight: 140, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, borderRadius: 21, backgroundColor: permukaan().kolom, borderWidth: 1.5, borderColor: fokus ? HIJAU : 'transparent', fontSize: 15.5, color: permukaan().teks, textAlignVertical: 'center' }}
        />
        {penuh ? null : <TombolAksara aktif={aksara} ubah={() => setAksara(v => !v)} ukuran={40} />}
      </View>
      {aksara && teks.trim() ? <Text style={{ fontFamily: FONT_BATAK, fontSize: 20, lineHeight: 30, color: permukaan().teks, marginLeft: 52 }}>{keBatak(teks)}</Text> : null}
      {terbuka ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {SUASANA.map(e => (
            <Pressable key={e} onPress={() => setSuasana(suasana === e ? undefined : e)} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: suasana === e ? permukaan().aksenMuda : permukaan().kolom, borderWidth: suasana === e ? 2 : 0, borderColor: HIJAU }}>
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

export { PenyusunStatus } from './StatusGaya'

/** Kartu di Profil saya: semua status saya yang masih tayang, tombol tambah, lihat komentar, dan hapus. */
export function KartuStatusSaya({ daftar, riwayat, tambah, hapus, hapusRiwayat, buka, saya }: {
  saya?: Saya
  daftar: StatusHarian[]
  /** Status lama yang sudah berakhir 24 jam tetapi masih tersimpan di HP ini. */
  riwayat: ArsipStatus[]
  tambah: (teks: string, suasana?: string, gaya?: GayaStatus) => Promise<void>
  hapus: (id: string) => Promise<void>
  hapusRiwayat: (id: string) => void
  buka: (id: string) => void
}) {
  const [banyak, setBanyak] = useState(false)
  const [semua, setSemua] = useState(false)
  const penuh = daftar.length >= MAKS_STATUS_AKTIF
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

  const P = permukaan()
  const total = daftar.length + riwayat.length
  // Ringkasan: dua status terbaru (yang masih tayang maupun yang sudah berakhir), sisanya lewat "Lihat semua".
  const terbaru = [
    ...daftar.map(x => ({ id: x.id, teks: x.teks, suasana: x.suasana, gaya: x.gaya, waktu: Date.parse(x.dibuatPada), aktif: true, ket: `${sisaWaktu(x.kedaluwarsa)} · ${x.jumlahKomentar} komentar` })),
    ...riwayat.map(x => ({ id: x.id, teks: x.teks, suasana: x.suasana, gaya: x.gaya, waktu: Date.parse(x.dibuatPada), aktif: false, ket: 'Tersimpan di HP ini' })),
  ].sort((a, b) => b.waktu - a.waktu).slice(0, 2)
  const kepala = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={{ flex: 1, fontSize: 17, fontWeight: '800', color: P.teks, letterSpacing: -0.2 }}>Status saya</Text>
      <View style={{ backgroundColor: penuh ? '#FDECEC' : P.aksenMuda, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3 }}>
        <Text style={{ color: penuh ? '#C62828' : P.aksenTua, fontSize: 11.5, fontWeight: '800' }}>{daftar.length}/{MAKS_STATUS_AKTIF} AKTIF</Text>
      </View>
      {semua ? (
        <Pressable onPress={() => setSemua(false)} hitSlop={8} style={{ marginLeft: 4 }}>
          <Text style={{ color: P.aksenTua, fontWeight: '700', fontSize: 14 }}>Ringkas</Text>
        </Pressable>
      ) : null}
    </View>
  )

  if (!semua) {
    return (
      <View style={{ backgroundColor: P.kartu, borderRadius: 22, padding: 16, marginTop: 22, gap: 14, borderWidth: 1, borderColor: P.garis }}>
        {kepala}
        <KolomTulisStatus saya={saya} tambah={tambah} penuh={penuh} />
        {terbaru.length ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {terbaru.map(x => (
              <Pressable
                key={x.id}
                onPress={() => (x.aktif ? buka(x.id) : setSemua(true))}
                style={({ pressed }) => ({ flex: 1, height: 168, borderRadius: 18, padding: 12, overflow: 'hidden', backgroundColor: x.gaya?.latar ?? LATAR_BAWAAN, opacity: pressed ? 0.88 : 1, justifyContent: 'space-between' })}
              >
                <View style={{ flexDirection: 'row' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 }}>
                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: x.aktif ? '#4ADE80' : 'rgba(255,255,255,0.6)' }} />
                    <Text style={{ color: '#fff', fontSize: 10.5, fontWeight: '800', letterSpacing: 0.5 }}>{x.aktif ? 'TAYANG' : 'BERAKHIR'}</Text>
                  </View>
                </View>
                <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700', lineHeight: 20, textAlign: 'center' }} numberOfLines={4}>
                  {`${x.suasana ? `${x.suasana} ` : ''}${x.teks}`}
                </Text>
                <View>
                  <Text style={{ color: 'rgba(255,255,255,0.92)', fontSize: 11.5, fontWeight: '700' }} numberOfLines={1}>{waktuDaftar(x.waktu)}</Text>
                  <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 11 }} numberOfLines={1}>{x.ket}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={{ fontSize: 13, color: P.teksPudar, textAlign: 'center' }}>Belum ada status. Tulis kabar singkat untuk dibagikan selama 24 jam.</Text>
        )}
        {total ? (
          <Pressable
            onPress={() => setSemua(true)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 11, borderRadius: 14, backgroundColor: pressed ? P.aksenMuda : P.kartuTekan })}
          >
            <Text style={{ color: P.aksenTua, fontWeight: '700', fontSize: 14.5 }}>Lihat semua status ({total})</Text>
            <View style={{ width: 7, height: 7, borderRightWidth: 2, borderTopWidth: 2, borderColor: P.aksenTua, transform: [{ rotate: '45deg' }] }} />
          </Pressable>
        ) : null}
      </View>
    )
  }

  return (
    <View style={{ backgroundColor: P.kartu, borderRadius: 22, padding: 16, marginTop: 22, gap: 12, borderWidth: 1, borderColor: P.garis }}>
      {kepala}
      <KolomTulisStatus saya={saya} tambah={tambah} penuh={penuh} />
      {daftar.length ? <Text style={{ fontSize: 13, fontWeight: '600', color: penuh ? '#C62828' : '#6B7A86', marginTop: 4 }}>Status saya · {daftar.length}/{MAKS_STATUS_AKTIF}{penuh ? ' · batas tercapai' : ''}</Text> : null}
      {daftar.map(st => (
        <View key={st.id} style={{ backgroundColor: permukaan().kolom, borderRadius: 14, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6, gap: 4 }}>
          <TeksAksara style={{ fontSize: 16, color: permukaan().teks, lineHeight: 22 }} teks={`${st.suasana ? `${st.suasana}  ` : ''}${st.teks}`} />
          <Text style={{ fontSize: 12, color: permukaan().teksPudar }}>{waktuDaftar(new Date(st.dibuatPada).getTime())} · {sisaWaktu(st.kedaluwarsa)} · {st.jumlahKomentar} komentar</Text>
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
          <Text style={{ fontSize: 12, color: permukaan().teksPudar }}>Status yang sudah berakhir 24 jam hanya Anda yang bisa melihat, dan tersimpan di HP ini saja.</Text>
          {tampilRiwayat.map(a => (
            <View key={a.id} style={{ backgroundColor: permukaan().kolom, borderRadius: 14, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6, gap: 4 }}>
              <TeksAksara style={{ fontSize: 15, color: permukaan().teks, lineHeight: 21 }} teks={`${a.suasana ? `${a.suasana}  ` : ''}${a.teks}`} />
              <Text style={{ fontSize: 12, color: permukaan().teksPudar }}>{waktuDaftar(new Date(a.dibuatPada).getTime())}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
                <Pressable
                  disabled={sibuk || penuh}
                  onPress={async () => { setSibuk(true); try { await tambah(a.teks, a.suasana ?? undefined, a.gaya ?? undefined) } catch (e) { Alert.alert('Gagal membagikan', (e as Error).message || 'Periksa koneksi lalu coba lagi.') } finally { setSibuk(false) } }}
                  hitSlop={8}
                  style={{ paddingVertical: 6, paddingHorizontal: 2 }}
                ><Text style={{ color: penuh ? '#AAB4BC' : '#1976D2', fontWeight: '600', fontSize: 14.5 }}>Bagikan lagi</Text></Pressable>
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
const LEBAR_KARTU = 86
const TINGGI_KARTU = 104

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
function KartuTulis({ saya, buka, sudahAda, penuh }: { saya?: Saya; buka: () => void; sudahAda: boolean; penuh?: boolean }) {
  return (
    <Pressable
      onPress={buka}
      disabled={penuh}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!penuh }}
      accessibilityLabel={penuh ? PESAN_PENUH : 'Tulis status. Apa KabaR hari ini?'}
      style={({ pressed }) => ({
        width: LEBAR_KARTU, height: TINGGI_KARTU, borderRadius: 18, backgroundColor: permukaan().gelap ? permukaan().aksen : permukaan().header, padding: 9,
        overflow: 'hidden', justifyContent: 'space-between', transform: [{ scale: pressed ? 0.97 : 1 }], opacity: penuh ? 0.5 : 1,
      })}
    >
      <View pointerEvents="none" style={{ position: 'absolute', width: 124, height: 124, borderRadius: 62, right: -50, top: -44, backgroundColor: 'rgba(255,255,255,0.10)' }} />
      <View pointerEvents="none" style={{ position: 'absolute', width: 86, height: 86, borderRadius: 43, left: -34, bottom: -38, backgroundColor: 'rgba(66,165,245,0.32)' }} />
      <View style={{ alignSelf: 'flex-start' }}>
        <View style={{ padding: 2, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.92)' }}>
          {saya ? <Avatar jenis="anggota" id={saya.id} v={saya.v} nama={saya.nama} ukuran={28} /> : <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#DFE5E7' }} />}
        </View>
        {penuh ? null : <TandaTambah latar={HIJAU} tepi={HIJAU_TUA} />}
      </View>
      <View>
        <Text style={{ color: '#fff', fontSize: 12.5, fontWeight: '800', lineHeight: 15 }}>{penuh ? `Batas ${MAKS_STATUS_AKTIF} status tercapai` : 'Apa KabaR hari ini?'}</Text>
        
      </View>
    </Pressable>
  )
}

/** Satu kartu kabar per orang: status terbarunya, jumlah status, dan kapan dibagikan. */
function KartuKabar({ l, fotoV, buka }: { l: StatusHarian[]; fotoV?: number; buka: (id: string) => void }) {
  const x = l[0]
  const sudah = semuaDilihat(l)
  // Buka status tertua yang belum dilihat (seperti urutan tontonan), atau yang terbaru bila semuanya sudah dilihat
  const belum = [...l].reverse().find(y => !dilihat.has(y.id))
  const w0 = warnaKartu(x.anggotaId)
  const warna = x.gaya?.latar ?? null
  const w = warna ? { latar: warna, aksen: '#fff' } : w0
  return (
    <Pressable
      onPress={() => buka(x.saya || !belum ? x.id : belum.id)}
      accessibilityRole="button"
      accessibilityLabel={`Status ${x.saya ? 'saya' : x.nama}${sudah ? ' (sudah dilihat)' : ''}: ${x.teks}`}
      style={({ pressed }) => ({
        width: LEBAR_KARTU, height: TINGGI_KARTU, borderRadius: 18, backgroundColor: w.latar, padding: 8,
        justifyContent: 'space-between', borderWidth: x.saya ? 2 : 0, borderColor: HIJAU, transform: [{ scale: pressed ? 0.97 : 1 }],
        opacity: sudah ? 0.55 : 1,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <View style={{ padding: 2, borderRadius: 22, borderWidth: 2, borderColor: w.aksen }}>
          <Avatar jenis="anggota" id={x.anggotaId} v={fotoV} nama={x.nama} ukuran={22} />
        </View>
        {l.length > 1 ? (
          <View style={{ backgroundColor: warna ? 'rgba(0,0,0,0.3)' : w.aksen, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1 }}>
            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>{l.length}</Text>
          </View>
        ) : x.suasana ? <Text style={{ fontSize: 19 }}>{x.suasana}</Text> : null}
      </View>
      <Text style={[{ fontSize: 11.5, lineHeight: 14, color: warna ? '#fff' : '#1B2733', fontWeight: '600' }, warna ? gayaHuruf(x.gaya?.huruf) : null, gayaAksara(x.teks)]} numberOfLines={2}>
        {l.length > 1 && x.suasana ? `${x.suasana} ` : ''}{x.gaya?.tautan && x.teks === x.gaya.tautan.url ? `🔗 ${x.gaya.tautan.judul}` : x.teks}
      </Text>
      <View>
        <Text style={{ fontSize: 11, fontWeight: '800', color: w.aksen }} numberOfLines={1}>{x.saya ? 'Kabar saya' : namaPendek(x.nama)}</Text>
      </View>
    </Pressable>
  )
}

/**
 * Deretan "Kabar hari ini" di beranda. Kartu pertama langsung bertanya "Apa kabar hari ini?" dan membuka lembar
 * penyusun status; sesudahnya satu kartu per orang (kabar saya lebih dulu, lalu yang terbaru).
 */
/**
 * Status dikelompokkan per orang: kabar saya dulu, lalu orang yang punya status belum dilihat (terbaru dulu),
 * lalu orang yang semua statusnya sudah dilihat (terbaru dulu). Dalam satu orang, terbaru dulu.
 */
export function kelompokStatus(daftar: StatusHarian[]) {
  const m = new Map<string, StatusHarian[]>()
  for (const x of daftar) { const l = m.get(x.anggotaId); if (l) l.push(x); else m.set(x.anggotaId, [x]) }
  return [...m.values()]
    .map(l => [...l].sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada)))
    .sort((a, b) => Number(b[0].saya) - Number(a[0].saya) || Number(semuaDilihat(a)) - Number(semuaDilihat(b)) || b[0].dibuatPada.localeCompare(a[0].dibuatPada))
}
/** Urutan tontonan status: semua status satu orang, lalu orang berikutnya (sama dengan deretan di beranda). */
export const urutanStatus = (daftar: StatusHarian[]) => kelompokStatus(daftar).flat()

export function BarisStatus({ daftar, anggota, buka, tambah, saya }: { saya?: Saya; daftar: StatusHarian[]; anggota: Anggota[]; buka: (id: string) => void; tambah: (teks: string, suasana?: string, gaya?: GayaStatus) => Promise<void> }) {
  const [menulis, setMenulis] = useState(false)
  // Satu kartu per orang (status terbarunya, plus jumlah status) supaya deretan tetap ringkas walau status sudah banyak.
  const sudahDilihat = useStatusDilihat()
  const orang = useMemo(() => kelompokStatus(daftar), [daftar, sudahDilihat.size])
  const fotoV = useMemo(() => new Map(anggota.map(a => [a.id, a.fotoV])), [anggota])
  const lain = orang.filter(l => !l[0].saya).length
  return (
    <View style={{ paddingTop: 8, paddingBottom: 6, backgroundColor: permukaan().kartu }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 6 }}>
        <Text style={{ fontSize: 13.5, fontWeight: '800', color: permukaan().teks }}>Kabar hari ini</Text>
        {lain ? <Text style={{ fontSize: 11.5, color: permukaan().teksPudar, fontWeight: '600' }}>{lain} orang berbagi</Text> : null}
      </View>
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        data={orang}
        keyExtractor={l => l[0].anggotaId}
        initialNumToRender={5}
        windowSize={5}
        contentContainerStyle={{ paddingHorizontal: 12, gap: 8 }}
        ListHeaderComponent={<KartuTulis saya={saya} buka={() => setMenulis(true)} sudahAda={orang.some(l => l[0].saya)} penuh={daftar.filter(x => x.saya).length >= MAKS_STATUS_AKTIF} />}
        renderItem={({ item: l }) => <KartuKabar l={l} fotoV={fotoV.get(l[0].anggotaId)} buka={buka} />}
      />
      <Penyusun tampil={menulis} tutup={() => setMenulis(false)} simpan={tambah} />
    </View>
  )
}

/** Satu status beserta komentarnya. */
export function DetailStatus({ status, saudara, urutan, arahMasuk, pilih, anggota, saya, muat, kirim, hapusKomentar, hapusStatus, kembali, berubah }: {
  status: StatusHarian
  /** Semua status aktif milik orang yang sama, terbaru dulu. */
  saudara: StatusHarian[]
  /** Urutan tontonan semua status (lihat `urutanStatus`): geser kiri = berikutnya, geser kanan = sebelumnya. */
  urutan: StatusHarian[]
  /** Arah datang (1 = dari kanan, -1 = dari kiri) untuk animasi masuk setelah digeser. */
  arahMasuk?: 1 | -1
  pilih: (id: string, arah?: 1 | -1) => void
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
  const { height: tinggiLayar, width: lebar } = useWindowDimensions()
  const daftarRef = useRef<FlatList<KomentarStatus>>(null)
  // Dibuka = sudah dilihat; orang yang semua statusnya sudah dilihat pindah ke belakang deretan
  useEffect(() => { tandaiDilihat(status.id, urutan) }, [status.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Geser kiri/kanan: status berikutnya/sebelumnya; habis status satu orang -> orang berikutnya; habis semua -> tutup
  const posisi = urutan.findIndex(x => x.id === status.id)
  const berikut = posisi >= 0 ? urutan[posisi + 1] : undefined
  const sebelum = posisi > 0 ? urutan[posisi - 1] : undefined
  // Panel tetangga ikut digambar di kiri/kanan, jadi saat digeser yang terlihat langsung status berikutnya
  // (bukan latar kosong). Setelah pindah, layar baru dipasang di posisi 0 sehingga tidak ada animasi masuk lagi.
  const geser = useRef(new Animated.Value(0)).current
  const pindah = useRef<(arah: 1 | -1) => void>(() => {})
  pindah.current = (arah: 1 | -1) => {
    const tujuan = arah === 1 ? berikut : sebelum
    if (!tujuan) {
      if (arah === 1) { kembali(); return }
      Animated.spring(geser, { toValue: 0, useNativeDriver: true }).start()
      return
    }
    Keyboard.dismiss()
    Animated.timing(geser, { toValue: -arah * lebar, duration: 160, useNativeDriver: true }).start(() => pilih(tujuan.id, arah))
  }
  // Berjalan sendiri: 15 detik per status lalu pindah. Berhenti selama layar ditahan/digeser, papan ketik terbuka,
  // komentar sedang diketik, atau layar digulir ke komentar.
  const [ditahan, setDitahan] = useState(false)
  const [tergulir, setTergulir] = useState(false)
  const pengendali = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderGrant: () => setDitahan(true),
    onPanResponderMove: (_, g) => geser.setValue(g.dx),
    onPanResponderRelease: (_, g) => {
      if (g.dx < -lebar * 0.22 || g.vx < -0.6) pindah.current(1)
      else if (g.dx > lebar * 0.22 || g.vx > 0.6) pindah.current(-1)
      else { Animated.spring(geser, { toValue: 0, useNativeDriver: true }).start(); setDitahan(false) }
    },
    onPanResponderTerminate: () => { Animated.spring(geser, { toValue: 0, useNativeDriver: true }).start(); setDitahan(false) },
  })).current
  // garis waktu dianimasikan di thread native (scaleX) agar tetap mulus walau JS sedang sibuk
  const jalan = useRef(new Animated.Value(0)).current
  const nilaiJalan = useRef(0)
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
  const berhenti = ditahan || papan || tergulir || !!isi.trim()
  useEffect(() => {
    if (berhenti) return
    const sisa = Math.max(0, 1 - nilaiJalan.current) * DURASI_STATUS_MS
    const a = Animated.timing(jalan, { toValue: 1, duration: sisa, easing: Easing.linear, useNativeDriver: true })
    a.start(({ finished }) => { if (finished) pindah.current(1) })
    return () => { a.stop(); jalan.stopAnimation(v => { nilaiJalan.current = v }) }
  }, [berhenti]) // eslint-disable-line react-hooks/exhaustive-deps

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
      <FlatList
        ref={daftarRef}
        data={daftar ?? []}
        refreshControl={tarik}
        scrollEventThrottle={100}
        onScroll={e => { const y = e.nativeEvent.contentOffset.y > 40; if (y !== tergulir) setTergulir(y) }}
        keyExtractor={k => k.id}
        contentContainerStyle={{ paddingBottom: 12, minHeight: tinggiLayar * 1.5 }}
        ListHeaderComponent={
          <View>
            <View style={{ backgroundColor: '#0B0D10', overflow: 'hidden' }}>
            <Animated.View {...pengendali.panHandlers} style={{ height: Math.max(380, tinggiLayar), backgroundColor: status.gaya?.latar ?? LATAR_BAWAAN, transform: [{ translateX: geser }] }}>
              {([[sebelum, -1], [berikut, 1]] as const).map(([x, sisi]) => x ? (
                <View key={x.id} pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, width: lebar, left: sisi * lebar, backgroundColor: x.gaya?.latar ?? LATAR_BAWAAN }}>
                  <PanelStatus teks={x.teks} suasana={x.suasana} gaya={x.gaya} />
                </View>
              ) : null)}
              {/* tahan untuk berhenti; lepas untuk lanjut */}
              <Pressable style={{ flex: 1 }} onPressIn={() => setDitahan(true)} onPressOut={() => setDitahan(false)} accessibilityHint="Tahan untuk menghentikan sementara">
                <PanelStatus teks={status.teks} suasana={status.suasana} gaya={status.gaya} />
              </Pressable>
              {/* garis waktu: satu ruas per status orang ini; ruas yang sedang tampil terisi selama 15 detik */}
              <View pointerEvents="none" style={{ position: 'absolute', left: 10, right: 10, top: insets.top + 2, flexDirection: 'row', gap: 4 }}>
                {saudara.map((x, i) => {
                  const kini = saudara.findIndex(y => y.id === status.id)
                  return (
                    <View key={x.id} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i < kini ? '#fff' : 'rgba(255,255,255,0.35)', overflow: 'hidden' }}>
                      {i === kini ? <Animated.View style={{ height: 3, width: '100%', backgroundColor: '#fff', transformOrigin: 'left', transform: [{ scaleX: jalan }] }} /> : null}
                    </View>
                  )
                })}
              </View>
              {berhenti && ditahan ? (
                <View pointerEvents="none" style={{ position: 'absolute', alignSelf: 'center', bottom: insets.bottom + 64, backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5 }}>
                  <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>Berhenti sejenak</Text>
                </View>
              ) : null}
              {/* status memenuhi layar; komentar & kolom balasan muncul setelah digeser ke atas */}
              {!tergulir ? (
                <Pressable
                  onPress={() => daftarRef.current?.scrollToOffset({ offset: tinggiLayar * 0.45, animated: true })}
                  hitSlop={12}
                  accessibilityRole="button"
                  accessibilityLabel={status.saya ? 'Lihat komentar' : 'Balas status'}
                  style={{ position: 'absolute', alignSelf: 'center', bottom: insets.bottom + 14, alignItems: 'center', paddingHorizontal: 16, paddingVertical: 4 }}
                >
                  <Text style={{ color: '#fff', fontSize: 18, lineHeight: 18 }}>⌃</Text>
                  <Text style={{ color: '#fff', fontSize: 12.5, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 3 }}>
                    {status.saya ? `Komentar${daftar?.length ? ` (${daftar.length})` : ''}` : daftar?.length ? `Balas · ${daftar.length} komentar` : 'Balas'}
                  </Text>
                </Pressable>
              ) : null}
              {/* tampilan penuh: kontrol menumpang di atas warna status, tanpa header aplikasi */}
              <View style={{ position: 'absolute', left: 6, top: insets.top + 6, right: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TombolKembali onPress={kembali} />
                <Avatar jenis="anggota" id={status.anggotaId} v={anggota.find(a => a.id === status.anggotaId)?.fotoV} nama={status.nama} ukuran={36} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14.5, fontWeight: '700', color: '#fff' }} numberOfLines={1}>{status.saya ? 'Status saya' : status.nama}</Text>
                  <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)' }} numberOfLines={1}>{waktuDaftar(new Date(status.dibuatPada).getTime())} · {sisaWaktu(status.kedaluwarsa)}</Text>
                </View>
                {urutan.length > 1 ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <Pressable disabled={!sebelum} onPress={() => pindah.current(-1)} hitSlop={10} accessibilityLabel="Status sebelumnya" style={{ opacity: sebelum ? 1 : 0.35 }}><Text style={{ color: '#fff', fontSize: 22 }}>‹</Text></Pressable>
                    {saudara.length > 1 ? <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>{saudara.findIndex(x => x.id === status.id) + 1}/{saudara.length}</Text> : null}
                    <Pressable onPress={() => pindah.current(1)} hitSlop={10} accessibilityLabel={berikut ? 'Status berikutnya' : 'Tutup'}><Text style={{ color: '#fff', fontSize: 22 }}>›</Text></Pressable>
                  </View>
                ) : null}
                {hapusStatus ? (
                  <Pressable
                    hitSlop={12}
                    onPress={() => Alert.alert('Hapus status?', 'Komentar pada status ini juga ikut terhapus.', [
                      { text: 'Batal', style: 'cancel' },
                      { text: 'Hapus', style: 'destructive', onPress: () => hapusStatus().then(kembali).catch(e => Alert.alert('Gagal menghapus', (e as Error).message || 'Periksa koneksi lalu coba lagi.')) },
                    ])}
                  ><IkonSampah ukuran={22} /></Pressable>
                ) : null}
              </View>
            </Animated.View>
            </View>
          <View style={{ backgroundColor: permukaan().kartu, margin: 12, borderRadius: 16, padding: 16, elevation: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: permukaan().teksPudar, marginTop: 16 }}>{status.saya ? 'Komentar' : 'Komentar Anda'}{daftar ? ` (${daftar.length})` : ''}</Text>
            {!status.saya ? <Text style={{ fontSize: 12, color: permukaan().teksPudar, marginTop: 4 }}>Komentar bersifat pribadi: hanya Anda dan {status.nama} yang bisa membacanya.</Text> : null}
            {galat ? <Text style={{ color: '#E53935', marginTop: 8 }}>{galat}</Text> : null}
            {!daftar && !galat ? <ActivityIndicator style={{ marginTop: 12 }} color={HIJAU_TUA} /> : null}
            {daftar && !daftar.length ? <Text style={{ color: permukaan().teksPudar, marginTop: 8 }}>{status.saya ? 'Belum ada komentar.' : 'Anda belum berkomentar.'}</Text> : null}
          </View>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable onLongPress={() => hapus(item)} style={{ flexDirection: 'row', gap: 10, marginHorizontal: 12, marginBottom: 8, backgroundColor: permukaan().kartu, borderRadius: 14, padding: 12 }}>
            <Avatar jenis="anggota" id={item.anggotaId} v={anggota.find(a => a.id === item.anggotaId)?.fotoV} nama={item.nama} ukuran={34} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Text style={{ flex: 1, fontSize: 13.5, fontWeight: '700', color: permukaan().teks }} numberOfLines={1}>{item.anggotaId === saya ? 'Anda' : item.nama}</Text>
                <Text style={{ fontSize: 11.5, color: permukaan().teksPudar }}>{waktuDaftar(new Date(item.dibuatPada).getTime())}</Text>
              </View>
              <Text style={{ fontSize: 15, color: permukaan().teks, marginTop: 2 }}>{item.teks}</Text>
            </View>
          </Pressable>
        )}
      />
      {tergulir || papan || !!isi.trim() ? <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, paddingBottom: papan ? 10 : 10 + insets.bottom, backgroundColor: permukaan().kartu, borderTopWidth: 1, borderTopColor: permukaan().garis }}>
        <TextInput
          value={isi}
          onChangeText={setIsi}
          maxLength={300}
          multiline
          placeholder={status.saya ? 'Tulis komentar…' : `Balas status ${status.nama}…`}
          placeholderTextColor={permukaan().teksPudar}
          style={{ flex: 1, maxHeight: 110, fontSize: 15.5, color: permukaan().teks, backgroundColor: permukaan().kolom, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9 }}
        />
        <Pressable onPress={kirimKomentar} disabled={sibuk || !isi.trim()} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: HIJAU_TUA, alignItems: 'center', justifyContent: 'center', opacity: sibuk || !isi.trim() ? 0.5 : 1 }}>
          {sibuk ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 18 }}>➤</Text>}
        </Pressable>
      </View> : null}
    </KeyboardAvoidingView>
  )
}
