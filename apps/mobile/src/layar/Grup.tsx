import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react'
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View, type RefreshControlProps } from 'react-native'
import {
  buatGrup, detailGrup, hapusGrup, keluarkanDariGrup, tambahAnggotaGrup, ubahNamaGrup, ubahPeranGrup,
  type Anggota, type DetailGrup, type Sesi,
} from '../server'
import { Avatar } from '../avatar'
import { awalNama, s, warna as permukaan } from '../gaya'
import { IkonCari, IkonGaleri, IkonGembok, IkonKamera, IkonKeluar, IkonPensil, IkonSampah, IkonTambahOrang } from '../ikon'
import { useTarikSegarkan } from '../segarkan'
import { Chevron, TombolKembali } from '../ui'

/** Daftar anggota dengan kotak centang dan pencarian. */
function PilihAnggota({ daftar, terpilih, ubah, tarik }: { daftar: Anggota[]; terpilih: Set<string>; ubah: (id: string) => void; tarik?: ReactElement<RefreshControlProps> }) {
  const [cari, setCari] = useState('')
  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase()
    return q ? daftar.filter(a => a.nama.toLowerCase().includes(q)) : daftar
  }, [daftar, cari])
  return (
    <View style={{ flex: 1 }}>
      <TextInput style={s.cari} value={cari} onChangeText={setCari} placeholder="Cari nama" />
      <FlatList
        data={tampil}
        refreshControl={tarik}
        keyExtractor={a => a.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={s.kosong}>Tidak ada anggota yang cocok.</Text>}
        renderItem={({ item }) => {
          const pilih = terpilih.has(item.id)
          return (
            <Pressable style={s.barisObrolan} onPress={() => ubah(item.id)}>
              <View style={s.avatar}><Text style={s.avatarTeks}>{awalNama(item.nama)}</Text></View>
              <Text style={[s.nama, { flex: 1 }]}>{item.nama}</Text>
              <View style={[s.centang, pilih && s.centangAktif]}>{pilih ? <Text style={{ color: '#fff', fontWeight: '700' }}>✓</Text> : null}</View>
            </Pressable>
          )
        }}
      />
    </View>
  )
}

const gunakanPilihan = () => {
  const [terpilih, setTerpilih] = useState<Set<string>>(new Set())
  const ubah = useCallback((id: string) => setTerpilih(x => { const n = new Set(x); n.has(id) ? n.delete(id) : n.add(id); return n }), [])
  const kosongkan = useCallback(() => setTerpilih(new Set()), [])
  return { terpilih, ubah, kosongkan }
}

export function BuatGrup({ sesi, anggota, kembali, selesai, tarik }: { sesi: Sesi; anggota: Anggota[]; kembali: () => void; selesai: (g: DetailGrup) => void; tarik?: ReactElement<RefreshControlProps> }) {
  const [nama, setNama] = useState('')
  const { terpilih, ubah } = gunakanPilihan()
  const [sibuk, setSibuk] = useState(false)
  const bisa = nama.trim().length > 0 && terpilih.size > 0 && !sibuk
  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <View style={{ flex: 1 }}>
          <Text style={s.judul}>Grup baru</Text>
          <Text style={s.subjudul}>{terpilih.size} anggota dipilih</Text>
        </View>
      </View>
      <TextInput style={[s.formKolom, { marginHorizontal: 16, marginTop: 12 }]} value={nama} onChangeText={setNama} placeholder="Nama grup" maxLength={80} />
      <PilihAnggota daftar={anggota} terpilih={terpilih} ubah={ubah} tarik={tarik} />
      <View style={{ padding: 12 }}>
        <Pressable
          style={[s.tombol, { marginTop: 0 }, !bisa && { opacity: 0.4 }]}
          disabled={!bisa}
          onPress={async () => {
            setSibuk(true)
            try { selesai(await buatGrup(sesi.token, nama, [...terpilih])) } catch (e) { Alert.alert('Grup belum dibuat', (e as Error).message) } finally { setSibuk(false) }
          }}
        >
          {sibuk ? <ActivityIndicator color="#fff" /> : <Text style={s.tombolTeks}>Buat grup</Text>}
        </Pressable>
      </View>
    </View>
  )
}

export function InfoGrup({ sesi, grupId, anggota, kembali, bubar, jumlahMedia, bukaGaleri, bukaProfilGrup }: {
  sesi: Sesi; grupId: string; anggota: Anggota[]; kembali: () => void; bubar: () => void
  /** Jumlah lampiran yang pernah dibagikan di grup ini (dari riwayat di perangkat). */
  jumlahMedia: number; bukaGaleri: () => void
  /** Membuka layar foto grup (admin grup boleh mengganti). */
  bukaProfilGrup: () => void
}) {
  const [g, setG] = useState<DetailGrup | null>(null)
  const [galat, setGalat] = useState('')
  const [menambah, setMenambah] = useState(false)
  const [ubahNama, setUbahNama] = useState<string | null>(null)
  const { terpilih, ubah, kosongkan } = gunakanPilihan()
  const [cari, setCari] = useState('')

  const muat = useCallback(async () => {
    try { setG(await detailGrup(sesi.token, grupId)); setGalat('') } catch (e) { setGalat((e as Error).message) }
  }, [sesi.token, grupId])
  useEffect(() => { muat() }, [muat])
  const tarik = useTarikSegarkan(muat)

  // Dipisah per bagian: admin utama aplikasi, admin grup (mis. Praeses & Sekretaris Distrik), lalu anggota. Di tiap bagian Anda paling
  // atas lalu urut nama; pencarian mencocokkan nama atau @username.
  type BarisInfo = { jenis: 'judul'; kunci: string; teks: string; n: number } | { jenis: 'orang'; kunci: string; a: DetailGrup['anggota'][number]; pertama: boolean; terakhir: boolean }
  const daftarAnggota = useMemo<BarisInfo[]>(() => {
    if (!g) return []
    const q = cari.trim().toLowerCase().replace(/^@/, '')
    const cocok = g.anggota.filter(a => !q || a.nama.toLowerCase().includes(q) || (a.username ?? '').includes(q))
    const urut = (l: typeof cocok) => [...l].sort((a, b) => Number(b.id === sesi.id) - Number(a.id === sesi.id) || a.nama.localeCompare(b.nama, 'id'))
    const bagian = [
      { teks: 'ADMIN UTAMA', l: urut(cocok.filter(a => a.utama)) },
      { teks: 'ADMIN GRUP', l: urut(cocok.filter(a => !a.utama && a.peran === 'ADMIN_GRUP')) },
      { teks: 'ANGGOTA', l: urut(cocok.filter(a => !a.utama && a.peran !== 'ADMIN_GRUP')) },
    ]
    return bagian.filter(b => b.l.length).flatMap(b => [
      { jenis: 'judul' as const, kunci: `j:${b.teks}`, teks: b.teks, n: b.l.length },
      ...b.l.map((a, i) => ({ jenis: 'orang' as const, kunci: a.id, a, pertama: i === 0, terakhir: i === b.l.length - 1 })),
    ])
  }, [g, cari, sesi.id])

  const adminAplikasi = sesi.peran === 'ADMIN' || sesi.peran === 'ADMIN_UTAMA'
  const pengelola = adminAplikasi || g?.peranSaya === 'ADMIN_GRUP'
  const jalankan = async (fn: () => Promise<unknown>, sesudah?: () => void) => {
    try { await fn(); if (sesudah) sesudah(); else await muat() } catch (e) { Alert.alert('Tidak berhasil', (e as Error).message) }
  }
  const konfirmasi = (judul: string, isi: string, teksYa: string, fn: () => void) =>
    Alert.alert(judul, isi, [{ text: 'Batal', style: 'cancel' }, { text: teksYa, style: 'destructive', onPress: fn }])

  if (!g) {
    return (
      <View style={s.root}>
        <View style={[s.header, s.barisHeader]}>
          <TombolKembali onPress={kembali} />
          <Text style={s.judul}>Info grup</Text>
        </View>
        {galat ? <Text style={s.galat}>{galat}</Text> : <ActivityIndicator style={{ margin: 32 }} />}
      </View>
    )
  }

  if (menambah) {
    const sudah = new Set(g.anggota.map(a => a.id))
    return (
      <View style={s.root}>
        <StatusBar style="light" />
        <View style={[s.header, s.barisHeader]}>
          <TombolKembali onPress={() => setMenambah(false)} />
          <View style={{ flex: 1 }}>
            <Text style={s.judul}>Tambah anggota</Text>
            <Text style={s.subjudul}>{terpilih.size} dipilih</Text>
          </View>
        </View>
        <PilihAnggota daftar={anggota.filter(a => !sudah.has(a.id))} terpilih={terpilih} ubah={ubah} tarik={tarik} />
        <View style={{ padding: 12 }}>
          <Pressable
            style={[s.tombol, { marginTop: 0 }, !terpilih.size && { opacity: 0.4 }]}
            disabled={!terpilih.size}
            onPress={() => jalankan(() => tambahAnggotaGrup(sesi.token, g.id, [...terpilih]), () => { setMenambah(false); kosongkan(); muat() })}
          >
            <Text style={s.tombolTeks}>Tambahkan</Text>
          </Pressable>
        </View>
      </View>
    )
  }

  const kelolaAnggota = (a: DetailGrup['anggota'][number]) => {
    if (!pengelola || a.id === sesi.id) return
    const adminGrup = a.peran === 'ADMIN_GRUP'
    Alert.alert(a.nama, undefined, [
      {
        text: adminGrup ? 'Cabut admin grup' : 'Jadikan admin grup',
        onPress: () => jalankan(() => ubahPeranGrup(sesi.token, g.id, a.id, adminGrup ? 'ANGGOTA' : 'ADMIN_GRUP')),
      },
      {
        text: 'Keluarkan dari grup',
        style: 'destructive',
        onPress: () => konfirmasi('Keluarkan dari grup?', `${a.nama} tidak akan menerima pesan baru dari grup ini.`, 'Keluarkan', () => jalankan(() => keluarkanDariGrup(sesi.token, g.id, a.id))),
      },
      { text: 'Batal', style: 'cancel' },
    ])
  }

  const P = permukaan()
  const warnaHero = (StyleSheet.flatten(s.header)?.backgroundColor as string | undefined) ?? P.header
  const MERAH = '#E53935'
  const kartu = { backgroundColor: P.kartu, borderRadius: 20, borderWidth: 1, borderColor: P.garis } as const
  const judulBagian = (teks: string, kanan?: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 24, marginBottom: 8, marginHorizontal: 20 }}>
      <Text style={{ flex: 1, fontSize: 12, fontWeight: '800', letterSpacing: 0.9, color: P.teksPudar }}>{teks}</Text>
      {kanan ? <Text style={{ fontSize: 12, fontWeight: '600', color: P.teksPudar }}>{kanan}</Text> : null}
    </View>
  )
  const aksiCepat = (label: string, ikon: ReactElement, onPress: () => void, keterangan?: string) => (
    <Pressable
      key={label}
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [kartu, { flex: 1, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 6, gap: 8, backgroundColor: pressed ? P.kartuTekan : P.kartu }]}
    >
      <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: P.aksenMuda }}>{ikon}</View>
      <View style={{ alignItems: 'center' }}>
        <Text style={{ fontSize: 13, fontWeight: '700', color: P.teks }} numberOfLines={1}>{label}</Text>
        {keterangan ? <Text style={{ fontSize: 11.5, color: P.teksPudar, marginTop: 1 }} numberOfLines={1}>{keterangan}</Text> : null}
      </View>
    </Pressable>
  )
  const barisBahaya = (label: string, keterangan: string, ikon: ReactElement, onPress: () => void, garisAtas: boolean) => (
    <Pressable
      key={label}
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 16, backgroundColor: pressed ? P.kartuTekan : 'transparent', borderTopWidth: garisAtas ? 1 : 0, borderTopColor: P.garis })}
    >
      <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: P.gelap ? 'rgba(229,57,53,0.16)' : '#FDECEC' }}>{ikon}</View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: MERAH }}>{label}</Text>
        <Text style={{ fontSize: 12.5, color: P.teksPudar, marginTop: 1 }}>{keterangan}</Text>
      </View>
    </Pressable>
  )

  const hero = (
    <View style={{ marginHorizontal: 12, marginTop: 12, borderRadius: 28, backgroundColor: warnaHero, paddingTop: 26, paddingBottom: 22, paddingHorizontal: 20, alignItems: 'center', overflow: 'hidden' }}>
      <View pointerEvents="none" style={{ position: 'absolute', right: -60, top: -70, width: 210, height: 210, borderRadius: 105, backgroundColor: 'rgba(255,255,255,0.07)' }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: -50, bottom: -80, width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(255,255,255,0.05)' }} />
      <Pressable onPress={bukaProfilGrup} accessibilityRole="button" accessibilityLabel="Foto grup">
        <View style={{ padding: 4, borderRadius: 64, backgroundColor: 'rgba(255,255,255,0.92)' }}>
          <Avatar jenis="grup" id={g.id} v={g.fotoV} nama={g.nama} ukuran={108} />
        </View>
        {pengelola ? (
          <View style={{ position: 'absolute', right: 2, bottom: 2, width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: P.aksen, borderWidth: 3, borderColor: warnaHero }}>
            <IkonKamera ukuran={16} warna="#fff" />
          </View>
        ) : null}
      </Pressable>
      {ubahNama === null ? (
        <Pressable
          disabled={!pengelola}
          onPress={() => setUbahNama(g.nama)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, maxWidth: '100%' }}
        >
          <Text style={{ color: '#fff', fontSize: 23, fontWeight: '800', letterSpacing: -0.3, textAlign: 'center', flexShrink: 1 }} numberOfLines={2}>{g.nama}</Text>
          {pengelola ? <IkonPensil ukuran={17} warna="rgba(255,255,255,0.75)" /> : null}
        </Pressable>
      ) : (
        <View style={{ alignSelf: 'stretch', marginTop: 16, gap: 10 }}>
          <TextInput
            value={ubahNama}
            onChangeText={setUbahNama}
            maxLength={80}
            autoFocus
            selectionColor="#fff"
            placeholder="Nama grup"
            placeholderTextColor="rgba(255,255,255,0.5)"
            style={{ backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', color: '#fff', fontSize: 17, fontWeight: '700', paddingHorizontal: 14, paddingVertical: 11, textAlign: 'center' }}
          />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable onPress={() => setUbahNama(null)} style={({ pressed }) => ({ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 14, backgroundColor: pressed ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.12)' })}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>Batal</Text>
            </Pressable>
            <Pressable
              disabled={!ubahNama.trim()}
              onPress={() => jalankan(() => ubahNamaGrup(sesi.token, g.id, ubahNama), () => { setUbahNama(null); muat() })}
              style={({ pressed }) => ({ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 14, backgroundColor: '#fff', opacity: !ubahNama.trim() ? 0.5 : pressed ? 0.85 : 1 })}
            >
              <Text style={{ color: warnaHero, fontWeight: '800', fontSize: 14 }}>Simpan</Text>
            </Pressable>
          </View>
        </View>
      )}
      <Text style={{ color: P.subjudul, fontSize: 14, marginTop: 6 }}>Grup · {g.anggota.length} anggota</Text>
      {g.peranSaya === 'ADMIN_GRUP' || adminAplikasi ? (
        <View style={{ marginTop: 12, backgroundColor: g.peranSaya === 'ADMIN_GRUP' ? '#F5C518' : 'rgba(255,255,255,0.18)', borderRadius: 12, paddingHorizontal: 11, paddingVertical: 4 }}>
          <Text style={{ color: g.peranSaya === 'ADMIN_GRUP' ? '#3A2E00' : '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.6 }}>
            {g.peranSaya === 'ADMIN_GRUP' ? 'ANDA ADMIN GRUP' : 'PENGELOLA APLIKASI'}
          </Text>
        </View>
      ) : null}
    </View>
  )

  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <Text style={[s.judul, { flex: 1 }]}>Info grup</Text>
      </View>
      <FlatList
        data={daftarAnggota}
        refreshControl={tarik}
        keyExtractor={b => b.kunci}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 40 }}
        ListHeaderComponent={(
          <View>
            {hero}
            <View style={{ flexDirection: 'row', gap: 10, marginHorizontal: 12, marginTop: 12 }}>
              {aksiCepat('Media', <IkonGaleri warna={P.aksenTua} />, bukaGaleri, jumlahMedia ? `${jumlahMedia} berkas` : 'Belum ada')}
              {aksiCepat('Foto grup', <IkonKamera warna={P.aksenTua} />, bukaProfilGrup, pengelola ? 'Lihat & ganti' : 'Lihat')}
              {pengelola ? aksiCepat('Tambah', <IkonTambahOrang warna={P.aksenTua} />, () => { kosongkan(); setMenambah(true) }, 'Anggota baru') : null}
            </View>
            {g.anggota.length > 8 ? (
              <View style={[kartu, { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 12, marginTop: 18, paddingHorizontal: 14 }]}>
                <IkonCari ukuran={18} warna={P.teksPudar} />
                <TextInput
                  value={cari}
                  onChangeText={setCari}
                  placeholder="Cari nama atau @username"
                  placeholderTextColor={P.teksPudar}
                  autoCapitalize="none"
                  style={{ flex: 1, paddingVertical: 11, fontSize: 15, color: P.teks }}
                />
              </View>
            ) : null}
          </View>
        )}
        ListEmptyComponent={<Text style={[s.kosong, { marginHorizontal: 12 }]}>Tidak ada anggota yang cocok.</Text>}
        renderItem={({ item: b }) => {
          if (b.jenis === 'judul') return judulBagian(b.teks, `${b.n} orang`)
          const { a: item, pertama, terakhir } = b
          const saya = item.id === sesi.id
          const bisaKelola = pengelola && !saya
          return (
            <Pressable
              onPress={() => kelolaAnggota(item)}
              disabled={!bisaKelola}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 12, paddingHorizontal: 14, paddingVertical: 11,
                backgroundColor: pressed ? P.kartuTekan : P.kartu,
                borderLeftWidth: 1, borderRightWidth: 1, borderColor: P.garis,
                borderTopWidth: pertama ? 1 : 0, borderBottomWidth: terakhir ? 1 : 0,
                borderTopLeftRadius: pertama ? 20 : 0, borderTopRightRadius: pertama ? 20 : 0,
                borderBottomLeftRadius: terakhir ? 20 : 0, borderBottomRightRadius: terakhir ? 20 : 0,
              })}
            >
              <Avatar jenis="anggota" id={item.id} v={item.fotoV} nama={item.nama} ukuran={46} />
              <View style={{ flex: 1, minHeight: 46, justifyContent: 'center' }}>
                <Text style={{ fontSize: 15.5, fontWeight: '700', color: P.teks }} numberOfLines={1}>{saya ? 'Anda' : item.nama}</Text>
                <Text style={{ fontSize: 13, color: P.teksPudar, marginTop: 1 }} numberOfLines={1}>
                  {item.username ? `@${item.username}` : saya ? item.nama : ' '}
                </Text>
              </View>
              {bisaKelola ? <Chevron /> : null}
            </Pressable>
          )
        }}
        ListFooterComponent={(
          <View>
            {g.peranSaya || pengelola ? (
              <>
                {judulBagian('LAINNYA')}
                <View style={[kartu, { marginHorizontal: 12, overflow: 'hidden' }]}>
                  {g.peranSaya ? barisBahaya('Keluar dari grup', 'Anda tidak menerima pesan baru lagi', <IkonKeluar ukuran={19} warna={MERAH} />,
                    () => konfirmasi('Keluar dari grup?', 'Anda tidak akan menerima pesan baru dari grup ini.', 'Keluar', () => jalankan(() => keluarkanDariGrup(sesi.token, g.id, sesi.id), bubar)), false) : null}
                  {pengelola ? barisBahaya('Hapus grup', 'Dihapus untuk semua anggota', <IkonSampah ukuran={19} warna={MERAH} />,
                    () => konfirmasi('Hapus grup?', 'Grup dihapus untuk semua anggota dan tidak bisa dikembalikan.', 'Hapus grup', () => jalankan(() => hapusGrup(sesi.token, g.id), bubar)), !!g.peranSaya) : null}
                </View>
              </>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 22, marginHorizontal: 24 }}>
              <IkonGembok ukuran={13} warna={P.teksPudar} />
              <Text style={{ fontSize: 12, color: P.teksPudar, textAlign: 'center' }}>Pesan di grup ini terenkripsi ujung ke ujung</Text>
            </View>
          </View>
        )}
      />
    </View>
  )
}
