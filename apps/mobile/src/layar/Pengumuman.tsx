import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { IkonCentang } from '../ikon'
import { ABU, GARIS, HIJAU, HIJAU_TUA, MERAH, s, TEKS, waktuDaftar } from '../gaya'
import type { Lampiran } from '../konten'
import { IsiLampiran, Penampil, pilihDokumen, pilihFotoVideo, unggahSemua, ukuranTeks } from '../lampiran'
import {
  aksiPengumuman, bacaSalinan, berandaPengumuman, tulisSalinan, pratinjauPenerima, buatPengumuman, detailPengumuman, hapusPengumuman, hitungPenerima, kelolaPengumuman, pilihanSasaran, ubahPengumuman,
  type Anggota, type IsiPengumuman, type LampiranPengumuman, type Pengumuman, type PilihanSasaran, type PratinjauPenerima, type SasaranPengumuman, type StatusPengumuman,
} from '../server'
import { TombolKembali } from '../ui'
import { Kontak } from './Kontak'
import { LambangKanal } from './Kanal'
import { warna as permukaan } from '../gaya'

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
  return <Text style={[{ fontSize: 15.5, lineHeight: 23, color: permukaan().teks }, gaya]}>{bagian}</Text>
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
        if (d) return <View key={i} style={{ flexDirection: 'row', gap: 8, paddingLeft: 4 }}><Text style={{ fontSize: 15.5, lineHeight: 23, color: permukaan().teks }}>•</Text><View style={{ flex: 1 }}><Sebaris teks={d[1]} /></View></View>
        const n = b.match(/^\s*(\d+)[.)]\s+(.*)$/)
        if (n) return <View key={i} style={{ flexDirection: 'row', gap: 8, paddingLeft: 4 }}><Text style={{ fontSize: 15.5, lineHeight: 23, color: permukaan().teks, minWidth: 18 }}>{n[1]}.</Text><View style={{ flex: 1 }}><Sebaris teks={n[2]} /></View></View>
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
      tulisSalinan('boaboa', b)
      setBolehKelola(!!k?.kanal.length)
      setGalat('')
    } catch (e) { setGalat((e as Error).message) }
  }, [token])
  useEffect(() => {
    // Salinan di HP tampil dulu (juga saat belum tersambung), lalu diganti data server
    let hidup = true
    bacaSalinan<Pengumuman[]>('boaboa').then(d => { if (hidup && d) setDaftar(x => x ?? d) })
    muat()
    return () => { hidup = false }
  }, [muat])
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
            <Text style={{ fontWeight: '800', color: permukaan().aksenTua }}>Buat & kelola boaboa</Text>
            <Text style={{ fontSize: 12.5, color: '#3B5A78' }}>Draft, usulan, dan persetujuan biro Anda</Text>
          </View>
        </Pressable>
      ) : null}
      {daftar === null && !galat ? <ActivityIndicator style={{ marginTop: 40 }} color={HIJAU_TUA} /> : null}
      {galat ? <Text style={s.kosong}>{daftar ? 'Boaboa belum bisa diperbarui. Menampilkan salinan yang tersimpan di HP.' : galat}</Text> : null}
      {daftar && !daftar.length ? (
        <View style={{ marginHorizontal: 14, marginTop: 16, backgroundColor: permukaan().kartu, borderRadius: 22, padding: 22, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: '#EBEFF3' }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: permukaan().teks }}>Belum ada boaboa</Text>
          <Text style={{ fontSize: 13.5, color: ABU, textAlign: 'center', lineHeight: 19 }}>Boaboa resmi dari biro-biro HKBP akan muncul di sini.</Text>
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
    <Pressable onPress={onPress} style={({ pressed }) => ({ marginHorizontal: 12, marginVertical: 5, borderRadius: 20, backgroundColor: pressed ? '#F6F9FC' : permukaan().kartu, borderWidth: 1, borderColor: '#EBEFF3', padding: 14, gap: 8 })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <LambangKanal nama={p.kanalNama} id={p.kanalId} v={p.kanalFotoV} ukuran={34} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', color: permukaan().aksenTua, fontSize: 13 }} numberOfLines={1}>{p.kanalNama}</Text>
          <Text style={{ fontSize: 12, color: ABU }}>{p.status === 'RILIS' ? tanggal(p.dirilisPada) : `Diubah ${tanggal(p.diubahPada)} · ${p.pembuat.nama}`}</Text>
        </View>
        {tampilStatus || p.status !== 'RILIS' ? <Cip st={p.status} /> : null}
      </View>
      <Text style={{ fontSize: 17, fontWeight: '800', color: permukaan().teks, lineHeight: 23 }}>{p.judul}</Text>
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
  const [tinjau, setTinjau] = useState(false)
  useEffect(() => {
    detailPengumuman(token, id).then(setP).catch(async e => {
      // Belum tersambung: pakai isi boaboa dari salinan daftar di HP bila ada
      const x = (await bacaSalinan<Pengumuman[]>('boaboa'))?.find(y => y.id === id)
      if (x) setP(x)
      else setGalat((e as Error).message)
    })
  }, [token, id])

  const jalankan = async (aksi: 'ajukan' | 'tarik' | 'rilis' | 'tolak', catatan?: string) => {
    setSibuk(true)
    try {
      const r = await aksiPengumuman(token, id, aksi, catatan)
      setP(r)
      if (aksi === 'rilis') Alert.alert('Boaboa dirilis', `Dikirim kepada ${r.jumlahPenerima ?? 0} anggota.`)
    } catch (e) { Alert.alert('Gagal', (e as Error).message) } finally { setSibuk(false) }
  }
  const konfirmasiRilis = () => setTinjau(true)
  const tolak = () => Alert.prompt
    ? Alert.prompt('Kembalikan usulan', 'Tulis catatan untuk pembuat (opsional).', c => jalankan('tolak', c ?? ''))
    : Alert.alert('Kembalikan usulan?', 'Usulan dikembalikan ke pembuat untuk diperbaiki.', [{ text: 'Batal', style: 'cancel' }, { text: 'Kembalikan', style: 'destructive', onPress: () => jalankan('tolak') }])
  const hapus = () => Alert.alert('Hapus boaboa?', 'Tindakan ini tidak dapat dibatalkan.', [
    { text: 'Batal', style: 'cancel' },
    { text: 'Hapus', style: 'destructive', onPress: async () => { try { await hapusPengumuman(token, id); kembali() } catch (e) { Alert.alert('Gagal', (e as Error).message) } } },
  ])

  if (lihat) return <Penampil l={lihat} ambil={ambil} tutup={() => setLihat(null)} />
  if (tinjau && p) return <PratinjauRilis token={token} p={p} ambil={ambil} batal={() => setTinjau(false)} rilis={() => { setTinjau(false); jalankan('rilis') }} />
  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <View style={{ flex: 1 }}>
          <Text style={s.judul} numberOfLines={1}>Boaboa</Text>
          <Text style={s.subjudul} numberOfLines={1}>{p?.kanalNama ?? ''}</Text>
        </View>
      </View>
      {!p ? (galat ? <Text style={s.kosong}>{galat}</Text> : <ActivityIndicator style={{ marginTop: 40 }} color={HIJAU_TUA} />) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <LambangKanal nama={p.kanalNama} id={p.kanalId} v={p.kanalFotoV} ukuran={40} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700', color: permukaan().aksenTua }}>{p.kanalNama}</Text>
              <Text style={{ fontSize: 12.5, color: ABU }}>{p.status === 'RILIS' ? `Dirilis ${tanggal(p.dirilisPada)}` : `Oleh ${p.pembuat.nama} · diubah ${tanggal(p.diubahPada)}`}</Text>
            </View>
            {p.status !== 'RILIS' ? <Cip st={p.status} /> : null}
          </View>
          {p.status === 'DITOLAK' && p.catatan ? (
            <View style={{ backgroundColor: '#FDECEA', borderRadius: 14, padding: 12 }}><Text style={{ color: MERAH, fontWeight: '700' }}>Catatan pimpinan</Text><Text style={{ color: permukaan().teks }}>{p.catatan}</Text></View>
          ) : null}
          <IsiTampil p={p} ambil={ambil} buka={setLihat} />
          {p.status !== 'RILIS' ? <RingkasSasaran sasaran={p.sasaran} token={token} /> : null}
          {sibuk ? <ActivityIndicator color={HIJAU_TUA} /> : null}
          <View style={{ gap: 8 }}>
            {p.bolehSunting ? <TombolAksi label="Sunting" onPress={() => sunting(p)} /> : null}
            {(p.status === 'DRAFT' || p.status === 'DITOLAK') && p.bolehSunting && !p.bolehRilis ? <TombolAksi label="Ajukan untuk disetujui" utama onPress={() => jalankan('ajukan')} /> : null}
            {p.status === 'USULAN' && !p.bolehRilis ? <TombolAksi label="Tarik kembali ke draft" onPress={() => jalankan('tarik')} /> : null}
            {p.bolehRilis ? <TombolAksi label="Tinjau & rilis" utama onPress={konfirmasiRilis} /> : null}
            {p.bolehRilis && p.status === 'USULAN' ? <TombolAksi label="Kembalikan ke pembuat" bahaya onPress={tolak} /> : null}
            {p.status !== 'RILIS' && (p.bolehSunting || p.bolehRilis) ? <TombolAksi label="Hapus" bahaya onPress={hapus} /> : null}
          </View>
        </ScrollView>
      )}
    </View>
  )
}

/** Judul, isi, lampiran, dan tautan pengumuman (dipakai di detail dan pratinjau rilis). */
function IsiTampil({ p, ambil, buka }: { p: Pick<Pengumuman, 'judul' | 'isi' | 'lampiran'>; ambil: Ambil; buka: (l: Lampiran) => void }) {
  const berkas = p.lampiran.filter((l): l is { jenis: 'berkas' } & Lampiran => l.jenis === 'berkas')
  const tautan = p.lampiran.filter((l): l is { jenis: 'tautan'; url: string; judul?: string } => l.jenis === 'tautan')
  return (
    <View style={{ gap: 14 }}>
      <Text style={{ fontSize: 23, fontWeight: '800', color: permukaan().teks, lineHeight: 30 }}>{p.judul}</Text>
      {p.isi ? <TeksKaya isi={p.isi} /> : null}
      {berkas.length ? <IsiLampiran daftar={berkas} buka={buka} ambil={ambil} /> : null}
      {tautan.map((t, i) => (
        <Pressable key={i} onPress={() => Linking.openURL(t.url).catch(() => {})} style={{ borderRadius: 14, borderWidth: 1, borderColor: GARIS, backgroundColor: permukaan().kartu, padding: 12 }}>
          <Text style={{ fontWeight: '700', color: '#0B57D0' }} numberOfLines={1}>🔗 {t.judul || t.url}</Text>
          {t.judul ? <Text style={{ fontSize: 12, color: ABU }} numberOfLines={1}>{t.url}</Text> : null}
        </Pressable>
      ))}
    </View>
  )
}

/** Bagian yang bisa dilipat (daftar nama). */
function Lipat({ judul, children }: { judul: string; children: ReactNode }) {
  const [buka, setBuka] = useState(false)
  return (
    <View style={{ backgroundColor: permukaan().kartu, borderRadius: 14, borderWidth: 1, borderColor: GARIS, overflow: 'hidden' }}>
      <Pressable onPress={() => setBuka(!buka)} style={{ flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8 }}>
        <Text style={{ flex: 1, fontWeight: '700', color: permukaan().teks }}>{judul}</Text>
        <Text style={{ color: '#1976D2', fontWeight: '700' }}>{buka ? 'Sembunyikan ▴' : 'Tampilkan ▾'}</Text>
      </Pressable>
      {buka ? <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>{children}</View> : null}
    </View>
  )
}

/** Pratinjau sebelum rilis: isi pengumuman persis seperti yang akan diterima, dan siapa saja penerimanya. */
function PratinjauRilis({ token, p, ambil, batal, rilis }: { token: string; p: Pengumuman; ambil: Ambil; batal: () => void; rilis: () => void }) {
  const [d, setD] = useState<PratinjauPenerima | null>(null)
  const [galat, setGalat] = useState('')
  const [lihat, setLihat] = useState<Lampiran | null>(null)
  useEffect(() => { pratinjauPenerima(token, p.sasaran).then(setD).catch(e => setGalat((e as Error).message)) }, [token, p.sasaran])
  if (lihat) return <Penampil l={lihat} ambil={ambil} tutup={() => setLihat(null)} />
  const nama = (daftar: { id: string; nama: string; aktif?: boolean }[]) => (
    <Text style={{ color: permukaan().teks, lineHeight: 22 }}>{daftar.map(o => o.nama + (o.aktif === false ? ' (belum aktif)' : '')).join(', ')}</Text>
  )
  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={batal} />
        <View style={{ flex: 1 }}>
          <Text style={s.judul}>Tinjau sebelum rilis</Text>
          <Text style={s.subjudul} numberOfLines={1}>{p.kanalNama}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 50 }}>
        <Text style={{ fontSize: 12, fontWeight: '800', color: '#8696A0', letterSpacing: 0.6 }}>ISI PENGUMUMAN</Text>
        <View style={{ backgroundColor: permukaan().kartu, borderRadius: 18, borderWidth: 1, borderColor: '#EBEFF3', padding: 14, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <LambangKanal nama={p.kanalNama} id={p.kanalId} v={p.kanalFotoV} ukuran={34} />
            <Text style={{ fontWeight: '700', color: permukaan().aksenTua, flex: 1 }}>{p.kanalNama}</Text>
          </View>
          <IsiTampil p={p} ambil={ambil} buka={setLihat} />
        </View>

        <Text style={{ fontSize: 12, fontWeight: '800', color: '#8696A0', letterSpacing: 0.6, marginTop: 6 }}>PENERIMA</Text>
        {galat ? <Text style={s.galat}>{galat}</Text> : null}
        {!d && !galat ? <ActivityIndicator color={HIJAU_TUA} /> : null}
        {d ? (
          <>
            <View style={{ backgroundColor: '#E8F2FC', borderRadius: 16, padding: 14, gap: 6 }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: permukaan().aksenTua }}>{d.jumlah} anggota</Text>
              {d.rincian.map((x, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
                  <Text style={{ flex: 1, color: permukaan().teks }}>• {x.label}</Text>
                  <Text style={{ color: ABU, fontVariant: ['tabular-nums'] }}>{x.jumlah}</Text>
                </View>
              ))}
              {d.batas.length ? <Text style={{ color: '#3B5A78', fontSize: 13 }}>Hanya di: {d.batas.join(', ')}</Text> : null}
              {d.orang.length ? <Text style={{ color: permukaan().teks }}>• {d.orang.length} orang dipilih langsung</Text> : null}
            </View>
            {d.orang.length ? <Lipat judul={`Orang yang dipilih langsung (${d.orang.length})`}>{nama(d.orang)}</Lipat> : null}
            <Lipat judul={`Semua nama penerima (${d.jumlah})`}>
              {nama(d.penerima)}
              {d.terpotong ? <Text style={{ color: ABU, marginTop: 6 }}>…dan {d.jumlah - d.penerima.length} lainnya</Text> : null}
            </Lipat>
          </>
        ) : null}
        <Text style={{ color: ABU, fontSize: 12.5, lineHeight: 18 }}>Setelah dirilis, semua penerima mendapat notifikasi dan boaboa tidak dapat diubah lagi.</Text>
        <TombolAksi label={d ? `Rilis ke ${d.jumlah} anggota` : 'Rilis'} utama onPress={() => (d && d.jumlah > 0 ? rilis() : Alert.alert('Belum ada penerima', 'Pilih penerima terlebih dahulu.'))} />
        <TombolAksi label="Kembali" onPress={batal} />
      </ScrollView>
    </View>
  )
}

function TombolAksi({ label, onPress, utama, bahaya }: { label: string; onPress: () => void; utama?: boolean; bahaya?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ borderRadius: 16, paddingVertical: 13, alignItems: 'center', backgroundColor: utama ? (pressed ? '#1565C0' : '#1976D2') : pressed ? '#EEF2F6' : permukaan().kartu, borderWidth: utama ? 0 : 1, borderColor: bahaya ? '#F5C2C0' : GARIS })}>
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
  if (sasaran.batas?.length) bagian.push(`hanya di ${sasaran.batas.length} distrik terpilih`)
  return (
    <View style={{ backgroundColor: permukaan().kartuTekan, borderRadius: 14, padding: 12, gap: 2 }}>
      <Text style={{ fontWeight: '700', color: permukaan().teks }}>Sasaran{n !== null ? ` · ${n} penerima` : ''}</Text>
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
    Alert.alert('Boaboa dari kanal mana?', undefined, [...k.slice(0, 8).map(x => ({ text: x.nama, onPress: () => buat(x) })), { text: 'Batal', style: 'cancel' as const }])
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
          <Text style={s.judul}>Kelola boaboa</Text>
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

export function EditorPengumuman({ token, kanal, awal, anggota, kembali, selesai, unggah, ambil }: {
  token: string
  kanal: { id: string; nama: string; sayaPimpinan: boolean }
  awal?: Pengumuman
  anggota: Anggota[]
  kembali: () => void
  selesai: (id: string) => void
  unggah: Unggah
  ambil: Ambil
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
  const [idTersimpan, setIdTersimpan] = useState(awal?.id ?? null)
  const [tinjau, setTinjau] = useState<Pengumuman | null>(null)
  const simpan = async (lanjut?: 'ajukan' | 'tinjau') => {
    if (!judul.trim()) return Alert.alert('Judul wajib diisi')
    setSibuk('Menyimpan…')
    try {
      let p = idTersimpan ? await ubahPengumuman(token, idTersimpan, data()) : await buatPengumuman(token, kanal.id, data())
      setIdTersimpan(p.id)
      if (lanjut === 'tinjau') return setTinjau(p)
      if (lanjut) p = await aksiPengumuman(token, p.id, lanjut)
      selesai(p.id)
    } catch (e) { Alert.alert('Gagal', (e as Error).message) } finally { setSibuk('') }
  }
  const rilisSekarang = async (p: Pengumuman) => {
    setTinjau(null)
    setSibuk('Merilis…')
    try {
      const x = await aksiPengumuman(token, p.id, 'rilis')
      Alert.alert('Boaboa dirilis', `Dikirim kepada ${x.jumlahPenerima ?? 0} anggota.`)
      selesai(x.id)
    } catch (e) { Alert.alert('Gagal merilis', (e as Error).message) } finally { setSibuk('') }
  }

  if (tinjau) return <PratinjauRilis token={token} p={tinjau} ambil={ambil} batal={() => setTinjau(null)} rilis={() => rilisSekarang(tinjau)} />
  if (bukaSasaran) return <PemilihSasaran token={token} anggota={anggota} awal={sasaran} kembali={() => setBukaSasaran(false)} pakai={x => { setSasaran(x); setBukaSasaran(false) }} />

  const berkas = lampiran.filter((l): l is { jenis: 'berkas' } & Lampiran => l.jenis === 'berkas')
  const kosongSasaran = !sasaran.semua && !(sasaran.kunci?.length) && !(sasaran.orang?.length)
  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={() => Alert.alert('Tutup editor?', 'Perubahan yang belum disimpan akan hilang.', [{ text: 'Batal', style: 'cancel' }, { text: 'Tutup', style: 'destructive', onPress: kembali }])} />
        <View style={{ flex: 1 }}>
          <Text style={s.judul}>{awal ? 'Sunting boaboa' : 'Boaboa baru'}</Text>
          <Text style={s.subjudul} numberOfLines={1}>{kanal.nama}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 80 }} keyboardShouldPersistTaps="handled">
        <TextInput style={[s.input, { fontSize: 18, fontWeight: '700' }]} value={judul} onChangeText={setJudul} placeholder="Judul pengumuman" maxLength={200} />
        <View style={{ backgroundColor: permukaan().kartu, borderRadius: 16, borderWidth: 1, borderColor: GARIS, overflow: 'hidden' }}>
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
              <Pressable key={b.l} onPress={b.f} style={({ pressed }) => ({ minWidth: 38, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? '#E1E8EF' : permukaan().kartu, borderWidth: 1, borderColor: GARIS })}>
                <Text style={[{ fontSize: 15, color: permukaan().teks }, b.g]}>{b.l}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            style={{ minHeight: 180, padding: 12, fontSize: 15.5, lineHeight: 22, color: permukaan().teks, textAlignVertical: 'top' }}
            value={isi}
            onChangeText={setIsi}
            onSelectionChange={e => setPilih(e.nativeEvent.selection)}
            placeholder={'Isi boaboa…\n\nGunakan tombol di atas untuk huruf tebal, miring, judul, daftar, kutipan, dan tautan.'}
            multiline
          />
        </View>
        {tautan ? (
          <View style={{ backgroundColor: permukaan().kartu, borderRadius: 16, borderWidth: 1, borderColor: GARIS, padding: 12, gap: 8 }}>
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

        <Text style={{ fontWeight: '800', color: permukaan().teks, marginTop: 4 }}>Lampiran</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><TombolAksi label="Foto / video" onPress={() => tambahBerkas(false)} /></View>
          <View style={{ flex: 1 }}><TombolAksi label="Dokumen" onPress={() => tambahBerkas(true)} /></View>
          <View style={{ flex: 1 }}><TombolAksi label="Tautan" onPress={() => setTautan({ url: 'https://', judul: '' })} /></View>
        </View>
        {lampiran.map((l, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: permukaan().kartu, borderRadius: 12, borderWidth: 1, borderColor: GARIS, padding: 10 }}>
            <Text style={{ fontSize: 18 }}>{l.jenis === 'tautan' ? '🔗' : l.m.startsWith('image/') ? '🖼️' : l.m.startsWith('video/') ? '🎥' : '📄'}</Text>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={{ color: permukaan().teks, fontWeight: '600' }}>{l.jenis === 'tautan' ? l.judul || l.url : l.n}</Text>
              {l.jenis === 'berkas' ? <Text style={{ fontSize: 12, color: ABU }}>{ukuranTeks(l.u)}</Text> : null}
            </View>
            <Pressable hitSlop={10} onPress={() => setLampiran(x => x.filter((_, j) => j !== i))}><Text style={{ color: MERAH, fontWeight: '700' }}>Hapus</Text></Pressable>
          </View>
        ))}
        {berkas.length ? <Text style={{ fontSize: 12, color: ABU }}>{berkas.length} berkas terenkripsi</Text> : null}

        <Text style={{ fontWeight: '800', color: permukaan().teks, marginTop: 4 }}>Kepada</Text>
        <Pressable onPress={() => setBukaSasaran(true)} style={{ borderRadius: 16, borderWidth: 1, borderColor: kosongSasaran ? '#F5C2C0' : GARIS, backgroundColor: permukaan().kartu }}>
          <RingkasSasaran sasaran={sasaran} token={token} />
          <Text style={{ color: '#1976D2', fontWeight: '700', padding: 12, paddingTop: 0 }}>{kosongSasaran ? 'Pilih penerima' : 'Ubah penerima'}</Text>
        </Pressable>

        {sibuk ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={HIJAU_TUA} /><Text style={{ color: ABU }}>{sibuk}</Text></View> : (
          <View style={{ gap: 8, marginTop: 6 }}>
            {kanal.sayaPimpinan ? <TombolAksi label="Simpan & tinjau sebelum rilis" utama onPress={() => simpan('tinjau')} /> : null}
            {!kanal.sayaPimpinan && awal?.status !== 'USULAN' ? <TombolAksi label="Simpan & ajukan ke pimpinan" utama onPress={() => simpan('ajukan')} /> : null}
            <TombolAksi label={awal?.status === 'USULAN' ? 'Simpan perubahan' : 'Simpan sebagai draft'} onPress={() => simpan()} />
          </View>
        )}
      </ScrollView>
    </View>
  )
}

// ── Pemilih sasaran ───────────────────────────────────────────────────────────
//
// Dua pertanyaan saja: SIAPA (semua, pelayan, calon, pegawai, orang tertentu) dan DI MANA (seluruh HKBP atau
// distrik tertentu). Rincian tiap kelompok (tohonan, jabatan, LPP, kantor) dibuka di lembar bawah, bukan dijejer
// semuanya di satu halaman.

type Kelompok = { id: string; judul: string; urai: string; jenis: string[]; semuaJenis: string; judulRinci: Record<string, string> }
const KELOMPOK: Kelompok[] = [
  { id: 'pelayan', judul: 'Pelayan', urai: 'Pendeta, guru huria, bibelvrouw, diakones, sintua', jenis: ['PELAYAN', 'TOHONAN', 'JABATAN'], semuaJenis: 'PELAYAN', judulRinci: { TOHONAN: 'Tohonan', JABATAN: 'Jabatan' } },
  { id: 'calon', judul: 'Calon pelayan', urai: 'Termasuk peserta LPP', jenis: ['CALON', 'LPP'], semuaJenis: 'CALON', judulRinci: { LPP: 'Tahap LPP' } },
  { id: 'pegawai', judul: 'Pegawai', urai: 'Pegawai kantor pusat dan kantor lainnya', jenis: ['PEGAWAI', 'KANTOR_PUSAT', 'UNIT'], semuaJenis: 'PEGAWAI', judulRinci: { KANTOR_PUSAT: 'Kantor pusat', UNIT: 'Unit kerja' } },
]
const jenisDari = (kunci: string) => kunci.split(':')[0]
const balik = (set: Set<string>, k: string) => { const b = new Set(set); if (b.has(k)) b.delete(k); else b.add(k); return b }

function KotakCentang({ aktif, bulat }: { aktif: boolean; bulat?: boolean }) {
  const P = permukaan()
  return (
    <View style={{ width: 22, height: 22, borderRadius: bulat ? 11 : 7, borderWidth: 2, borderColor: aktif ? P.aksen : '#B0BAC4', backgroundColor: aktif ? P.aksen : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      {aktif ? <IkonCentang ukuran={14} /> : null}
    </View>
  )
}

function BarisPilih({ judul, urai, nilai, aktif, tekan, bulat, terbuka }: { judul: string; urai?: string; nilai?: string | null; aktif: boolean; tekan: () => void; bulat?: boolean; terbuka?: boolean }) {
  const P = permukaan()
  return (
    <Pressable onPress={tekan} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13, backgroundColor: pressed ? P.kartuTekan : P.kartu })}>
      <KotakCentang aktif={aktif} bulat={bulat} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15.5, fontWeight: '600', color: P.teks }}>{judul}</Text>
        <Text style={{ fontSize: 12.5, color: nilai ? P.aksenTua : P.teksPudar, marginTop: 1 }} numberOfLines={1}>{nilai || urai}</Text>
      </View>
      {bulat ? null : <Text style={{ color: terbuka ? P.aksenTua : P.teksPudar, fontSize: 20, transform: [{ rotate: terbuka ? '90deg' : '0deg' }] }}>›</Text>}
    </Pressable>
  )
}

function PemilihSasaran({ token, anggota, awal, kembali, pakai }: { token: string; anggota: Anggota[]; awal: SasaranPengumuman; kembali: () => void; pakai: (s: SasaranPengumuman) => void }) {
  const [pilihan, setPilihan] = useState<PilihanSasaran[] | null>(null)
  const [semua, setSemua] = useState(!!awal.semua)
  const [kunci, setKunci] = useState<Set<string>>(new Set(awal.kunci ?? []))
  const [orang, setOrang] = useState<string[]>(awal.orang ?? [])
  const [batas, setBatas] = useState<Set<string>>(new Set(awal.batas ?? []))
  const [lembar, setLembar] = useState<Kelompok | 'distrik' | null>(null)
  const [tambahOrang, setTambahOrang] = useState(false)
  const [jumlah, setJumlah] = useState<number | null>(null)
  useEffect(() => { pilihanSasaran(token).then(setPilihan).catch(e => Alert.alert('Gagal memuat pilihan', (e as Error).message)) }, [token])
  // "Di mana" hanya berlaku untuk kelompok; penerima perorangan sudah jelas orangnya, jadi tidak ditanya lagi
  const adaKelompok = semua || kunci.size > 0
  const sasaran = useMemo<SasaranPengumuman>(
    () => ({ semua, kunci: semua ? [] : [...kunci], orang: semua ? [] : orang, batas: semua || kunci.size ? [...batas] : [] }),
    [semua, kunci, orang, batas],
  )
  useEffect(() => {
    const t = setTimeout(() => hitungPenerima(token, sasaran).then(r => setJumlah(r.jumlah)).catch(() => {}), 350)
    return () => clearTimeout(t)
  }, [token, sasaran])
  const nama = useMemo(() => new Map(anggota.map(a => [a.id, a.nama])), [anggota])
  const namaKunci = useMemo(() => new Map((pilihan ?? []).map(p => [p.kunci, p.nama])), [pilihan])
  const P = permukaan()
  const insets = useSafeAreaInsets()

  if (tambahOrang) {
    return <Kontak anggota={anggota.filter(a => !orang.includes(a.id))} kembali={() => setTambahOrang(false)} pilih={a => { setOrang(x => [...x, a.id]); setSemua(false); setTambahOrang(false) }} />
  }

  const terpilihDi = (k: Kelompok) => [...kunci].filter(x => k.jenis.includes(jenisDari(x)))
  const ringkas = (k: Kelompok) => {
    const t = terpilihDi(k)
    if (!t.length) return null
    const semuaK = (pilihan ?? []).find(p => p.jenis === k.semuaJenis)
    if (semuaK && t.includes(semuaK.kunci)) return 'Semua'
    return t.map(x => namaKunci.get(x) ?? x.replace(/^[A-Z_]+:/, '')).join(', ')
  }
  // pilihan lama yang tak termasuk kelompok mana pun (mis. draf lama yang menyasar distrik langsung)
  const lainnya = [...kunci].filter(x => !KELOMPOK.some(k => k.jenis.includes(jenisDari(x))))
  const ubahKunci = (k: string) => { setSemua(false); setKunci(x => balik(x, k)) }
  const kalimat = () => {
    const siapa = semua ? 'Semua anggota' : [
      ...KELOMPOK.map(k => { const r = ringkas(k); return r ? (r === 'Semua' ? `semua ${k.judul.toLowerCase()}` : r) : null }).filter(Boolean),
      ...lainnya.map(x => namaKunci.get(x) ?? x),
      ...(orang.length ? [`${orang.length} orang`] : []),
    ].join(', ')
    if (!siapa) return 'Belum ada penerima'
    const tempat = !adaKelompok ? '' : batas.size ? ` · di ${batas.size} distrik` : ' · seluruh HKBP'
    return `${siapa.charAt(0).toUpperCase()}${siapa.slice(1)}${tempat}`
  }
  const pisah = <View style={{ height: 1, backgroundColor: P.pemisah, marginLeft: 50 }} />
  const chipHapus = (k: string, label: string, hapus: () => void) => (
    <Pressable key={k} onPress={hapus} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: P.aksenMuda, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 }}>
      <Text style={{ color: P.aksenTua, fontWeight: '600', fontSize: 13 }}>{label}</Text>
      <Text style={{ color: P.teksPudar }}>✕</Text>
    </Pressable>
  )

  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <View style={{ flex: 1 }}>
          <Text style={s.judul}>Penerima</Text>
          <Text style={s.subjudul} numberOfLines={1}>{jumlah === null ? 'Menghitung…' : `${jumlah} anggota akan menerima`}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 + insets.bottom }}>
        <Text style={[s.seksi, { paddingTop: 20 }]}>SIAPA</Text>
        <View style={s.kartu}>
          <BarisPilih bulat judul="Semua anggota ApaKabaR" urai="Pelayan, calon pelayan, dan pegawai" aktif={semua}
            tekan={() => { setSemua(true); setKunci(new Set()); setOrang([]) }} />
          {KELOMPOK.map(k => (
            <View key={k.id}>
              {pisah}
              <BarisPilih judul={k.judul} urai={k.urai} nilai={ringkas(k)} aktif={!semua && terpilihDi(k).length > 0} terbuka={lembar === k} tekan={() => setLembar(lembar === k ? null : k)} />
              {lembar === k ? (
                <PilihanSebaris
                  judul={k.judul}
                  bagian={[
                    { judul: '', isi: (pilihan ?? []).filter(p => p.jenis === k.semuaJenis).map(p => ({ ...p, nama: `Semua ${k.judul.toLowerCase()}` })) },
                    ...k.jenis.filter(j => j !== k.semuaJenis).map(j => ({ judul: k.judulRinci[j] ?? j, isi: (pilihan ?? []).filter(p => p.jenis === j) })),
                  ]}
                  terpilih={kunci}
                  ubah={ubahKunci}
                  tutup={() => setLembar(null)}
                />
              ) : null}
            </View>
          ))}
          {pisah}
          <BarisPilih judul="Orang tertentu" urai="Tambah nama satu per satu" nilai={orang.length ? `${orang.length} orang` : null}
            aktif={!semua && orang.length > 0} tekan={() => setTambahOrang(true)} />
        </View>
        {!semua && (orang.length || lainnya.length) ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 14, marginTop: 4 }}>
            {orang.map(id => chipHapus(id, nama.get(id) ?? 'Anggota', () => setOrang(x => x.filter(y => y !== id))))}
            {lainnya.map(x => chipHapus(x, namaKunci.get(x) ?? x, () => ubahKunci(x)))}
          </View>
        ) : null}

        {adaKelompok ? (<>
        <Text style={[s.seksi, { paddingTop: 20 }]}>DI MANA</Text>
        <View style={s.kartu}>
          <BarisPilih bulat judul="Seluruh HKBP" urai="Tanpa batas distrik" aktif={!batas.size} tekan={() => setBatas(new Set())} />
          {pisah}
          <BarisPilih judul="Distrik tertentu" urai="Hanya penerima di distrik yang dipilih"
            nilai={batas.size ? [...batas].map(x => namaKunci.get(x) ?? x).join(', ') : null} aktif={batas.size > 0} terbuka={lembar === 'distrik'} tekan={() => setLembar(lembar === 'distrik' ? null : 'distrik')} />
          {lembar === 'distrik' ? (
            <PilihanSebaris
              judul="Distrik"
              bagian={[{ judul: '', isi: (pilihan ?? []).filter(p => p.jenis === 'DISTRIK') }]}
              terpilih={batas}
              ubah={k => setBatas(x => balik(x, k))}
              tutup={() => setLembar(null)}
            />
          ) : null}
        </View>
        {orang.length && batas.size ? (
          <Text style={{ fontSize: 12.5, color: P.teksPudar, paddingHorizontal: 18, marginTop: 8, lineHeight: 18 }}>
            Orang yang dipilih satu per satu tetap menerima walau di luar distrik yang dipilih.
          </Text>
        ) : null}
        </>) : null}
      </ScrollView>

      {/* bilah bawah: kalimat ringkas + Pakai */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: P.kartu, borderTopWidth: 1, borderTopColor: P.garis, padding: 14, paddingBottom: 14 + Math.max(insets.bottom, 8), gap: 10 }}>
        <Text style={{ color: P.teks, fontSize: 14 }} numberOfLines={2}>{kalimat()}</Text>
        <Pressable onPress={() => pakai(sasaran)} disabled={!jumlah}
          style={({ pressed }) => ({ backgroundColor: P.aksen, opacity: !jumlah ? 0.45 : pressed ? 0.85 : 1, borderRadius: 16, paddingVertical: 13, alignItems: 'center' })}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>{jumlah ? `Pakai · ${jumlah} penerima` : 'Pilih penerima'}</Text>
        </Pressable>
      </View>

    </View>
  )
}

/** Daftar centang yang terbuka di bawah barisnya, di halaman yang sama (dengan pencarian bila panjang). */
function PilihanSebaris({ judul, bagian, terpilih, ubah, tutup }: {
  judul: string; bagian: { judul: string; isi: PilihanSasaran[] }[]; terpilih: Set<string>; ubah: (kunci: string) => void; tutup: () => void
}) {
  const P = permukaan()
  const [cari, setCari] = useState('')
  const q = cari.trim().toLowerCase()
  const total = bagian.reduce((n, b) => n + b.isi.length, 0)
  const tampil = bagian.map(b => ({ ...b, isi: b.isi.filter(p => !q || p.nama.toLowerCase().includes(q)) })).filter(b => b.isi.length)
  const n = bagian.reduce((x, b) => x + b.isi.filter(p => terpilih.has(p.kunci)).length, 0)
  return (
    <View style={{ backgroundColor: P.kartuTekan, borderTopWidth: 1, borderTopColor: P.pemisah, paddingBottom: 6 }}>
      {total > 10 ? (
        <TextInput
          style={[s.cari, { marginTop: 10, marginBottom: 2 }]}
          value={cari}
          onChangeText={setCari}
          placeholder={`Cari ${judul.toLowerCase()}`}
          placeholderTextColor="#8696A0"
        />
      ) : null}
      {total === 0 ? <ActivityIndicator style={{ margin: 18 }} color={P.aksen} /> : null}
      {q && !tampil.length ? <Text style={{ color: P.teksPudar, textAlign: 'center', padding: 14 }}>Tidak ada yang cocok.</Text> : null}
      {tampil.map((b, i) => (
        <View key={i}>
          {b.judul ? <Text style={{ fontSize: 11.5, fontWeight: '800', letterSpacing: 0.8, color: P.teksPudar, paddingHorizontal: 50, paddingTop: 12, paddingBottom: 2 }}>{b.judul.toUpperCase()}</Text> : null}
          {b.isi.map(p => {
            const on = terpilih.has(p.kunci)
            return (
              <Pressable key={p.kunci} onPress={() => ubah(p.kunci)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 50, paddingRight: 16, paddingVertical: 11, backgroundColor: pressed ? P.aksenMuda : 'transparent' })}>
                <KotakCentang aktif={on} />
                <Text style={{ flex: 1, fontSize: 14.5, color: P.teks, fontWeight: on ? '700' : '500' }}>{p.nama}</Text>
                <Text style={{ fontSize: 12.5, color: P.teksPudar }}>{p.jumlah}</Text>
              </Pressable>
            )
          })}
        </View>
      ))}
      {total ? (
        <Pressable onPress={tutup} hitSlop={6} style={{ alignSelf: 'flex-end', paddingHorizontal: 16, paddingVertical: 8 }}>
          <Text style={{ color: P.aksenTua, fontWeight: '800', fontSize: 14 }}>{n ? `Selesai · ${n} dipilih` : 'Tutup'}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}
