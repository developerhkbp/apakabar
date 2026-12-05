import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from 'react-native'
import { ABU, GARIS, HIJAU, HIJAU_TUA, MERAH, s, TEKS, waktuDaftar } from '../gaya'
import type { Lampiran } from '../konten'
import { IsiLampiran, Penampil, pilihDokumen, pilihFotoVideo, unggahSemua, ukuranTeks } from '../lampiran'
import {
  aksiPengumuman, berandaPengumuman, buatPengumuman, detailPengumuman, hapusPengumuman, hitungPenerima, kelolaPengumuman, pilihanSasaran, ubahPengumuman,
  type Anggota, type IsiPengumuman, type LampiranPengumuman, type Pengumuman, type PilihanSasaran, type SasaranPengumuman, type StatusPengumuman,
} from '../server'
import { TombolKembali } from '../ui'
import { Kontak } from './Kontak'
import { LambangKanal } from './Kanal'

type Unggah = (uri: string) => Promise<{ id: string; kunci: string; iv: string; ukuran: number }>
type Ambil = (l: Lampiran) => Promise<string>

const LABEL_STATUS: Record<StatusPengumuman, { teks: string; warna: string; latar: string }> = {
  DRAFT: { teks: 'Draft', warna: '#5F6B76', latar: '#E9EDF1' },
  USULAN: { teks: 'Menunggu persetujuan', warna: '#9A6700', latar: '#FFF4D6' },
  DITOLAK: { teks: 'Dikembalikan', warna: MERAH, latar: '#FDECEA' },
  RILIS: { teks: 'Dirilis', warna: '#1B7F3B', latar: '#E3F5E9' },
}

function Cip({ st }: { st: StatusPengumuman }) {
  const l = LABEL_STATUS[st]
  return <View style={{ backgroundColor: l.latar, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 }}><Text style={{ color: l.warna, fontSize: 11, fontWeight: '800' }}>{l.teks}</Text></View>
}

const tanggal = (iso: string | null) => (iso ? waktuDaftar(Date.parse(iso)) : '')

// ── Teks kaya sederhana (markdown kecil) ──────────────────────────────────────

/** Potongan sebaris: **tebal**, _miring_, [teks](url), dan tautan polos. */
function Sebaris({ teks, gaya }: { teks: string; gaya?: object }) {
  const bagian: ReactNode[] = []
  const pola = /\*\*(.+?)\*\*|_(.+?)_|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s)]+)/g
  let akhir = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = pola.exec(teks))) {
    if (m.index > akhir) bagian.push(teks.slice(akhir, m.index))
    if (m[1] !== undefined) bagian.push(<Text key={i++} style={{ fontWeight: '800' }}>{m[1]}</Text>)
    else if (m[2] !== undefined) bagian.push(<Text key={i++} style={{ fontStyle: 'italic' }}>{m[2]}</Text>)
    else {
      const url = m[4] ?? m[5]
      bagian.push(<Text key={i++} style={{ color: '#0B57D0', textDecorationLine: 'underline' }} onPress={() => Linking.openURL(url).catch(() => {})}>{m[3] ?? url}</Text>)
    }
    akhir = m.index + m[0].length
  }
  if (akhir < teks.length) bagian.push(teks.slice(akhir))
  return <Text style={[{ fontSize: 15.5, lineHeight: 23, color: TEKS }, gaya]}>{bagian}</Text>
}

export function TeksKaya({ isi }: { isi: string }) {
  const baris = isi.replace(/\r/g, '').split('\n')
  return (
    <View style={{ gap: 6 }}>
      {baris.map((b, i) => {
        if (!b.trim()) return <View key={i} style={{ height: 4 }} />
        const h = b.match(/^(#{1,3})\s+(.*)$/)
        if (h) return <Sebaris key={i} teks={h[2]} gaya={{ fontSize: h[1].length === 1 ? 21 : h[1].length === 2 ? 18 : 16.5, fontWeight: '800', lineHeight: 27, marginTop: 4 }} />
        const d = b.match(/^\s*[-*•]\s+(.*)$/)
        if (d) return <View key={i} style={{ flexDirection: 'row', gap: 8, paddingLeft: 4 }}><Text style={{ fontSize: 15.5, lineHeight: 23, color: TEKS }}>•</Text><View style={{ flex: 1 }}><Sebaris teks={d[1]} /></View></View>
        const n = b.match(/^\s*(\d+)[.)]\s+(.*)$/)
        if (n) return <View key={i} style={{ flexDirection: 'row', gap: 8, paddingLeft: 4 }}><Text style={{ fontSize: 15.5, lineHeight: 23, color: TEKS, minWidth: 18 }}>{n[1]}.</Text><View style={{ flex: 1 }}><Sebaris teks={n[2]} /></View></View>
        const q = b.match(/^>\s?(.*)$/)
        if (q) return <View key={i} style={{ borderLeftWidth: 3, borderLeftColor: HIJAU, paddingLeft: 10 }}><Sebaris teks={q[1]} gaya={{ color: '#3B4A57', fontStyle: 'italic' }} /></View>
        return <Sebaris key={i} teks={b} />
      })}
    </View>
  )
}

/** Ringkasan polos (tanpa tanda markdown) untuk kartu beranda. */
const polos = (isi: string) => isi.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|__|^#+\s*|^\s*[-*•]\s+|^>\s?/gm, '').replace(/_(.+?)_/g, '$1').replace(/\s+/g, ' ').trim()

// ── Tab beranda pengumuman ────────────────────────────────────────────────────

export function TabPengumuman({ token, header, buka, kelola, ambil }: {
  token: string
  header: ReactNode
  buka: (id: string) => void
  kelola: () => void
  ambil: Ambil
}) {
  const [daftar, setDaftar] = useState<Pengumuman[] | null>(null)
  const [bolehKelola, setBolehKelola] = useState(false)
  const [galat, setGalat] = useState('')
  const [segar, setSegar] = useState(false)
  const muat = useCallback(async () => {
    try {
      const [b, k] = await Promise.all([berandaPengumuman(token), kelolaPengumuman(token).catch(() => null)])
      setDaftar(b)
      setBolehKelola(!!k?.kanal.length)
      setGalat('')
    } catch (e) { setGalat((e as Error).message) }
  }, [token])
  useEffect(() => { muat() }, [muat])
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={segar} onRefresh={async () => { setSegar(true); await muat(); setSegar(false) }} />}
    >
      {header}
      {bolehKelola ? (
        <Pressable onPress={kelola} style={({ pressed }) => ({ marginHorizontal: 12, marginTop: 10, marginBottom: 4, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: pressed ? '#DCEBFA' : '#E8F2FC', borderWidth: 1, borderColor: '#CFE3F8' })}>
          <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: HIJAU_TUA, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontSize: 22, fontWeight: '700', marginTop: -2 }}>+</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '800', color: HIJAU_TUA }}>Buat & kelola pengumuman</Text>
            <Text style={{ fontSize: 12.5, color: '#3B5A78' }}>Draft, usulan, dan persetujuan biro Anda</Text>
          </View>
        </Pressable>
      ) : null}
      {daftar === null && !galat ? <ActivityIndicator style={{ marginTop: 40 }} color={HIJAU_TUA} /> : null}
      {galat ? <Text style={s.kosong}>{galat}</Text> : null}
      {daftar && !daftar.length ? (
        <View style={{ marginHorizontal: 14, marginTop: 16, backgroundColor: '#fff', borderRadius: 22, padding: 22, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: '#EBEFF3' }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: '#111B21' }}>Belum ada pengumuman</Text>
          <Text style={{ fontSize: 13.5, color: ABU, textAlign: 'center', lineHeight: 19 }}>Pengumuman resmi dari biro-biro HKBP akan muncul di sini.</Text>
        </View>
      ) : null}
      {(daftar ?? []).map(p => <KartuPengumuman key={p.id} p={p} onPress={() => buka(p.id)} ambil={ambil} />)}
    </ScrollView>
  )
}

function KartuPengumuman({ p, onPress, ambil, tampilStatus }: { p: Pengumuman; onPress: () => void; ambil: Ambil; tampilStatus?: boolean }) {
  const media = p.lampiran.filter((l): l is { jenis: 'berkas' } & Lampiran => l.jenis === 'berkas' && (l.m.startsWith('image/') || l.m.startsWith('video/')))
  const jumlahLain = p.lampiran.length - media.length
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ marginHorizontal: 12, marginVertical: 5, borderRadius: 20, backgroundColor: pressed ? '#F6F9FC' : '#fff', borderWidth: 1, borderColor: '#EBEFF3', padding: 14, gap: 8 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <LambangKanal nama={p.kanalNama} ukuran={34} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', color: HIJAU_TUA, fontSize: 13 }} numberOfLines={1}>{p.kanalNama}</Text>
          <Text style={{ fontSize: 12, color: ABU }}>{p.status === 'RILIS' ? tanggal(p.dirilisPada) : `Diubah ${tanggal(p.diubahPada)} · ${p.pembuat.nama}`}</Text>
        </View>
        {tampilStatus || p.status !== 'RILIS' ? <Cip st={p.status} /> : null}
      </View>
      <Text style={{ fontSize: 17, fontWeight: '800', color: '#111B21', lineHeight: 23 }}>{p.judul}</Text>
      {p.isi ? <Text style={{ color: '#3B4A57', lineHeight: 20 }} numberOfLines={3}>{polos(p.isi)}</Text> : null}
      {media.length ? <IsiLampiran daftar={media.slice(0, 4)} buka={onPress} ambil={ambil} /> : null}
      {jumlahLain > 0 ? <Text style={{ fontSize: 12.5, color: ABU }}>📎 {jumlahLain} lampiran lain</Text> : null}
    </Pressable>
  )
}

// ── Detail ────────────────────────────────────────────────────────────────────

export function LayarPengumuman({ token, id, kembali, sunting, ambil }: { token: string; id: string; kembali: () => void; sunting: (p: Pengumuman) => void; ambil: Ambil }) {
  const [p, setP] = useState<Pengumuman | null>(null)
  const [galat, setGalat] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [lihat, setLihat] = useState<Lampiran | null>(null)
  useEffect(() => { detailPengumuman(token, id).then(setP).catch(e => setGalat((e as Error).message)) }, [token, id])

  const jalankan = async (aksi: 'ajukan' | 'tarik' | 'rilis' | 'tolak', catatan?: string) => {
    setSibuk(true)
    try {
      const r = await aksiPengumuman(token, id, aksi, catatan)
      setP(r)
      if (aksi === 'rilis') Alert.alert('Pengumuman dirilis', `Dikirim kepada ${r.jumlahPenerima ?? 0} anggota.`)
    } catch (e) { Alert.alert('Gagal', (e as Error).message) } finally { setSibuk(false) }
  }
  const konfirmasiRilis = () => Alert.alert('Rilis pengumuman ini?', 'Semua penerima sasaran akan menerima notifikasi. Pengumuman yang sudah dirilis tidak dapat diubah.', [
    { text: 'Batal', style: 'cancel' }, { text: 'Rilis', onPress: () => jalankan('rilis') },
  ])
  const tolak = () => Alert.prompt
    ? Alert.prompt('Kembalikan usulan', 'Tulis catatan untuk pembuat (opsional).', c => jalankan('tolak', c ?? ''))
    : Alert.alert('Kembalikan usulan?', 'Usulan dikembalikan ke pembuat untuk diperbaiki.', [{ text: 'Batal', style: 'cancel' }, { text: 'Kembalikan', style: 'destructive', onPress: () => jalankan('tolak') }])
  const hapus = () => Alert.alert('Hapus pengumuman?', 'Tindakan ini tidak dapat dibatalkan.', [
    { text: 'Batal', style: 'cancel' },
    { text: 'Hapus', style: 'destructive', onPress: async () => { try { await hapusPengumuman(token, id); kembali() } catch (e) { Alert.alert('Gagal', (e as Error).message) } } },
  ])

  if (lihat) return <Penampil l={lihat} ambil={ambil} tutup={() => setLihat(null)} />
  const berkas = (p?.lampiran ?? []).filter((l): l is { jenis: 'berkas' } & Lampiran => l.jenis === 'berkas')
  const tautan = (p?.lampiran ?? []).filter((l): l is { jenis: 'tautan'; url: string; judul?: string } => l.jenis === 'tautan')
  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <View style={{ flex: 1 }}>
          <Text style={s.judul} numberOfLines={1}>Pengumuman</Text>
          <Text style={s.subjudul} numberOfLines={1}>{p?.kanalNama ?? ''}</Text>
        </View>
      </View>
      {!p ? (galat ? <Text style={s.kosong}>{galat}</Text> : <ActivityIndicator style={{ marginTop: 40 }} color={HIJAU_TUA} />) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <LambangKanal nama={p.kanalNama} ukuran={40} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: HIJAU_TUA }}>{p.kanalNama}</Text>
              <Text style={{ fontSize: 12.5, color: ABU }}>{p.status === 'RILIS' ? `Dirilis ${tanggal(p.dirilisPada)}` : `Oleh ${p.pembuat.nama} · diubah ${tanggal(p.diubahPada)}`}</Text>
            </View>
            {p.status !== 'RILIS' ? <Cip st={p.status} /> : null}
          </View>
          {p.status === 'DITOLAK' && p.catatan ? (
            <View style={{ backgroundColor: '#FDECEA', borderRadius: 14, padding: 12 }}><Text style={{ color: MERAH, fontWeight: '700' }}>Catatan pimpinan</Text><Text style={{ color: TEKS }}>{p.catatan}</Text></View>
          ) : null}
          <Text style={{ fontSize: 23, fontWeight: '800', color: '#111B21', lineHeight: 30 }}>{p.judul}</Text>
          {p.isi ? <TeksKaya isi={p.isi} /> : null}
          {berkas.length ? <IsiLampiran daftar={berkas} buka={setLihat} ambil={ambil} /> : null}
          {tautan.map((t, i) => (
            <Pressable key={i} onPress={() => Linking.openURL(t.url).catch(() => {})} style={{ borderRadius: 14, borderWidth: 1, borderColor: GARIS, backgroundColor: '#fff', padding: 12 }}>
              <Text style={{ fontWeight: '700', color: '#0B57D0' }} numberOfLines={1}>🔗 {t.judul || t.url}</Text>
              {t.judul ? <Text style={{ fontSize: 12, color: ABU }} numberOfLines={1}>{t.url}</Text> : null}
            </Pressable>
          ))}
          {p.status !== 'RILIS' ? <RingkasSasaran sasaran={p.sasaran} token={token} /> : null}
          {sibuk ? <ActivityIndicator color={HIJAU_TUA} /> : null}
          <View style={{ gap: 8 }}>
            {p.bolehSunting ? <TombolAksi label="Sunting" onPress={() => sunting(p)} /> : null}
            {(p.status === 'DRAFT' || p.status === 'DITOLAK') && p.bolehSunting && !p.bolehRilis ? <TombolAksi label="Ajukan untuk disetujui" utama onPress={() => jalankan('ajukan')} /> : null}
            {p.status === 'USULAN' && !p.bolehRilis ? <TombolAksi label="Tarik kembali ke draft" onPress={() => jalankan('tarik')} /> : null}
            {p.bolehRilis ? <TombolAksi label="Rilis sekarang" utama onPress={konfirmasiRilis} /> : null}
            {p.bolehRilis && p.status === 'USULAN' ? <TombolAksi label="Kembalikan ke pembuat" bahaya onPress={tolak} /> : null}
            {p.status !== 'RILIS' && (p.bolehSunting || p.bolehRilis) ? <TombolAksi label="Hapus" bahaya onPress={hapus} /> : null}
          </View>
        </ScrollView>
      )}
    </View>
  )
}

function TombolAksi({ label, onPress, utama, bahaya }: { label: string; onPress: () => void; utama?: boolean; bahaya?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ borderRadius: 16, paddingVertical: 13, alignItems: 'center', backgroundColor: utama ? (pressed ? '#1565C0' : '#1976D2') : pressed ? '#EEF2F6' : '#fff', borderWidth: utama ? 0 : 1, borderColor: bahaya ? '#F5C2C0' : GARIS })}>
      <Text style={{ fontWeight: '700', fontSize: 15, color: utama ? '#fff' : bahaya ? MERAH : HIJAU_TUA }}>{label}</Text>
    </Pressable>
  )
}

function RingkasSasaran({ sasaran, token }: { sasaran: SasaranPengumuman; token: string }) {
  const [n, setN] = useState<number | null>(null)
  useEffect(() => { hitungPenerima(token, sasaran).then(r => setN(r.jumlah)).catch(() => {}) }, [token, sasaran])
  const bagian = sasaran.semua ? ['Semua anggota'] : [
    ...(sasaran.kunci ?? []).map(k => k.replace(/^[A-Z_]+:/, '')),
    ...((sasaran.orang?.length ?? 0) ? [`${sasaran.orang!.length} orang dipilih`] : []),
  ]
  return (
    <View style={{ backgroundColor: '#F4F7FA', borderRadius: 14, padding: 12, gap: 2 }}>
      <Text style={{ fontWeight: '700', color: TEKS }}>Sasaran{n !== null ? ` · ${n} penerima` : ''}</Text>
      <Text style={{ color: ABU, fontSize: 13 }} numberOfLines={3}>{bagian.length ? bagian.join(', ') : 'Belum dipilih'}</Text>
    </View>
  )
}

// ── Kelola (draft, usulan, persetujuan) ───────────────────────────────────────

export function KelolaPengumuman({ token, kembali, buka, buat, ambil }: {
  token: string
  kembali: () => void
  buka: (id: string) => void
  buat: (kanal: { id: string; nama: string; sayaPimpinan: boolean }) => void
  ambil: Ambil
}) {
  const [d, setD] = useState<Awaited<ReturnType<typeof kelolaPengumuman>> | null>(null)
  const [galat, setGalat] = useState('')
  const [segar, setSegar] = useState(false)
  const muat = useCallback(() => kelolaPengumuman(token).then(x => { setD(x); setGalat('') }).catch(e => setGalat((e as Error).message)), [token])
  useEffect(() => { muat() }, [muat])
  const pilihKanal = () => {
    const k = d?.kanal ?? []
    if (k.length === 1) return buat(k[0])
    Alert.alert('Pengumuman dari biro mana?', undefined, [...k.slice(0, 8).map(x => ({ text: x.nama, onPress: () => buat(x) })), { text: 'Batal', style: 'cancel' as const }])
  }
  const kelompok: { label: string; isi: Pengumuman[] }[] = d ? [
    { label: 'MENUNGGU PERSETUJUAN', isi: d.pengumuman.filter(p => p.status === 'USULAN') },
    { label: 'DRAFT & DIKEMBALIKAN', isi: d.pengumuman.filter(p => p.status === 'DRAFT' || p.status === 'DITOLAK') },
    { label: 'SUDAH DIRILIS', isi: d.pengumuman.filter(p => p.status === 'RILIS').slice(0, 30) },
  ] : []
  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <View style={{ flex: 1 }}>
          <Text style={s.judul}>Kelola pengumuman</Text>
          <Text style={s.subjudul} numberOfLines={1}>{d ? d.kanal.map(k => k.nama).join(', ') : ''}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }} refreshControl={<RefreshControl refreshing={segar} onRefresh={async () => { setSegar(true); await muat(); setSegar(false) }} />}>
        {galat ? <Text style={s.kosong}>{galat}</Text> : null}
        {!d && !galat ? <ActivityIndicator style={{ marginTop: 40 }} color={HIJAU_TUA} /> : null}
        {d?.kanal.length ? (
          <View style={{ padding: 12 }}><TombolAksi label="+ Buat pengumuman baru" utama onPress={pilihKanal} /></View>
        ) : null}
        {kelompok.map(k => (k.isi.length ? (
          <View key={k.label}>
            <Text style={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 6, fontSize: 12, fontWeight: '800', color: '#8696A0', letterSpacing: 0.6 }}>{k.label}</Text>
            {k.isi.map(p => <KartuPengumuman key={p.id} p={p} onPress={() => buka(p.id)} ambil={ambil} tampilStatus />)}
          </View>
        ) : null))}
        {d && !d.pengumuman.length ? <Text style={s.kosong}>Belum ada draft atau usulan.</Text> : null}
      </ScrollView>
    </View>
  )
}

// ── Editor ────────────────────────────────────────────────────────────────────

export function EditorPengumuman({ token, kanal, awal, anggota, kembali, selesai, unggah }: {
  token: string
  kanal: { id: string; nama: string; sayaPimpinan: boolean }
  awal?: Pengumuman
  anggota: Anggota[]
  kembali: () => void
  selesai: (id: string) => void
  unggah: Unggah
}) {
  const [judul, setJudul] = useState(awal?.judul ?? '')
  const [isi, setIsi] = useState(awal?.isi ?? '')
  const [pilih, setPilih] = useState({ start: 0, end: 0 })
  const [lampiran, setLampiran] = useState<LampiranPengumuman[]>(awal?.lampiran ?? [])
  const [sasaran, setSasaran] = useState<SasaranPengumuman>(awal?.sasaran ?? {})
  const [sibuk, setSibuk] = useState('')
  const [bukaSasaran, setBukaSasaran] = useState(false)
  const [tautan, setTautan] = useState<{ url: string; judul: string } | null>(null)

  const format = (kiri: string, kanan = kiri, contoh = 'teks') => {
    const { start, end } = pilih
    const dipilih = isi.slice(start, end) || contoh
    setIsi(isi.slice(0, start) + kiri + dipilih + kanan + isi.slice(end))
  }
  const awalBaris = (tanda: string) => {
    const mulai = isi.lastIndexOf('\n', Math.max(0, pilih.start - 1)) + 1
    setIsi(isi.slice(0, mulai) + tanda + isi.slice(mulai))
  }
  const tambahBerkas = async (dokumen: boolean) => {
    const sudah = lampiran.filter(l => l.jenis === 'berkas').length
    const r = dokumen ? await pilihDokumen(sudah) : await pilihFotoVideo(sudah)
    if (r.ditolak.length) Alert.alert('Sebagian berkas tidak dapat dilampirkan', r.ditolak.join('\n'))
    if (!r.lolos.length) return
    try {
      const hasil = await unggahSemua(unggah, r.lolos, (n, t) => setSibuk(`Mengunggah ${n}/${t}…`))
      setLampiran(x => [...x, ...hasil.map(l => ({ jenis: 'berkas' as const, ...l }))])
    } catch (e) { Alert.alert('Gagal mengunggah', (e as Error).message) } finally { setSibuk('') }
  }
  const data = (): IsiPengumuman => ({ judul: judul.trim(), isi, lampiran, sasaran })
  const simpan = async (lanjut?: 'ajukan' | 'rilis') => {
    if (!judul.trim()) return Alert.alert('Judul wajib diisi')
    setSibuk('Menyimpan…')
    try {
      let p = awal ? await ubahPengumuman(token, awal.id, data()) : await buatPengumuman(token, kanal.id, data())
      if (lanjut) {
        p = await aksiPengumuman(token, p.id, lanjut)
        if (lanjut === 'rilis') Alert.alert('Pengumuman dirilis', `Dikirim kepada ${p.jumlahPenerima ?? 0} anggota.`)
      }
      selesai(p.id)
    } catch (e) { Alert.alert('Gagal', (e as Error).message) } finally { setSibuk('') }
  }

  if (bukaSasaran) return <PemilihSasaran token={token} anggota={anggota} awal={sasaran} kembali={() => setBukaSasaran(false)} pakai={x => { setSasaran(x); setBukaSasaran(false) }} />

  const berkas = lampiran.filter((l): l is { jenis: 'berkas' } & Lampiran => l.jenis === 'berkas')
  const kosongSasaran = !sasaran.semua && !(sasaran.kunci?.length) && !(sasaran.orang?.length)
  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={() => Alert.alert('Tutup editor?', 'Perubahan yang belum disimpan akan hilang.', [{ text: 'Batal', style: 'cancel' }, { text: 'Tutup', style: 'destructive', onPress: kembali }])} />
        <View style={{ flex: 1 }}>
          <Text style={s.judul}>{awal ? 'Sunting pengumuman' : 'Pengumuman baru'}</Text>
          <Text style={s.subjudul} numberOfLines={1}>{kanal.nama}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 80 }} keyboardShouldPersistTaps="handled">
        <TextInput style={[s.input, { fontSize: 18, fontWeight: '700' }]} value={judul} onChangeText={setJudul} placeholder="Judul pengumuman" maxLength={200} />
        <View style={{ backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: GARIS, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 6, borderBottomWidth: 1, borderBottomColor: GARIS, backgroundColor: '#F7F9FB' }}>
            {[
              { l: 'B', f: () => format('**'), g: { fontWeight: '900' as const } },
              { l: 'I', f: () => format('_'), g: { fontStyle: 'italic' as const } },
              { l: 'H', f: () => awalBaris('## '), g: { fontWeight: '800' as const } },
              { l: '•', f: () => awalBaris('- '), g: {} },
              { l: '1.', f: () => awalBaris('1. '), g: {} },
              { l: '❝', f: () => awalBaris('> '), g: {} },
              { l: '🔗', f: () => setTautan({ url: 'https://', judul: isi.slice(pilih.start, pilih.end) }), g: {} },
            ].map(b => (
              <Pressable key={b.l} onPress={b.f} style={({ pressed }) => ({ minWidth: 38, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? '#E1E8EF' : '#fff', borderWidth: 1, borderColor: GARIS })}>
                <Text style={[{ fontSize: 15, color: TEKS }, b.g]}>{b.l}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            style={{ minHeight: 180, padding: 12, fontSize: 15.5, lineHeight: 22, color: TEKS, textAlignVertical: 'top' }}
            value={isi}
            onChangeText={setIsi}
            onSelectionChange={e => setPilih(e.nativeEvent.selection)}
            placeholder={'Isi pengumuman…\n\nGunakan tombol di atas untuk huruf tebal, miring, judul, daftar, kutipan, dan tautan.'}
            multiline
          />
        </View>
        {tautan ? (
          <View style={{ backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: GARIS, padding: 12, gap: 8 }}>
            <Text style={{ fontWeight: '700' }}>Sisipkan tautan</Text>
            <TextInput style={[s.input, { fontSize: 15 }]} value={tautan.judul} onChangeText={j => setTautan({ ...tautan, judul: j })} placeholder="Teks tautan (opsional)" />
            <TextInput style={[s.input, { fontSize: 15 }]} value={tautan.url} onChangeText={u => setTautan({ ...tautan, url: u })} placeholder="https://" autoCapitalize="none" keyboardType="url" />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}><TombolAksi label="Batal" onPress={() => setTautan(null)} /></View>
              <View style={{ flex: 1 }}><TombolAksi label="Di dalam teks" onPress={() => {
                if (!/^https?:\/\/\S+\.\S+/.test(tautan.url)) return Alert.alert('Alamat tautan belum benar')
                const { start, end } = pilih
                setIsi(isi.slice(0, start) + `[${tautan.judul || tautan.url}](${tautan.url})` + isi.slice(end))
                setTautan(null)
              }} /></View>
              <View style={{ flex: 1 }}><TombolAksi label="Sebagai lampiran" utama onPress={() => {
                if (!/^https?:\/\/\S+\.\S+/.test(tautan.url)) return Alert.alert('Alamat tautan belum benar')
                setLampiran(x => [...x, { jenis: 'tautan', url: tautan.url, judul: tautan.judul || undefined }])
                setTautan(null)
              }} /></View>
            </View>
          </View>
        ) : null}

        <Text style={{ fontWeight: '800', color: TEKS, marginTop: 4 }}>Lampiran</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><TombolAksi label="Foto / video" onPress={() => tambahBerkas(false)} /></View>
          <View style={{ flex: 1 }}><TombolAksi label="Dokumen" onPress={() => tambahBerkas(true)} /></View>
          <View style={{ flex: 1 }}><TombolAksi label="Tautan" onPress={() => setTautan({ url: 'https://', judul: '' })} /></View>
        </View>
        {lampiran.map((l, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: GARIS, padding: 10 }}>
            <Text style={{ fontSize: 18 }}>{l.jenis === 'tautan' ? '🔗' : l.m.startsWith('image/') ? '🖼️' : l.m.startsWith('video/') ? '🎥' : '📄'}</Text>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ color: TEKS, fontWeight: '600' }}>{l.jenis === 'tautan' ? l.judul || l.url : l.n}</Text>
              {l.jenis === 'berkas' ? <Text style={{ fontSize: 12, color: ABU }}>{ukuranTeks(l.u)}</Text> : null}
            </View>
            <Pressable hitSlop={10} onPress={() => setLampiran(x => x.filter((_, j) => j !== i))}><Text style={{ color: MERAH, fontWeight: '700' }}>Hapus</Text></Pressable>
          </View>
        ))}
        {berkas.length ? <Text style={{ fontSize: 12, color: ABU }}>{berkas.length} berkas terenkripsi</Text> : null}

        <Text style={{ fontWeight: '800', color: TEKS, marginTop: 4 }}>Kepada</Text>
        <Pressable onPress={() => setBukaSasaran(true)} style={{ borderRadius: 16, borderWidth: 1, borderColor: kosongSasaran ? '#F5C2C0' : GARIS, backgroundColor: '#fff' }}>
          <RingkasSasaran sasaran={sasaran} token={token} />
          <Text style={{ color: '#1976D2', fontWeight: '700', padding: 12, paddingTop: 0 }}>{kosongSasaran ? 'Pilih penerima' : 'Ubah penerima'}</Text>
        </Pressable>

        {sibuk ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={HIJAU_TUA} /><Text style={{ color: ABU }}>{sibuk}</Text></View> : (
          <View style={{ gap: 8, marginTop: 6 }}>
            {kanal.sayaPimpinan ? <TombolAksi label="Simpan & rilis" utama onPress={() => Alert.alert('Rilis pengumuman ini?', 'Semua penerima akan mendapat notifikasi.', [{ text: 'Batal', style: 'cancel' }, { text: 'Rilis', onPress: () => simpan('rilis') }])} /> : null}
            {!kanal.sayaPimpinan && awal?.status !== 'USULAN' ? <TombolAksi label="Simpan & ajukan ke pimpinan" utama onPress={() => simpan('ajukan')} /> : null}
            <TombolAksi label={awal?.status === 'USULAN' ? 'Simpan perubahan' : 'Simpan sebagai draft'} onPress={() => simpan()} />
          </View>
        )}
      </ScrollView>
    </View>
  )
}

// ── Pemilih sasaran ───────────────────────────────────────────────────────────

const JUDUL_JENIS: Record<string, string> = {
  PELAYAN: 'Pelayan', TOHONAN: 'Berdasarkan tohonan', DISTRIK: 'Distrik', CALON: 'Calon pelayan', LPP: 'Berdasarkan LPP',
  PEGAWAI: 'Pegawai', UNIT: 'Unit kerja pegawai', KANTOR_PUSAT: 'Kantor pusat',
}
const URUTAN_JENIS = ['PELAYAN', 'CALON', 'PEGAWAI', 'KANTOR_PUSAT', 'TOHONAN', 'LPP', 'DISTRIK', 'UNIT']

function PemilihSasaran({ token, anggota, awal, kembali, pakai }: { token: string; anggota: Anggota[]; awal: SasaranPengumuman; kembali: () => void; pakai: (s: SasaranPengumuman) => void }) {
  const [pilihan, setPilihan] = useState<PilihanSasaran[] | null>(null)
  const [semua, setSemua] = useState(!!awal.semua)
  const [kunci, setKunci] = useState<Set<string>>(new Set(awal.kunci ?? []))
  const [orang, setOrang] = useState<string[]>(awal.orang ?? [])
  const [cari, setCari] = useState('')
  const [tambahOrang, setTambahOrang] = useState(false)
  const [jumlah, setJumlah] = useState<number | null>(null)
  useEffect(() => { pilihanSasaran(token).then(setPilihan).catch(e => Alert.alert('Gagal memuat pilihan', (e as Error).message)) }, [token])
  const sasaran = useMemo<SasaranPengumuman>(() => ({ semua, kunci: [...kunci], orang }), [semua, kunci, orang])
  useEffect(() => {
    const t = setTimeout(() => hitungPenerima(token, sasaran).then(r => setJumlah(r.jumlah)).catch(() => {}), 350)
    return () => clearTimeout(t)
  }, [token, sasaran])
  const nama = useMemo(() => new Map(anggota.map(a => [a.id, a.nama])), [anggota])

  if (tambahOrang) {
    return <Kontak anggota={anggota.filter(a => !orang.includes(a.id))} kembali={() => setTambahOrang(false)} pilih={a => { setOrang(x => [...x, a.id]); setTambahOrang(false) }} />
  }
  const q = cari.trim().toLowerCase()
  const kelompok = URUTAN_JENIS.concat([...new Set((pilihan ?? []).map(p => p.jenis))].filter(j => !URUTAN_JENIS.includes(j)))
    .map(j => ({ j, isi: (pilihan ?? []).filter(p => p.jenis === j && (!q || p.nama.toLowerCase().includes(q))) }))
    .filter(k => k.isi.length)
  const ubah = (k: string) => setKunci(x => { const b = new Set(x); if (b.has(k)) b.delete(k); else b.add(k); return b })
  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <View style={{ flex: 1 }}>
          <Text style={s.judul}>Penerima</Text>
          <Text style={s.subjudul}>{jumlah === null ? 'Menghitung…' : `${jumlah} anggota akan menerima`}</Text>
        </View>
        <Pressable onPress={() => pakai(sasaran)} style={{ backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8 }}>
          <Text style={{ color: HIJAU_TUA, fontWeight: '800' }}>Pakai</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12, backgroundColor: '#fff', margin: 12, borderRadius: 16, borderWidth: 1, borderColor: GARIS }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '800', color: TEKS }}>Semua anggota ApaKabaR</Text>
            <Text style={{ fontSize: 12.5, color: ABU }}>Pelayan, calon pelayan, dan pegawai yang aktif</Text>
          </View>
          <Switch value={semua} onValueChange={setSemua} trackColor={{ true: HIJAU }} />
        </View>
        {!semua ? (
          <>
            <View style={{ marginHorizontal: 12, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: GARIS, padding: 12, gap: 8 }}>
              <Text style={{ fontWeight: '800', color: TEKS }}>Orang tertentu{orang.length ? ` (${orang.length})` : ''}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {orang.map(id => (
                  <Pressable key={id} onPress={() => setOrang(x => x.filter(y => y !== id))} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#E8F2FC', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 }}>
                    <Text style={{ color: HIJAU_TUA, fontWeight: '600' }}>{nama.get(id) ?? 'Anggota'}</Text>
                    <Text style={{ color: ABU }}>✕</Text>
                  </Pressable>
                ))}
              </View>
              <Pressable onPress={() => setTambahOrang(true)}><Text style={{ color: '#1976D2', fontWeight: '700' }}>+ Tambah orang</Text></Pressable>
            </View>
            <TextInput style={[s.cari, { marginTop: 12 }]} value={cari} onChangeText={setCari} placeholder="Cari distrik, tohonan, LPP, unit…" />
            {!pilihan ? <ActivityIndicator style={{ marginTop: 20 }} color={HIJAU_TUA} /> : null}
            {kelompok.map(k => (
              <View key={k.j}>
                <Text style={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 6, fontSize: 12, fontWeight: '800', color: '#8696A0', letterSpacing: 0.6 }}>{(JUDUL_JENIS[k.j] ?? k.j).toUpperCase()}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 12 }}>
                  {k.isi.map(p => {
                    const on = kunci.has(p.kunci)
                    return (
                      <Pressable key={p.kunci} onPress={() => ubah(p.kunci)} style={{ borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: on ? HIJAU_TUA : '#fff', borderWidth: 1, borderColor: on ? HIJAU_TUA : GARIS }}>
                        <Text style={{ color: on ? '#fff' : TEKS, fontWeight: '600' }}>{p.nama} <Text style={{ color: on ? '#CFE3F8' : ABU, fontWeight: '400' }}>{p.jumlah}</Text></Text>
                      </Pressable>
                    )
                  })}
                </View>
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
    </View>
  )
}
