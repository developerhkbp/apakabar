import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { Avatar, pilihFoto } from '../avatar'
import { MERAH, warna } from '../gaya'
import { IkonAt, IkonBintang, IkonCari, IkonGrup, IkonKamera, IkonKeluar, IkonPengaturan, IkonTambahOrang } from '../ikon'
import { useTarikSegarkan } from '../segarkan'
import { ubahUsername, type ProfilAnggota, type Sesi } from '../server'
import { Chevron } from '../ui'
import { formatNomor, tanggal } from './Profil'

type Baris = { label: string; urai?: string; ikon: ReactNode; lencana?: number; tekan: () => void; bahaya?: boolean }

/**
 * Tab "Profil": satu halaman untuk melihat dan mengubah profil sendiri — foto, data diri, status, grup,
 * menu akun, keluar, dan hapus akun. (Dulu terpisah menjadi menu + halaman "Lihat & ubah profil".)
 */
export function TabProfil({ sesi, fotoSaya, peran, menunggu, jumlahFavorit, jumlahStatus, simpanFoto, muat, segarkan, statusSaya, hapusAkun, bukaFavorit, bukaPengaturan, bukaAdmin, bukaGrupBaru, bukaLacak, keluar }: {
  sesi: Sesi
  fotoSaya: number
  peran: string
  menunggu: number
  jumlahFavorit: number
  jumlahStatus: number
  simpanFoto: (data: string | null) => Promise<void>
  muat: () => Promise<ProfilAnggota>
  segarkan: () => unknown
  /** Kartu status saya (tulis, daftar, riwayat). */
  statusSaya: ReactNode
  /** Tombol hapus akun (dengan konfirmasi sendiri). */
  hapusAkun: ReactNode
  bukaFavorit: () => void
  bukaPengaturan: () => void
  bukaAdmin: () => void
  bukaGrupBaru: () => void
  bukaLacak: () => void
  keluar: () => void
}) {
  const P = warna()
  const admin = peran !== 'USER'
  const [data, setData] = useState<ProfilAnggota | null>(null)
  const [galat, setGalat] = useState('')
  const [sibukFoto, setSibukFoto] = useState(false)
  const [semuaGrup, setSemuaGrup] = useState(false)
  const [aturUsername, setAturUsername] = useState(false)

  const muatData = useCallback(() => muat().then(d => { setData(d); setGalat('') }).catch(e => setGalat((e as Error).message)), [muat])
  useEffect(() => { muatData() }, [sesi.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const tarik = useTarikSegarkan(() => Promise.all([muatData(), segarkan()]))

  const jalankanFoto = async (ambil: () => Promise<string | null | undefined>) => {
    setSibukFoto(true)
    try {
      const d = await ambil()
      if (d === undefined) return
      await simpanFoto(d)
    } catch (e) {
      Alert.alert('Foto gagal disimpan', (e as Error).message || 'Periksa koneksi lalu coba lagi.')
    } finally { setSibukFoto(false) }
  }
  const ubahFoto = () => {
    const pilih = () => jalankanFoto(async () => (await pilihFoto()) ?? undefined)
    if (!fotoSaya) { pilih(); return }
    Alert.alert('Foto profil', undefined, [
      { text: 'Pilih foto baru', onPress: pilih },
      { text: 'Hapus foto', style: 'destructive', onPress: () => jalankanFoto(async () => null) },
      { text: 'Batal', style: 'cancel' },
    ])
  }

  // Judul bagian: huruf kalimat, abu, di luar kartu (sama dengan halaman Pengaturan)
  const judulBagian = (t: string) => (
    <Text style={{ fontSize: 13, fontWeight: '600', color: P.teksPudar, marginTop: 26, marginBottom: 8, marginHorizontal: 20 }}>{t}</Text>
  )
  // Baris menu: ikon garis satu warna (aksen tema), tanpa petak berwarna
  const daftarBaris = (isi: Baris[]) => (
    <View style={{ marginHorizontal: 12, borderRadius: 18, overflow: 'hidden', backgroundColor: P.kartu, borderWidth: 1, borderColor: P.garis }}>
      {isi.map((b, i) => (
        <Pressable key={b.label} onPress={b.tekan} accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, paddingHorizontal: 16, backgroundColor: pressed ? P.kartuTekan : P.kartu, borderTopWidth: i ? 1 : 0, borderTopColor: P.garis })}>
          <View style={{ width: 24, alignItems: 'center' }}>{b.ikon}</View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15.5, fontWeight: '600', color: b.bahaya ? MERAH : P.teks }}>{b.label}</Text>
            {b.urai ? <Text style={{ fontSize: 12.5, color: P.teksPudar, marginTop: 2 }}>{b.urai}</Text> : null}
          </View>
          {b.lencana ? <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: P.aksen, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{b.lencana}</Text></View> : null}
          {b.bahaya ? null : <Chevron />}
        </Pressable>
      ))}
    </View>
  )
  const ikon = (Ikon: typeof IkonGrup, w = P.aksenTua) => <Ikon ukuran={21} warna={w} />
  const garisTegak = <View style={{ width: 1, alignSelf: 'stretch', marginVertical: 4, backgroundColor: P.garis }} />

  const grup = data?.grupBersama ?? []
  const lembarUsername = (
    <LembarUsername
      tampil={aturUsername && !!data}
      awal={data?.username ?? ''}
      tutup={() => setAturUsername(false)}
      simpan={async u => {
        const r = await ubahUsername(sesi.token, u)
        setData(d => (d ? { ...d, username: r.username } : d))
        setAturUsername(false)
      }}
    />
  )
  const grupTampil = semuaGrup ? grup : grup.slice(0, 4)

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 48 }} refreshControl={tarik} keyboardShouldPersistTaps="handled">
      {lembarUsername}
      {/* Identitas: foto (ketuk untuk ganti), nama, username, nomor, peran, lalu ringkasan */}
      <View style={{ margin: 12, marginBottom: 0, borderRadius: 22, backgroundColor: P.kartu, borderWidth: 1, borderColor: P.garis, padding: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Pressable onPress={ubahFoto} disabled={sibukFoto} accessibilityLabel="Ganti foto profil" hitSlop={6}>
            <Avatar jenis="anggota" id={sesi.id} v={fotoSaya} nama={sesi.nama} ukuran={76} />
            {sibukFoto ? (
              <View style={{ position: 'absolute', left: 0, top: 0, width: 76, height: 76, borderRadius: 38, backgroundColor: '#00000066', alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator color="#fff" />
              </View>
            ) : null}
            <View style={{ position: 'absolute', right: -4, bottom: -4, width: 30, height: 30, borderRadius: 15, backgroundColor: P.kartu, borderWidth: 1, borderColor: P.garis, alignItems: 'center', justifyContent: 'center' }}>
              <IkonKamera ukuran={15} warna={P.aksenTua} />
            </View>
          </Pressable>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: P.teks, fontSize: 19, fontWeight: '700', letterSpacing: -0.2 }} numberOfLines={2}>{sesi.nama}</Text>
            {data?.username ? (
              <Pressable onPress={() => setAturUsername(true)} hitSlop={6} accessibilityLabel={`Username @${data.username}, ketuk untuk mengubah`}>
                <Text style={{ color: P.aksenTua, fontSize: 14.5, fontWeight: '600' }}>@{data.username}</Text>
              </Pressable>
            ) : null}
            {data?.nomorHp ? <Text style={{ color: P.teksPudar, fontSize: 14, fontVariant: ['tabular-nums'] }}>{formatNomor(data.nomorHp)}</Text> : null}
            {admin ? (
              <View style={{ alignSelf: 'flex-start', backgroundColor: P.aksenMuda, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, marginTop: 3 }}>
                <Text style={{ color: P.aksenTua, fontSize: 12, fontWeight: '600' }}>{peran === 'ADMIN_UTAMA' ? 'Admin utama' : 'Admin'}</Text>
              </View>
            ) : null}
          </View>
        </View>
        {/* ringkasan: angka dipisah garis tipis */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: P.garis }}>
          {[
            { n: data ? String(grup.length) : '–', t: 'Grup' },
            { n: String(jumlahStatus), t: 'Status aktif' },
            { n: String(jumlahFavorit), t: 'Berbintang', tekan: bukaFavorit },
          ].map((x, i) => (
            <View key={x.t} style={{ flex: 1, flexDirection: 'row' }}>
              {i ? garisTegak : null}
              <Pressable onPress={x.tekan} disabled={!x.tekan} accessibilityRole={x.tekan ? 'button' : undefined}
                style={({ pressed }) => ({ flex: 1, alignItems: 'center', paddingVertical: 2, opacity: pressed ? 0.6 : 1 })}>
                <Text style={{ color: P.teks, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{x.n}</Text>
                <Text style={{ color: P.teksPudar, fontSize: 12, marginTop: 1 }}>{x.t}</Text>
              </Pressable>
            </View>
          ))}
        </View>
        {data ? <Text style={{ color: P.teksPudar, fontSize: 12.5, marginTop: 14, textAlign: 'center' }}>Bergabung di ApaKabaR sejak {tanggal(data.dibuatPada)}</Text> : null}
      </View>
      {galat ? <Text style={{ color: MERAH, textAlign: 'center', marginTop: 10, marginHorizontal: 20 }}>{galat}</Text> : null}

      {/* Status (kartu sudah berjudul "Status saya") */}
      <View style={{ marginHorizontal: 12, marginTop: -10 }}>{statusSaya}</View>

      {/* Balanjo: belum tersedia */}
      <Pressable
        onPress={() => Alert.alert('Balanjo segera hadir', 'Rincian balanjo bulanan dan tunjangan hari raya Anda akan dapat dilihat di sini.')}
        style={({ pressed }) => ({ marginHorizontal: 12, marginTop: 12, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16, backgroundColor: pressed ? P.kartuTekan : P.kartu, borderWidth: 1, borderColor: P.garis })}
        accessibilityRole="button" accessibilityLabel="Balanjo, segera hadir"
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ flex: 1, color: P.teks, fontSize: 16, fontWeight: '700' }}>Balanjo</Text>
          <Text style={{ color: P.teksPudar, fontSize: 12.5, fontWeight: '600' }}>Segera hadir</Text>
        </View>
        <Text style={{ color: P.teksPudar, fontSize: 13.5, marginTop: 4, lineHeight: 19 }}>Rincian balanjo bulanan dan tunjangan hari raya (THR) Anda.</Text>
      </Pressable>

      {/* Menu akun */}
      {judulBagian('Akun')}
      {daftarBaris([
        { label: 'Username', urai: data?.username ? `@${data.username} · untuk disebut di grup` : 'Nama untuk disebut di grup (@nama)', ikon: ikon(IkonAt), tekan: () => setAturUsername(true) },
        { label: 'Pesan berbintang', urai: jumlahFavorit ? `${jumlahFavorit} pesan` : 'Pesan yang Anda tandai', ikon: ikon(IkonBintang), tekan: bukaFavorit },
        { label: 'Pengaturan', urai: 'Tema, kunci biometrik, bacaan, tentang', ikon: ikon(IkonPengaturan), tekan: bukaPengaturan },
      ])}

      {admin ? (
        <>
          {judulBagian('Admin')}
          {daftarBaris([
            { label: 'Kelola anggota', urai: menunggu ? `${menunggu} permohonan menunggu` : 'Anggota, kode masuk, peran', ikon: ikon(IkonGrup), lencana: menunggu || undefined, tekan: bukaAdmin },
            { label: 'Grup baru', urai: 'Buat grup dan pilih anggotanya', ikon: ikon(IkonTambahOrang), tekan: bukaGrupBaru },
            ...(peran === 'ADMIN_UTAMA' ? [{ label: 'Lacak kebocoran dokumen', urai: 'Siapa mengunduh berkas apa', ikon: ikon(IkonCari), tekan: bukaLacak }] : []),
          ])}
        </>
      ) : null}

      {/* Grup */}
      {judulBagian(`Grup saya${data ? ` · ${grup.length}` : ''}`)}
      <View style={{ marginHorizontal: 12, borderRadius: 18, overflow: 'hidden', backgroundColor: P.kartu, borderWidth: 1, borderColor: P.garis }}>
        {!data ? (
          <ActivityIndicator style={{ paddingVertical: 18 }} color={P.aksen} />
        ) : !grup.length ? (
          <Text style={{ fontSize: 14.5, color: P.teksPudar, paddingVertical: 14, paddingHorizontal: 16 }}>Belum mengikuti grup.</Text>
        ) : (
          <>
            {grupTampil.map((g, i) => (
              <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: P.garis }}>
                <Avatar jenis="grup" id={g.id} v={g.fotoV} nama={g.nama} ukuran={40} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, color: P.teks, fontWeight: '600' }} numberOfLines={1}>{g.nama}</Text>
                  <Text style={{ fontSize: 12.5, color: P.teksPudar, marginTop: 1 }}>{g.jumlah} anggota{g.peranDiGrup === 'ADMIN_GRUP' ? ' · Anda admin' : ''}</Text>
                </View>
              </View>
            ))}
            {grup.length > 4 ? (
              <Pressable onPress={() => setSemuaGrup(v => !v)} style={({ pressed }) => ({ paddingVertical: 12, alignItems: 'center', borderTopWidth: 1, borderTopColor: P.garis, backgroundColor: pressed ? P.kartuTekan : P.kartu })}>
                <Text style={{ color: P.aksenTua, fontWeight: '700' }}>{semuaGrup ? 'Tampilkan lebih sedikit' : `Lihat semua ${grup.length} grup`}</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </View>

      {/* Keluar & hapus akun */}
      <View style={{ height: 24 }} />
      {daftarBaris([{ label: 'Keluar', urai: 'Kunci dan riwayat pesan di HP ini dihapus', ikon: ikon(IkonKeluar, MERAH), tekan: keluar, bahaya: true }])}
      <View style={{ marginHorizontal: 12, marginTop: -8 }}>{hapusAkun}</View>
    </ScrollView>
  )
}

const POLA_USERNAME = /^[a-z0-9](?:[a-z0-9._]{1,28})[a-z0-9]$/

/** Lembar bawah untuk mengganti username (dipakai untuk sebutan @username di percakapan grup). */
function LembarUsername({ tampil, awal, tutup, simpan }: { tampil: boolean; awal: string; tutup: () => void; simpan: (u: string) => Promise<void> }) {
  const P = warna()
  const [nilai, setNilai] = useState(awal)
  const [sibuk, setSibuk] = useState(false)
  const [galat, setGalat] = useState('')
  useEffect(() => { if (tampil) { setNilai(awal); setGalat('') } }, [tampil, awal])
  const u = nilai.trim().replace(/^@/, '').toLowerCase()
  const sah = POLA_USERNAME.test(u) && !u.includes('..')
  const kirim = async () => {
    if (!sah || sibuk) return
    if (u === awal) { tutup(); return }
    setSibuk(true); setGalat('')
    try { await simpan(u) } catch (e) { setGalat((e as Error).message || 'Gagal menyimpan. Coba lagi.') } finally { setSibuk(false) }
  }
  return (
    <Modal visible={tampil} transparent animationType="slide" onRequestClose={tutup}>
      {/* 'padding' juga di Android: aplikasi edge-to-edge (Expo 58), jendela Modal tidak lagi mengecil sendiri saat keyboard muncul */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={tutup} />
        <View style={{ backgroundColor: P.kartu, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 32, gap: 12 }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: P.garis }} />
          <Text style={{ fontSize: 18, fontWeight: '800', color: P.teks }}>Username</Text>
          <Text style={{ fontSize: 13.5, color: P.teksPudar, lineHeight: 19 }}>Di percakapan grup, orang dapat menyebut Anda dengan mengetik @username.</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: galat ? '#E53935' : sah ? P.aksen : P.garis, borderRadius: 14, paddingHorizontal: 14, backgroundColor: P.kolom }}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: P.teksPudar }}>@</Text>
            <TextInput
              value={nilai}
              onChangeText={t => { setNilai(t.replace(/\s/g, '.').toLowerCase()); setGalat('') }}
              autoFocus autoCapitalize="none" autoCorrect={false} maxLength={30}
              onSubmitEditing={kirim} returnKeyType="done"
              style={{ flex: 1, fontSize: 17, color: P.teks, paddingVertical: 12, paddingLeft: 2 }}
            />
          </View>
          <Text style={{ fontSize: 12.5, color: galat ? '#E53935' : P.teksPudar, lineHeight: 18 }}>
            {galat || '3–30 karakter: huruf kecil, angka, titik, atau garis bawah. Diawali dan diakhiri huruf/angka.'}
          </Text>
          <Pressable onPress={kirim} disabled={!sah || sibuk}
            style={({ pressed }) => ({ backgroundColor: P.aksen, opacity: !sah || sibuk ? 0.45 : pressed ? 0.85 : 1, borderRadius: 16, paddingVertical: 14, alignItems: 'center' })}>
            {sibuk ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15.5 }}>Simpan</Text>}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
