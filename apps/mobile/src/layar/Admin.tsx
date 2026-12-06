import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ActivityIndicator, Alert, FlatList, Image, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native'
import {
  adminAturWajibIzin, adminBlokir, adminBukaBlokir, adminDaftar, adminDetail, adminKeluarkan, adminPengaturan, adminRingkasan, adminSetujui, adminSetujuiBanyak,
  adminTambah, adminUbah, adminUbahPeran, adminPermintaanKode, adminTerbitkanKode, adminTolakKode, type PermintaanKode, type AnggotaAdmin, type DetailAnggotaAdmin, type Sesi, type StatusAnggota,
} from '../server'
import { awalNama, HIJAU, HIJAU_TUA, LATAR, MERAH, s } from '../gaya'
import { BarisGeser, type AksiGeser } from './BarisGeser'
import { useTarikSegarkan } from '../segarkan'
import { TombolKembali } from '../ui'
import { Avatar } from '../avatar'
import { warna as permukaan } from '../gaya'

const TAB: { status: StatusAnggota; label: string }[] = [
  { status: 'MENUNGGU', label: 'Menunggu' },
  { status: 'DIUNDANG', label: 'Belum masuk' },
  { status: 'AKTIF', label: 'Aktif' },
  { status: 'DITANGGUHKAN', label: 'Diblokir' },
]

const tampilNomor = (n: string) => (n.startsWith('62') ? '0' + n.slice(2) : n)

export function Admin({ sesi, kembali }: { sesi: Sesi; kembali: () => void }) {
  const utama = sesi.peran === 'ADMIN_UTAMA'
  const [tab, setTab] = useState<StatusAnggota>('MENUNGGU')
  const [cari, setCari] = useState('')
  const [data, setData] = useState<AnggotaAdmin[]>([])
  const [total, setTotal] = useState(0)
  const [halaman, setHalaman] = useState(1)
  const [jumlah, setJumlah] = useState<Record<string, number>>({})
  const [sibuk, setSibuk] = useState(false)
  const [dimuat, setDimuat] = useState(false) // sudah ada jawaban untuk tab/pencarian ini
  const [galat, setGalat] = useState('')
  const [formTambah, setFormTambah] = useState(false)
  const [diubah, setDiubah] = useState<AnggotaAdmin | null>(null)
  const [rinci, setRinci] = useState<AnggotaAdmin | null>(null)
  const [terbukaId, setTerbukaId] = useState<string | null>(null)
  const [wajibIzin, setWajibIzin] = useState<boolean | null>(null)
  const permintaan = useRef(0)

  useEffect(() => { adminPengaturan(sesi.token).then(p => setWajibIzin(p.wajibIzin)).catch(() => undefined) }, [sesi.token])
  const gantiWajibIzin = (nilai: boolean) => {
    const lama = wajibIzin
    setWajibIzin(nilai)
    adminAturWajibIzin(sesi.token, nilai).catch(e => { setWajibIzin(lama); Alert.alert('Tidak berhasil', (e as Error).message) })
  }

  const muat = useCallback(async (hal = 1) => {
    const no = ++permintaan.current
    setSibuk(true)
    try {
      const [r, rg] = await Promise.all([adminDaftar(sesi.token, tab, cari.trim() || undefined, hal), adminRingkasan(sesi.token)])
      if (no !== permintaan.current) return // jawaban lama, abaikan
      setData(x => (hal === 1 ? r.data : [...x, ...r.data]))
      setTotal(r.total)
      setHalaman(hal)
      setJumlah(rg)
      setDimuat(true)
      setGalat('')
    } catch (e) {
      if (no === permintaan.current) { setGalat((e as Error).message); setDimuat(true) }
    } finally {
      if (no === permintaan.current) setSibuk(false)
    }
  }, [sesi.token, tab, cari])

  useEffect(() => {
    const t = setTimeout(() => muat(1), cari ? 300 : 0)
    return () => clearTimeout(t)
  }, [muat, cari])

  const jalankan = async (fn: () => Promise<unknown>) => {
    try { await fn(); await muat(1) } catch (e) { Alert.alert('Tidak berhasil', (e as Error).message) }
  }
  const konfirmasi = (judul: string, isi: string, teksYa: string, fn: () => Promise<unknown>) =>
    Alert.alert(judul, isi, [{ text: 'Batal', style: 'cancel' }, { text: teksYa, style: 'destructive', onPress: () => jalankan(fn) }])

  const aksiAnggota = (a: AnggotaAdmin): AksiGeser[] => {
    const daftar: AksiGeser[] = []
    if (a.status !== 'DIUNDANG' && a.peran !== 'ADMIN_UTAMA' && a.id !== sesi.id) {
      if (a.status === 'MENUNGGU') daftar.push({ label: 'Setujui', warna: HIJAU_TUA, onPress: () => jalankan(() => adminSetujui(sesi.token, a.id)) })
      if (a.status === 'DITANGGUHKAN') {
        daftar.push({ label: 'Buka blokir', warna: HIJAU_TUA, onPress: () => jalankan(() => adminBukaBlokir(sesi.token, a.id)) })
      } else if (a.peran === 'USER' || utama) {
        daftar.push({
          label: 'Blokir', warna: '#F57C00',
          onPress: () => konfirmasi('Blokir anggota?', `${a.nama} tidak bisa masuk lagi dan dikeluarkan dari semua grup. Blokir bisa dibuka kembali.`, 'Blokir', () => adminBlokir(sesi.token, a.id)),
        })
      }
      if (utama && a.status === 'AKTIF') {
        daftar.push({ label: a.peran === 'ADMIN' ? 'Cabut admin' : 'Jadikan admin', warna: '#6B7C93', onPress: () => jalankan(() => adminUbahPeran(sesi.token, a.id, a.peran === 'ADMIN' ? 'USER' : 'ADMIN')) })
      }
      if (utama) {
        daftar.push({
          label: 'Keluarkan', warna: MERAH,
          onPress: () => konfirmasi('Keluarkan dari ApaKabaR?', `${a.nama} dihapus permanen beserta keanggotaan grupnya. Tidak bisa dibatalkan.`, 'Keluarkan', () => adminKeluarkan(sesi.token, a.id)),
        })
      }
    }
    if (a.peran === 'USER' || (utama && a.peran === 'ADMIN')) {
      daftar.unshift({ label: 'Ubah', warna: HIJAU, onPress: () => { setFormTambah(false); setDiubah(a) } })
    }
    return daftar
  }

  const baris = (a: AnggotaAdmin) => (
    <View style={s.kartuGeser}>
      <BarisGeser
        aksi={aksiAnggota(a)}
        terbuka={terbukaId === a.id}
        onBuka={() => setTerbukaId(a.id)}
        onTutup={() => setTerbukaId(x => (x === a.id ? null : x))}
        onPress={() => setRinci(a)}
      >
        <View style={s.isiBaris}>
          <View style={s.avatar}><Text style={s.avatarTeks}>{awalNama(a.nama)}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={s.nama}>{a.nama}</Text>
            <Text style={s.cuplikan}>{tampilNomor(a.nomorHp)}</Text>
            {a.peran !== 'USER' ? (
              <View style={s.lencanaPeran}><Text style={s.lencanaPeranTeks}>{a.peran === 'ADMIN_UTAMA' ? 'Admin utama' : 'Admin'}</Text></View>
            ) : null}
            {a.status === 'DIUNDANG' ? (
              <Text style={{ fontSize: 12, color: '#8696A0', marginTop: 4 }}>Belum pernah masuk ke aplikasi.</Text>
            ) : null}
          </View>
          {aksiAnggota(a).length ? <Text style={{ color: '#B0BAC2', fontSize: 18 }}>‹</Text> : null}
        </View>
      </BarisGeser>
    </View>
  )

  // Tarik ke bawah: muat ulang daftar tab ini, jumlah per tab, dan pengaturan izin
  const tarik = useTarikSegarkan(() => Promise.all([
    muat(1),
    adminPengaturan(sesi.token).then(p => setWajibIzin(p.wajibIzin)).catch(() => undefined),
  ]))

  if (rinci) {
    return (
      <Rinci
        token={sesi.token} a={rinci} kembali={() => setRinci(null)}
        bisaUbah={rinci.peran === 'USER' || (utama && rinci.peran === 'ADMIN')}
        ubah={() => { setFormTambah(false); setDiubah(rinci); setRinci(null) }}
      />
    )
  }

  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <Text style={[s.judul, { flex: 1 }]}>Kelola anggota</Text>
        {utama ? (
          <Pressable onPress={() => { setDiubah(null); setFormTambah(x => !x) }} hitSlop={12}>
            <Text style={{ color: '#fff', fontSize: 14, fontWeight: '600' }}>{formTambah ? 'Tutup' : '+ Tambah'}</Text>
          </Pressable>
        ) : null}
      </View>
      {diubah ? <FormUbah key={diubah.id} token={sesi.token} a={diubah} batal={() => setDiubah(null)} selesai={() => { setDiubah(null); muat(1) }} /> : null}
      {formTambah ? <FormTambah token={sesi.token} selesai={() => { setFormTambah(false); setTab('AKTIF'); muat(1) }} /> : null}
      {utama ? <DaftarPermintaanKode token={sesi.token} /> : null}
      {utama && wajibIzin !== null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: permukaan().kartu, borderRadius: 18, marginHorizontal: 12, marginTop: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: permukaan().teks }}>Wajib minta izin dulu</Text>
            <Text style={{ fontSize: 12, color: '#667781', marginTop: 2 }}>
              {wajibIzin ? 'Pengguna harus minta izin sebelum memulai percakapan pribadi.' : 'Pengguna langsung bisa memulai percakapan pribadi. Blokir tetap berlaku.'}
            </Text>
          </View>
          <Switch value={wajibIzin} onValueChange={gantiWajibIzin} trackColor={{ true: HIJAU, false: '#C5CDD3' }} thumbColor={wajibIzin ? HIJAU_TUA : '#f4f4f4'} />
        </View>
      ) : null}
      <View style={s.tab}>
        {TAB.map(t => (
          <Pressable key={t.status} style={[s.tabItem, tab === t.status && s.tabAktif]} onPress={() => { if (t.status === tab) return; setData([]); setTotal(0); setDimuat(false); setTab(t.status) }}>
            <Text style={[s.tabTeks, tab === t.status && s.tabTeksAktif]}>{t.label}{jumlah[t.status] ? ` (${jumlah[t.status]})` : ''}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput style={s.cari} value={cari} onChangeText={setCari} placeholder="Cari nama atau nomor" />
      {tab === 'MENUNGGU' && data.length > 1 ? (
        <Pressable
          style={[s.tombol, { marginHorizontal: 16, marginTop: 0, marginBottom: 6 }]}
          onPress={() => konfirmasi('Setujui semua?', `${data.length} anggota yang tampil akan disetujui.`, 'Setujui semua', () => adminSetujuiBanyak(sesi.token, data.map(x => x.id)))}
        >
          <Text style={s.tombolTeks}>Setujui {data.length} yang tampil</Text>
        </Pressable>
      ) : null}
      {galat ? <Text style={s.galat}>{galat}</Text> : null}
      <FlatList
        data={data}
        refreshControl={tarik}
        extraData={terbukaId}
        onScrollBeginDrag={() => setTerbukaId(null)}
        keyExtractor={a => a.id}
        renderItem={({ item }) => baris(item)}
        onEndReached={() => { if (dimuat && !sibuk && data.length > 0 && data.length < total) muat(halaman + 1) }}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={!dimuat ? <ActivityIndicator style={{ margin: 32 }} /> : galat ? undefined : <Text style={s.kosong}>Tidak ada anggota di daftar ini.</Text>}
        ListFooterComponent={sibuk && halaman > 1 && data.length ? <ActivityIndicator style={{ margin: 16 }} /> : undefined}
      />
    </View>
  )
}

function FormTambah({ token, selesai }: { token: string; selesai: () => void }) {
  const [nama, setNama] = useState('')
  const [nomor, setNomor] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState('')
  return (
    <View style={[s.kartu, { padding: 16, marginTop: 12 }]}>
      <TextInput style={s.formKolom} value={nama} onChangeText={setNama} placeholder="Nama lengkap" />
      <TextInput style={s.formKolom} value={nomor} onChangeText={setNomor} placeholder="Nomor HP (08xx…)" keyboardType="phone-pad" />
      {galat ? <Text style={s.galat}>{galat}</Text> : null}
      <Text style={[s.info, { textAlign: 'left' }]}>Anggota yang ditambahkan admin utama langsung aktif dan bisa masuk dengan kode WhatsApp.</Text>
      <Pressable
        style={[s.tombol, sibuk && { opacity: 0.5 }]}
        disabled={sibuk}
        onPress={async () => {
          setSibuk(true)
          setGalat('')
          try { await adminTambah(token, nomor, nama); selesai() } catch (e) { setGalat((e as Error).message) } finally { setSibuk(false) }
        }}
      >
        {sibuk ? <ActivityIndicator color="#fff" /> : <Text style={s.tombolTeks}>Tambahkan</Text>}
      </Pressable>
    </View>
  )
}

function FormUbah({ token, a, batal, selesai }: { token: string; a: AnggotaAdmin; batal: () => void; selesai: () => void }) {
  const [nama, setNama] = useState(a.nama)
  const [nomor, setNomor] = useState(tampilNomor(a.nomorHp))
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState('')
  return (
    <View style={[s.kartu, { padding: 16, marginTop: 12 }]}>
      <Text style={{ fontWeight: '700', color: permukaan().teks, marginBottom: 8 }}>Ubah data anggota</Text>
      <TextInput style={s.formKolom} value={nama} onChangeText={setNama} placeholder="Nama lengkap" />
      <TextInput style={s.formKolom} value={nomor} onChangeText={setNomor} placeholder="Nomor HP (08xx…)" keyboardType="phone-pad" />
      {galat ? <Text style={s.galat}>{galat}</Text> : null}
      <Text style={[s.info, { textAlign: 'left' }]}>Anggota masuk dengan kode WhatsApp ke nomor ini. Perubahan nomor tidak mengeluarkan perangkat yang sudah masuk.</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Pressable style={[s.tombolTepi, { flex: 1 }]} disabled={sibuk} onPress={batal}>
          <Text style={s.tombolTepiTeks}>Batal</Text>
        </Pressable>
        <Pressable
          style={[s.tombol, { flex: 1 }, sibuk && { opacity: 0.5 }]}
          disabled={sibuk}
          onPress={async () => {
            const d: { nama?: string; nomorHp?: string } = {}
            if (nama.trim() !== a.nama) d.nama = nama.trim()
            if (nomor.trim() && nomor.replace(/\D/g, '') !== tampilNomor(a.nomorHp).replace(/\D/g, '')) d.nomorHp = nomor
            if (!d.nama && !d.nomorHp) { batal(); return }
            setSibuk(true)
            setGalat('')
            try { await adminUbah(token, a.id, d); selesai() } catch (e) { setGalat((e as Error).message) } finally { setSibuk(false) }
          }}
        >
          {sibuk ? <ActivityIndicator color="#fff" /> : <Text style={s.tombolTeks}>Simpan</Text>}
        </Pressable>
      </View>
    </View>
  )
}

const LABEL_STATUS: Record<string, string> = { AKTIF: 'Aktif', MENUNGGU: 'Menunggu persetujuan', DIUNDANG: 'Belum masuk', DITANGGUHKAN: 'Diblokir' }
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const tglPendek = (iso: string | null) => { if (!iso) return null; const d = new Date(iso); return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}` }

const WARNA_STATUS: Record<string, { latar: string; teks: string }> = {
  AKTIF: { latar: '#2E9E62', teks: '#fff' },
  MENUNGGU: { latar: '#F5C518', teks: '#3A2E00' },
  DIUNDANG: { latar: 'rgba(255,255,255,0.22)', teks: '#fff' },
  DITANGGUHKAN: { latar: '#E53935', teks: '#fff' },
}
const LABEL_UNIT: Record<string, string> = {
  HURIA: 'Huria', RESORT: 'Resort', DISTRIK: 'Distrik', BIRO: 'Kantor Pusat', KANTOR_PUSAT: 'Kantor Pusat', LEMBAGA: 'Lembaga', PUSAT: 'Pusat',
}
const WARNA_UNIT: Record<string, string> = { HURIA: '#2E9E62', RESORT: '#1976D2', DISTRIK: '#7B4FD6', BIRO: '#C98A00', KANTOR_PUSAT: '#C98A00', LEMBAGA: '#D2557A' }
const labelUnit = (u: string) => LABEL_UNIT[u] ?? (u ? u.charAt(0) + u.slice(1).toLowerCase().replace(/_/g, ' ') : 'Unit')

/** Detail satu anggota untuk admin: data ApaKabaR dicocokkan dengan jabatan, tempat bertugas, dan foto dari superapp. */
function Rinci({ token, a, kembali, bisaUbah, ubah }: { token: string; a: AnggotaAdmin; kembali: () => void; bisaUbah: boolean; ubah: () => void }) {
  const P = permukaan()
  const [d, setD] = useState<DetailAnggotaAdmin | null>(null)
  const [galat, setGalat] = useState('')
  const [fotoRusak, setFotoRusak] = useState(false)
  const ambil = useCallback(
    () => adminDetail(token, a.id).then(r => { setD(r); setGalat('') }).catch(e => setGalat((e as Error).message)),
    [token, a.id],
  )
  useEffect(() => { ambil() }, [ambil])
  const tarik = useTarikSegarkan(ambil)
  const sp = d?.superapp
  const ws = WARNA_STATUS[a.status] ?? WARNA_STATUS.DIUNDANG
  const calon = sp?.penugasan.some(p => p.jenis === 'CALON')
  const sumber = !d ? null : sp ? (calon ? 'Calon pelayan' : 'Pelayan') : d.sumberPelayanId ? 'Pelayan' : null

  const judulBagian = (t: string) => (
    <Text style={{ fontSize: 12, fontWeight: '800', letterSpacing: 0.8, color: P.teksPudar, marginTop: 22, marginBottom: 8, marginHorizontal: 8 }}>{t}</Text>
  )
  const kartu = { backgroundColor: P.kartu, borderRadius: 18, borderWidth: 1, borderColor: P.garis, overflow: 'hidden' } as const
  const baris = (label: string, nilai: ReactNode, i: number) => (
    <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: P.garis }}>
      <Text style={{ fontSize: 14, color: P.teksPudar, width: 92 }}>{label}</Text>
      <View style={{ flex: 1, alignItems: 'flex-end' }}>
        {typeof nilai === 'string' ? <Text style={{ fontSize: 15, fontWeight: '600', color: P.teks, textAlign: 'right' }}>{nilai}</Text> : nilai}
      </View>
    </View>
  )
  const pil = (teks: string, latar: string, warnaTeks: string) => (
    <View style={{ backgroundColor: latar, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3 }}>
      <Text style={{ color: warnaTeks, fontSize: 11, fontWeight: '800', letterSpacing: 0.4 }}>{teks}</Text>
    </View>
  )

  // Kecocokan nomor HP ApaKabaR dengan superapp
  const cocok = !sp ? null : sp.nomorCocok === null
    ? { ikon: '–', warna: P.teksPudar, latar: P.kartuTekan, teks: 'Superapp belum mencatat nomor HP pelayan ini.' }
    : sp.nomorCocok
      ? { ikon: '✓', warna: '#1B7F4B', latar: '#E4F5EC', teks: 'Sama dengan nomor di superapp' }
      : { ikon: '!', warna: '#C62828', latar: '#FDECEC', teks: `Berbeda dengan superapp (${sp.hp.map(tampilNomor).join(', ')}). Pastikan orangnya benar.` }

  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <Text style={[s.judul, { flex: 1 }]}>Detail anggota</Text>
        {bisaUbah ? (
          <Pressable onPress={ubah} hitSlop={12} style={({ pressed }) => ({ backgroundColor: pressed ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.16)', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 6 })}>
            <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>Ubah</Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView refreshControl={tarik} contentContainerStyle={{ padding: 12, paddingBottom: 48 }} style={{ backgroundColor: P.latar }}>
        {/* Kartu identitas */}
        <View style={{ borderRadius: 26, backgroundColor: P.header, padding: 20, overflow: 'hidden' }}>
          <View pointerEvents="none" style={{ position: 'absolute', right: -50, top: -60, width: 190, height: 190, borderRadius: 95, backgroundColor: 'rgba(255,255,255,0.07)' }} />
          <View pointerEvents="none" style={{ position: 'absolute', left: -40, bottom: -70, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.05)' }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <View style={{ padding: 3, borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.9)' }}>
              {sp?.fotoUrl && !fotoRusak ? (
                <Image source={{ uri: sp.fotoUrl }} onError={() => setFotoRusak(true)} style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: '#DDD' }} />
              ) : (
                <Avatar jenis="anggota" id={a.id} v={d?.anggota.fotoV} nama={a.nama} ukuran={84} />
              )}
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: -0.2 }} numberOfLines={3}>{sp?.nama ?? a.nama}</Text>
              <Text style={{ color: P.subjudul, fontSize: 14 }}>{tampilNomor(a.nomorHp)}</Text>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                {pil((LABEL_STATUS[a.status] ?? a.status).toUpperCase(), ws.latar, ws.teks)}
                {a.peran !== 'USER' ? pil(a.peran === 'ADMIN_UTAMA' ? 'ADMIN UTAMA' : 'ADMIN', '#F5C518', '#3A2E00') : null}
                {sumber ? pil(sumber.toUpperCase(), 'rgba(255,255,255,0.18)', '#fff') : null}
              </View>
            </View>
          </View>
          {sp && sp.nama !== a.nama ? (
            <View style={{ marginTop: 16, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 }}>
              <Text style={{ color: P.subjudul, fontSize: 12.5 }}>Nama di ApaKabaR: <Text style={{ color: '#fff', fontWeight: '700' }}>{a.nama}</Text></Text>
            </View>
          ) : null}
        </View>

        {judulBagian('AKUN APAKABAR')}
        <View style={kartu}>
          {baris('Nomor HP', tampilNomor(a.nomorHp), 0)}
          {baris('Status', LABEL_STATUS[a.status] ?? a.status, 1)}
          {baris('Peran', a.peran === 'ADMIN_UTAMA' ? 'Admin utama' : a.peran === 'USER' ? 'Pengguna' : 'Admin', 2)}
          {baris('Bergabung', tglPendek(a.dibuatPada) ?? '–', 3)}
          {cocok ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, margin: 12, marginTop: 4, padding: 12, borderRadius: 14, backgroundColor: P.gelap ? P.kartuTekan : cocok.latar }}>
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: cocok.warna, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '900' }}>{cocok.ikon}</Text>
              </View>
              <Text style={{ flex: 1, color: cocok.warna, fontSize: 13.5, fontWeight: '600', lineHeight: 19 }}>{cocok.teks}</Text>
            </View>
          ) : null}
        </View>

        {judulBagian('JABATAN & TEMPAT BERTUGAS')}
        <View style={kartu}>
          {!d && !galat ? <ActivityIndicator style={{ marginVertical: 22 }} color={P.aksen} /> : null}
          {galat || d?.superappGalat || (sp && !sp.penugasan.length) ? (
            <Text style={{ color: galat ? '#C62828' : P.teksPudar, padding: 16, lineHeight: 20 }}>
              {galat || d?.superappGalat || 'Tidak ada penugasan aktif di superapp.'}
            </Text>
          ) : null}
          {sp?.penugasan.map((p, i) => {
            const w = WARNA_UNIT[p.unitOrg] ?? P.aksen
            return (
              <View key={i} style={{ flexDirection: 'row', gap: 12, paddingVertical: 14, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: P.garis }}>
                <View style={{ width: 4, borderRadius: 2, backgroundColor: w }} />
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.6, color: w }}>{labelUnit(p.unitOrg).toUpperCase()}</Text>
                    {p.plt ? pil('PLT.', P.aksenMuda, P.aksenTua) : null}
                    {p.jenis === 'CALON' ? pil('CALON', P.aksenMuda, P.aksenTua) : null}
                  </View>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: P.teks }}>{p.jabatan}</Text>
                  {p.unit ? <Text style={{ fontSize: 14.5, color: P.teks }}>{p.unit}</Text> : null}
                  {p.induk ? <Text style={{ fontSize: 13, color: P.teksPudar }}>{p.induk}</Text> : null}
                  {p.sejak ? <Text style={{ fontSize: 12, color: P.teksPudar, marginTop: 2 }}>Sejak {tglPendek(p.sejak)}</Text> : null}
                </View>
              </View>
            )
          })}
          {sp && sp.status !== 'AKTIF' ? (
            <View style={{ margin: 12, marginTop: 0, padding: 12, borderRadius: 14, backgroundColor: P.gelap ? P.kartuTekan : '#FDECEC' }}>
              <Text style={{ color: '#C62828', fontWeight: '600' }}>Status di superapp: {sp.status}</Text>
            </View>
          ) : null}
        </View>
        {sp ? <Text style={{ fontSize: 12, color: P.teksPudar, textAlign: 'center', marginTop: 12 }}>Data jabatan diambil langsung dari superapp HKBP.</Text> : null}
      </ScrollView>
    </View>
  )
}

const tampilHp = (n: string) => (n.startsWith('62') ? '0' + n.slice(2) : n)

/**
 * Permintaan kode masuk dari pengguna yang tidak memakai WhatsApp (khusus admin utama). Kode yang diterbitkan
 * hanya tampil sekali di sini; sampaikan langsung kepada orangnya (telepon atau tatap muka), jangan diteruskan.
 */
function DaftarPermintaanKode({ token }: { token: string }) {
  const [daftar, setDaftar] = useState<PermintaanKode[]>([])
  const [sibuk, setSibuk] = useState<string | null>(null)
  const muat = useCallback(() => { adminPermintaanKode(token).then(setDaftar).catch(() => {}) }, [token])
  useEffect(() => { muat() }, [muat])
  if (!daftar.length) return null
  const terbitkan = (p: PermintaanKode) => Alert.alert(
    'Terbitkan kode masuk?',
    `Untuk ${p.anggota.nama} (${tampilHp(p.anggota.nomorHp)}). Pastikan Anda sudah memastikan orangnya, misalnya dengan menelepon nomor tersebut.`,
    [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Terbitkan', onPress: async () => {
          setSibuk(p.id)
          try {
            const k = await adminTerbitkanKode(token, p.id)
            const sampai = new Date(k.kedaluwarsa).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
            Alert.alert(`Kode untuk ${k.nama}`, `${k.kode.slice(0, 3)} ${k.kode.slice(3)}\n\nBerlaku sampai pukul ${sampai}. Sampaikan langsung kepada orangnya. Kode ini tidak dapat ditampilkan lagi.`)
            muat()
          } catch (e) { Alert.alert('Gagal', (e as Error).message) } finally { setSibuk(null) }
        },
      },
    ],
  )
  const tolak = (p: PermintaanKode) => Alert.alert('Tolak permintaan?', `${p.anggota.nama} tidak akan menerima kode.`, [
    { text: 'Batal', style: 'cancel' },
    { text: 'Tolak', style: 'destructive', onPress: () => { adminTolakKode(token, p.id).then(muat).catch(e => Alert.alert('Gagal', (e as Error).message)) } },
  ])
  return (
    <View style={{ backgroundColor: '#FFF8E6', borderRadius: 18, marginHorizontal: 12, marginTop: 12, padding: 14, gap: 10, borderWidth: 1, borderColor: '#F1D9A0' }}>
      <Text style={{ fontSize: 14, fontWeight: '800', color: '#7A5A00' }}>Permintaan kode masuk ({daftar.length})</Text>
      <Text style={{ fontSize: 12, color: '#7A5A00', lineHeight: 17 }}>Dari anggota yang tidak memakai WhatsApp. Terbitkan kode lalu sampaikan langsung kepada orangnya.</Text>
      {daftar.map(p => (
        <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: permukaan().kartu, borderRadius: 14, padding: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: permukaan().teks }} numberOfLines={1}>{p.anggota.nama}</Text>
            <Text style={{ fontSize: 12.5, color: '#667781' }}>{tampilHp(p.anggota.nomorHp)} · {new Date(p.dibuatPada).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</Text>
          </View>
          {sibuk === p.id ? <ActivityIndicator color={HIJAU_TUA} /> : (
            <>
              <Pressable onPress={() => tolak(p)} hitSlop={6}><Text style={{ color: MERAH, fontWeight: '700', fontSize: 13 }}>Tolak</Text></Pressable>
              <Pressable onPress={() => terbitkan(p)} style={{ backgroundColor: HIJAU_TUA, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7 }}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>Terbitkan kode</Text>
              </Pressable>
            </>
          )}
        </View>
      ))}
    </View>
  )
}
