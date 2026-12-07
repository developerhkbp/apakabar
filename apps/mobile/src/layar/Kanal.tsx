import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useState, type ReactElement, type ReactNode } from 'react'
import { ActivityIndicator, Alert, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View, type RefreshControlProps } from 'react-native'
import { Avatar, pilihFoto } from '../avatar'
import { ABU, GARIS, HIJAU, HIJAU_TUA, s, TEKS, waktuDaftar } from '../gaya'
import {
  aturPetugasKanal, BASE, bacaSalinan, daftarKanal, tokenSekarang, tulisSalinan, ubahFotoKanal, detailKanal, mulaiKanal, percakapanKanal,
  type Anggota, type DetailKanal, type Kanal, type PercakapanMasuk, type PetugasKanal,
} from '../server'
import { TombolKembali } from '../ui'
import { Kontak } from './Kontak'
import { warna as permukaan } from '../gaya'

/** Lambang kanal: logo yang diunggah pimpinan biro, atau inisial biro di petak biru bila belum ada. */
export function LambangKanal({ nama, id, v, ukuran = 46, redup }: { nama: string; id?: string; v?: number; ukuran?: number; redup?: boolean }) {
  const [galat, setGalat] = useState(false)
  useEffect(() => setGalat(false), [id, v])
  if (id && v && !galat) {
    return (
      <Image
        source={{ uri: `${BASE}/foto/kanal/${id}?v=${v}`, headers: { Authorization: `Bearer ${tokenSekarang()}` } }}
        style={{ width: ukuran, height: ukuran, borderRadius: ukuran * 0.3, backgroundColor: '#DFE5E7', opacity: redup ? 0.5 : 1 }}
        onError={() => setGalat(true)}
      />
    )
  }
  const inisial = nama.replace(/^(Biro|Unit Usaha|Kategorial)\s+/i, '').replace(/^Kategorial\s+/i, '').split(/\s+/).filter(w => /^[A-Za-z]/.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase()
  return (
    <View style={{ width: ukuran, height: ukuran, borderRadius: ukuran * 0.3, backgroundColor: redup ? '#C9D3DD' : HIJAU_TUA, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: ukuran * 0.36 }}>{inisial || 'B'}</Text>
    </View>
  )
}

const JENIS: Record<'PELAYAN' | 'CALON' | 'PEGAWAI', { label: string; latar: string; teks: string }> = {
  PELAYAN: { label: 'Pelayan', latar: '#E3F0FB', teks: '#0B4F8A' },
  CALON: { label: 'Calon pelayan', latar: '#FFF3D6', teks: '#8A5A00' },
  PEGAWAI: { label: 'Pegawai', latar: '#E6F4EA', teks: '#1E6B3A' },
}
/** Penanda jenis orang (pelayan / calon pelayan / pegawai) di daftar petugas kanal. */
function LabelJenis({ jenis }: { jenis: 'PELAYAN' | 'CALON' | 'PEGAWAI' }) {
  const j = JENIS[jenis]
  if (!j) return null
  return (
    <View style={{ backgroundColor: j.latar, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 }}>
      <Text style={{ fontSize: 11, fontWeight: '800', color: j.teks }}>{j.label}</Text>
    </View>
  )
}

function Lencana({ n }: { n: number }) {
  return n > 0 ? <View style={s.lencana}><Text style={s.lencanaTeks}>{n}</Text></View> : null
}

/** Isi tab "Channel": daftar kanal resmi biro. */
export function TabKanal({ token, buka, bukaChat, belumBacaKanal, header, terakhir }: {
  token: string
  /** petugas & pimpinan: halaman kelola kanal (percakapan masuk, petugas) */
  buka: (k: Kanal) => void
  /** pengguna biasa: langsung ke percakapannya dengan kanal (dibuat bila belum ada) */
  bukaChat: (k: Kanal) => Promise<void>
  /** pesan terakhir di percakapan saya dengan kanal (id grup percakapan) */
  terakhir?: (grupId: string) => { waktu: number; cuplikan: string } | null
  /** jumlah pesan belum dibaca per kanal (gabungan semua percakapan kanal itu) */
  belumBacaKanal: (kanalId: string) => number
  header: ReactNode
}) {
  const [daftar, setDaftar] = useState<Kanal[] | null>(null)
  const [galat, setGalat] = useState('')
  const [segar, setSegar] = useState(false)
  const [membuka, setMembuka] = useState<string | null>(null)
  const muat = useCallback(() => daftarKanal(token).then(d => { setDaftar(d); setGalat(''); tulisSalinan('kanal', d) }).catch(e => setGalat((e as Error).message)), [token])
  useEffect(() => {
    // Salinan di HP tampil dulu (juga saat belum tersambung), lalu diganti data server
    let hidup = true
    bacaSalinan<Kanal[]>('kanal').then(d => { if (hidup && d) setDaftar(x => x ?? d) })
    muat()
    return () => { hidup = false }
  }, [muat])
  const tugas = (daftar ?? []).filter(k => k.sayaPetugas || k.sayaPimpinan)
  const lain = (daftar ?? []).filter(k => !(k.sayaPetugas || k.sayaPimpinan))
  const baris = (k: Kanal) => {
    const n = belumBacaKanal(k.id)
    const akhir = k.percakapanSaya && terakhir ? terakhir(k.percakapanSaya) : null
    const pilih = async () => {
      if (k.sayaPetugas || k.sayaPimpinan) return buka(k)
      if (!k.tersedia) return Alert.alert(k.nama, 'Kanal ini belum tersedia karena pimpinannya belum terdaftar di ApaKabaR.')
      if (membuka) return
      setMembuka(k.id)
      try { await bukaChat(k) } catch (e) { Alert.alert('Belum dapat menghubungi', (e as Error).message) } finally { setMembuka(null) }
    }
    return (
      <Pressable
        key={k.id}
        onPress={pilih}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14, marginHorizontal: 12, marginVertical: 4, borderRadius: 20, backgroundColor: pressed ? '#F3F7FB' : permukaan().kartu, borderWidth: 1, borderColor: n ? '#CFE3F8' : '#EBEFF3', opacity: k.tersedia ? 1 : 0.6 })}
      >
        <View style={{ flex: 1 }}>
          <Text style={[s.nama, { fontWeight: n ? '800' : '700' }]} numberOfLines={2}>{k.nama}</Text>
          <Text style={[s.cuplikan, { marginTop: 3 }]} numberOfLines={1}>
            {!k.tersedia ? 'Belum tersedia' : k.sayaPimpinan ? 'Anda pimpinan · ketuk untuk kelola' : k.sayaPetugas ? 'Anda petugas kanal ini' : akhir ? akhir.cuplikan : k.percakapanSaya ? 'Lanjutkan percakapan' : 'Ketuk untuk menghubungi'}
          </Text>
        </View>
        {membuka === k.id ? <ActivityIndicator color={HIJAU_TUA} /> : <Lencana n={n} />}
      </Pressable>
    )
  }
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={segar} onRefresh={async () => { setSegar(true); await muat(); setSegar(false) }} />}
    >
      {header}
      {daftar === null && !galat ? <ActivityIndicator style={{ marginTop: 40 }} color={HIJAU_TUA} /> : null}
      {galat ? <Text style={s.kosong}>{daftar ? 'Daftar kanal belum bisa diperbarui. Menampilkan salinan yang tersimpan di HP.' : galat}</Text> : null}
      {tugas.length ? <Text style={gayaSeksi}>KANAL TEMPAT ANDA BERTUGAS</Text> : null}
      {tugas.map(baris)}
      {lain.length ? <Text style={gayaSeksi}>{tugas.length ? 'KANAL LAIN' : 'KANAL KANTOR PUSAT'}</Text> : null}
      {lain.map(baris)}
      {daftar?.length ? (
        <Text style={{ color: ABU, fontSize: 12.5, textAlign: 'center', paddingHorizontal: 28, paddingTop: 14, lineHeight: 18 }}>
          Percakapan dengan kanal bersifat pribadi dan terenkripsi ujung ke ujung: hanya Anda dan petugas biro yang dapat membacanya.
        </Text>
      ) : null}
    </ScrollView>
  )
}

const gayaSeksi = { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 6, fontSize: 12, fontWeight: '800', color: '#8696A0', letterSpacing: 0.6 } as const

/** Detail satu kanal: menghubungi kanal, kotak masuk petugas, dan pengaturan petugas oleh pimpinan. */
export function LayarKanal({ token, kanalId, namaAwal, anggota, kembali, bukaPercakapan, belumBaca, terakhir, tarik }: {
  token: string
  kanalId: string
  namaAwal: string
  anggota: Anggota[]
  kembali: () => void
  /** membuka percakapan kanal (grup) berdasarkan id grup; daftar grup dimuat ulang bila perlu */
  bukaPercakapan: (grupId: string) => Promise<void>
  belumBaca: (grupId: string) => number
  terakhir: (grupId: string) => { waktu: number; cuplikan: string } | null
  tarik?: ReactElement<RefreshControlProps>
}) {
  const [d, setD] = useState<DetailKanal | null>(null)
  const [masuk, setMasuk] = useState<PercakapanMasuk[]>([])
  const [galat, setGalat] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const [bagian, setBagian] = useState<'masuk' | 'petugas'>('masuk')
  const [pilihOrang, setPilihOrang] = useState(false)
  const muat = useCallback(async () => {
    try {
      const x = await detailKanal(token, kanalId)
      setD(x)
      if (x.sayaPetugas) setMasuk(await percakapanKanal(token, kanalId))
      setGalat('')
    } catch (e) { setGalat((e as Error).message) }
  }, [token, kanalId])
  useEffect(() => { muat() }, [muat])

  const [gantiLogo, setGantiLogo] = useState(false)
  /** Pimpinan biro / admin utama: pilih gambar baru, atau kembalikan ke inisial biro. */
  const ubahLogo = () => {
    const simpan = async (ambil: () => Promise<string | null | undefined>) => {
      setGantiLogo(true)
      try {
        const data = await ambil()
        if (data === undefined) return
        const r = await ubahFotoKanal(token, kanalId, data)
        setD(x => (x ? { ...x, fotoV: data ? r.fotoV : 0 } : x))
      } catch (e) { Alert.alert('Logo kanal', (e as Error).message) } finally { setGantiLogo(false) }
    }
    const pilih = () => simpan(async () => (await pilihFoto()) ?? undefined)
    if (!d?.fotoV) return pilih()
    Alert.alert('Logo kanal', undefined, [
      { text: 'Pilih gambar baru', onPress: pilih },
      { text: 'Pakai inisial biro', style: 'destructive', onPress: () => simpan(async () => null) },
      { text: 'Batal', style: 'cancel' },
    ])
  }

  const hubungi = async () => {
    setSibuk(true)
    try {
      const r = await mulaiKanal(token, kanalId)
      await bukaPercakapan(r.grupId)
    } catch (e) { Alert.alert('Belum dapat menghubungi', (e as Error).message) } finally { setSibuk(false) }
  }
  const atur = async (p: { id: string; nama: string }, aktif: boolean) => {
    try { setD(await aturPetugasKanal(token, kanalId, p.id, aktif)) } catch (e) { Alert.alert('Gagal', (e as Error).message) }
  }

  if (pilihOrang) {
    return (
      <Kontak
        anggota={anggota}
        kembali={() => setPilihOrang(false)}
        pilih={a => {
          setPilihOrang(false)
          Alert.alert(`Tugaskan ${a.nama}?`, `${a.nama} akan dapat membaca dan menjawab semua percakapan di ${d?.nama ?? namaAwal}.`, [
            { text: 'Batal', style: 'cancel' },
            { text: 'Tugaskan', onPress: () => atur(a, true) },
          ])
        }}
      />
    )
  }

  const petugas = d?.petugas ?? []
  const P = permukaan()
  const warnaKartu = (StyleSheet.flatten(s.header)?.backgroundColor as string | undefined) ?? P.header
  // Penanggung jawab: kepala biro (atau Sekretaris Jenderal) dulu, lalu wakilnya.
  const pimpinan = petugas.filter(p => p.pimpinan)
    .sort((a, b) => Number(/^wakil/i.test(a.jabatanPimpinan ?? '')) - Number(/^wakil/i.test(b.jabatanPimpinan ?? '')) || a.nama.localeCompare(b.nama, 'id'))
  const KELOMPOK: { kunci: 'PELAYAN' | 'CALON' | 'PEGAWAI' | null; judul: string }[] = [
    { kunci: 'PELAYAN', judul: 'PELAYAN' },
    { kunci: 'CALON', judul: 'CALON PELAYAN' },
    { kunci: 'PEGAWAI', judul: 'PEGAWAI' },
    { kunci: null, judul: 'LAINNYA' },
  ]
  const kelompok = KELOMPOK.map(k => ({
    ...k,
    daftar: petugas.filter(p => !p.pimpinan && (p.jenis ?? null) === k.kunci)
      .sort((a, b) => Number(b.bertugas) - Number(a.bertugas) || a.nama.localeCompare(b.nama, 'id')),
  })).filter(k => k.daftar.length)

  const kartuPimpinan = (p: PetugasKanal, utama: boolean) => {
    const ukuran = utama ? 68 : 52
    return (
      <View key={p.id} style={{ borderRadius: 24, backgroundColor: warnaKartu, padding: utama ? 18 : 14, overflow: 'hidden' }}>
        <View pointerEvents="none" style={{ position: 'absolute', right: -50, top: -60, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(255,255,255,0.07)' }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: -40, bottom: -70, width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.05)' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ padding: 3, borderRadius: ukuran, backgroundColor: 'rgba(255,255,255,0.92)' }}>
            <Avatar jenis="anggota" id={p.id} v={p.fotoV} nama={p.nama} ukuran={ukuran} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '800', letterSpacing: 0.9 }} numberOfLines={1}>
              {(p.jabatanPimpinan ?? 'Pimpinan biro').toUpperCase()}
            </Text>
            <Text style={{ color: '#fff', fontSize: utama ? 19 : 16.5, fontWeight: '800', letterSpacing: -0.2 }} numberOfLines={2}>{p.nama}</Text>
            <View style={{ flexDirection: 'row', marginTop: 3 }}>
              <View style={{ backgroundColor: '#F5C518', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3 }}>
                <Text style={{ color: '#3A2E00', fontSize: 10.5, fontWeight: '800', letterSpacing: 0.5 }}>PENANGGUNG JAWAB</Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    )
  }

  const barisPetugas = (p: PetugasKanal, n: number) => (
    <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 14, borderTopWidth: n ? 1 : 0, borderTopColor: P.garis, opacity: p.bertugas ? 1 : 0.55 }}>
      <Avatar jenis="anggota" id={p.id} v={p.fotoV} nama={p.nama} ukuran={42} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: P.teks }} numberOfLines={1}>{p.nama}</Text>
        <Text style={{ fontSize: 12.5, color: P.teksPudar, marginTop: 1 }} numberOfLines={1}>
          {p.dariBiro ? (p.dikecualikan ? 'Dikeluarkan dari tugas kanal' : 'Bertugas di biro ini') : 'Ditugaskan dari luar biro'}
        </Text>
      </View>
      {d?.bolehKelola ? (
        <Switch
          value={p.bertugas}
          onValueChange={v => (v ? atur(p, true) : Alert.alert(`Keluarkan ${p.nama} dari tugas kanal?`, 'Ia tidak lagi dapat membaca pesan baru di kanal ini.', [
            { text: 'Batal', style: 'cancel' },
            { text: 'Keluarkan', style: 'destructive', onPress: () => atur(p, false) },
          ]))}
          trackColor={{ true: HIJAU }}
        />
      ) : null}
    </View>
  )
  const judulBagian = (teks: string, kanan?: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 22, marginBottom: 8, marginHorizontal: 20 }}>
      <Text style={{ flex: 1, fontSize: 12, fontWeight: '800', letterSpacing: 0.9, color: P.teksPudar }}>{teks}</Text>
      {kanan ? <Text style={{ fontSize: 12, fontWeight: '600', color: P.teksPudar }}>{kanan}</Text> : null}
    </View>
  )

  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <View style={{ flex: 1 }}>
          <Text style={s.judul} numberOfLines={1}>{d?.nama ?? namaAwal}</Text>
          <Text style={s.subjudul}>{d ? `Kanal Kantor Pusat · ${d.jumlahPetugas} petugas` : 'Kanal Kantor Pusat'}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} refreshControl={tarik}>
        <View style={{ alignItems: 'center', paddingTop: 22, paddingHorizontal: 24, gap: 10 }}>
          <Pressable disabled={!d?.bolehKelola || gantiLogo} onPress={ubahLogo} style={{ alignItems: 'center', gap: 6 }}>
            <LambangKanal nama={d?.nama ?? namaAwal} id={kanalId} v={d?.fotoV} ukuran={72} redup={d ? !d.tersedia : false} />
            {d?.bolehKelola ? (gantiLogo ? <ActivityIndicator color={HIJAU_TUA} /> : <Text style={{ color: HIJAU_TUA, fontWeight: '700', fontSize: 13 }}>Ganti logo</Text>) : null}
          </Pressable>
          {d?.deskripsi ? <Text style={{ color: permukaan().teks, textAlign: 'center', lineHeight: 20 }}>{d.deskripsi}</Text> : null}
          {galat ? <Text style={s.galat}>{galat}</Text> : null}
          {!d && !galat ? <ActivityIndicator color={HIJAU_TUA} /> : null}
          {d && !d.tersedia ? (
            <Text style={{ color: ABU, textAlign: 'center', lineHeight: 20 }}>Kanal ini belum tersedia karena pimpinan biro belum terdaftar di ApaKabaR.</Text>
          ) : null}
          {d && d.tersedia && !d.sayaPetugas ? (
            <Pressable style={[s.tombol, { alignSelf: 'stretch', marginTop: 4 }, sibuk && { opacity: 0.6 }]} disabled={sibuk} onPress={hubungi}>
              {sibuk ? <ActivityIndicator color="#fff" /> : <Text style={s.tombolTeks}>Kirim pesan ke {d.nama}</Text>}
            </Pressable>
          ) : null}
          {d && !d.sayaPetugas ? (
            <Text style={{ color: ABU, fontSize: 12.5, textAlign: 'center', lineHeight: 18 }}>
              Percakapan Anda hanya dapat dibaca Anda dan petugas {d.nama}. Pengguna lain tidak dapat melihatnya.
            </Text>
          ) : null}
        </View>

        {d?.sayaPetugas || d?.bolehKelola ? (
          <View style={{ flexDirection: 'row', marginHorizontal: 14, marginTop: 20, backgroundColor: '#E3EAF1', borderRadius: 14, padding: 3 }}>
            {(['masuk', 'petugas'] as const).map(b => (
              <Pressable key={b} onPress={() => setBagian(b)} style={{ flex: 1, paddingVertical: 9, borderRadius: 11, alignItems: 'center', backgroundColor: bagian === b ? permukaan().kartu : 'transparent' }}>
                <Text style={{ fontWeight: '700', color: bagian === b ? HIJAU_TUA : ABU }}>{b === 'masuk' ? `Percakapan masuk${masuk.length ? ` (${masuk.length})` : ''}` : `Petugas${petugas.length ? ` (${petugas.filter(p => p.bertugas).length})` : ''}`}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {(d?.sayaPetugas || d?.bolehKelola) && bagian === 'masuk' ? (
          <View style={{ marginTop: 8 }}>
            {!masuk.length ? <Text style={s.kosong}>Belum ada percakapan masuk.</Text> : null}
            {[...masuk]
              .sort((a, b) => (terakhir(b.grupId)?.waktu ?? Date.parse(b.dibuatPada)) - (terakhir(a.grupId)?.waktu ?? Date.parse(a.dibuatPada)))
              .map(m => {
                const n = belumBaca(m.grupId)
                const t = terakhir(m.grupId)
                return (
                  <Pressable key={m.grupId} onPress={() => bukaPercakapan(m.grupId)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 16, backgroundColor: pressed ? '#F3F7FB' : 'transparent' })}>
                    <Avatar jenis="anggota" id={m.pemohon.id} v={m.pemohon.fotoV} nama={m.pemohon.nama} ukuran={44} />
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Text style={[s.nama, { flex: 1, fontWeight: n ? '800' : '600' }]} numberOfLines={1}>{m.pemohon.nama}</Text>
                        {t ? <Text style={{ fontSize: 12, color: n ? '#1976D2' : ABU }}>{waktuDaftar(t.waktu)}</Text> : null}
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={[s.cuplikan, { flex: 1 }]} numberOfLines={1}>{t?.cuplikan ?? 'Belum ada pesan di perangkat ini'}</Text>
                        <Lencana n={n} />
                      </View>
                    </View>
                  </Pressable>
                )
              })}
          </View>
        ) : null}

        {(d?.sayaPetugas || d?.bolehKelola) && bagian === 'petugas' ? (
          <View>
            {pimpinan.length ? (
              <>
                {judulBagian('PENANGGUNG JAWAB')}
                <View style={{ marginHorizontal: 12, gap: 10 }}>
                  {pimpinan.map((p, n) => kartuPimpinan(p, n === 0))}
                </View>
              </>
            ) : null}
            {kelompok.map(k => (
              <View key={k.judul}>
                {judulBagian(k.judul, `${k.daftar.filter(p => p.bertugas).length} bertugas`)}
                <View style={{ backgroundColor: P.kartu, marginHorizontal: 12, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: P.garis }}>
                  {k.daftar.map(barisPetugas)}
                </View>
              </View>
            ))}
            {d?.bolehKelola ? (
              <>
                <Pressable
                  onPress={() => setPilihOrang(true)}
                  style={({ pressed }) => ({ marginHorizontal: 12, marginTop: 18, paddingVertical: 14, borderRadius: 16, alignItems: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: P.aksen, backgroundColor: pressed ? P.aksenMuda : 'transparent' })}
                >
                  <Text style={{ color: P.aksenTua, fontWeight: '700', fontSize: 15 }}>+ Tugaskan orang lain</Text>
                </Pressable>
                <Text style={{ color: P.teksPudar, fontSize: 12.5, marginTop: 10, marginHorizontal: 20, lineHeight: 18, textAlign: 'center' }}>
                  Semua pelayan, calon pelayan, dan pegawai biro ini bertugas secara bawaan. Matikan untuk mengecualikan, atau tambahkan orang dari luar biro.
                </Text>
              </>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </View>
  )
}

