import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { Avatar, pilihFoto } from '../avatar'
import { EMAS_TUA, warna } from '../gaya'
import { IkonGrup, IkonKamera } from '../ikon'
import { useTarikSegarkan } from '../segarkan'
import { ubahUsername, type ProfilAnggota, type Sesi } from '../server'
import { Chevron } from '../ui'
import { formatNomor, tanggal } from './Profil'

type Baris = { label: string; urai?: string; ikon: ReactNode; warnaIkon: string; lencana?: number; tekan: () => void; bahaya?: boolean }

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

  const judulBagian = (t: string) => (
    <Text style={{ fontSize: 12, fontWeight: '800', letterSpacing: 0.8, color: P.teksPudar, marginTop: 24, marginBottom: 8, marginHorizontal: 20 }}>{t}</Text>
  )
  const daftarBaris = (isi: Baris[]) => (
    <View style={{ marginHorizontal: 12, borderRadius: 18, overflow: 'hidden', backgroundColor: P.kartu, borderWidth: 1, borderColor: P.garis }}>
      {isi.map((b, i) => (
        <Pressable key={b.label} onPress={b.tekan} accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, paddingHorizontal: 14, backgroundColor: pressed ? P.kartuTekan : P.kartu, borderTopWidth: i ? 1 : 0, borderTopColor: P.garis })}>
          <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: b.warnaIkon, alignItems: 'center', justifyContent: 'center' }}>
            {typeof b.ikon === 'string' ? <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800' }}>{b.ikon}</Text> : b.ikon}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15.5, fontWeight: '600', color: b.bahaya ? '#E53935' : P.teks }}>{b.label}</Text>
            {b.urai ? <Text style={{ fontSize: 12.5, color: P.teksPudar, marginTop: 2 }}>{b.urai}</Text> : null}
          </View>
          {b.lencana ? <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: P.aksen, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{b.lencana}</Text></View> : null}
          {b.bahaya ? null : <Chevron />}
        </Pressable>
      ))}
    </View>
  )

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
      {/* Kartu identitas: foto (ketuk untuk ganti), nama, peran, nomor, dan ringkasan */}
      <View style={{ margin: 12, marginBottom: 0, borderRadius: 26, backgroundColor: P.header, padding: 20, overflow: 'hidden' }}>
        <View pointerEvents="none" style={{ position: 'absolute', right: -50, top: -60, width: 190, height: 190, borderRadius: 95, backgroundColor: 'rgba(255,255,255,0.07)' }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: -40, bottom: -70, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.05)' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Pressable onPress={ubahFoto} disabled={sibukFoto} accessibilityLabel="Ganti foto profil" hitSlop={6}>
            <View style={{ padding: 3, borderRadius: 50, backgroundColor: 'rgba(255,255,255,0.9)' }}>
              <Avatar jenis="anggota" id={sesi.id} v={fotoSaya} nama={sesi.nama} ukuran={84} />
              {sibukFoto ? (
                <View style={{ position: 'absolute', left: 3, top: 3, width: 84, height: 84, borderRadius: 42, backgroundColor: '#00000066', alignItems: 'center', justifyContent: 'center' }}>
                  <ActivityIndicator color="#fff" />
                </View>
              ) : null}
            </View>
            <View style={{ position: 'absolute', right: -2, bottom: -2, width: 32, height: 32, borderRadius: 16, backgroundColor: P.aksen, borderWidth: 3, borderColor: P.header, alignItems: 'center', justifyContent: 'center' }}>
              <IkonKamera ukuran={15} />
            </View>
          </Pressable>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: -0.2 }} numberOfLines={2}>{sesi.nama}</Text>
            {data?.username ? (
              <Pressable onPress={() => setAturUsername(true)} hitSlop={6} accessibilityLabel={`Username @${data.username}, ketuk untuk mengubah`}>
                <Text style={{ color: '#fff', fontSize: 14.5, fontWeight: '700', opacity: 0.92 }}>@{data.username}</Text>
              </Pressable>
            ) : null}
            {data?.nomorHp ? <Text style={{ color: P.subjudul, fontSize: 14 }}>{formatNomor(data.nomorHp)}</Text> : null}
            {admin ? (
              <View style={{ alignSelf: 'flex-start', backgroundColor: '#F5C518', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3, marginTop: 2 }}>
                <Text style={{ color: '#3A2E00', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 }}>{peran === 'ADMIN_UTAMA' ? 'ADMIN UTAMA' : 'ADMIN'}</Text>
              </View>
            ) : null}
          </View>
        </View>
        {/* ringkasan */}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 18 }}>
          {[
            { n: data ? String(grup.length) : '–', t: 'Grup' },
            { n: String(jumlahStatus), t: 'Status aktif' },
            { n: String(jumlahFavorit), t: 'Berbintang', tekan: bukaFavorit },
          ].map(x => (
            <Pressable key={x.t} onPress={x.tekan} disabled={!x.tekan}
              style={({ pressed }) => ({ flex: 1, borderRadius: 14, paddingVertical: 10, alignItems: 'center', backgroundColor: pressed ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.12)' })}>
              <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{x.n}</Text>
              <Text style={{ color: P.subjudul, fontSize: 11.5, marginTop: 1 }}>{x.t}</Text>
            </Pressable>
          ))}
        </View>
        {data ? <Text style={{ color: P.subjudul, fontSize: 12, marginTop: 12, textAlign: 'center' }}>Bergabung di ApaKabaR sejak {tanggal(data.dibuatPada)}</Text> : null}
      </View>
      {galat ? <Text style={{ color: '#E53935', textAlign: 'center', marginTop: 10, marginHorizontal: 20 }}>{galat}</Text> : null}

      {/* Status */}
      {judulBagian('STATUS SAYA')}
      <View style={{ marginHorizontal: 12, marginTop: -22 }}>{statusSaya}</View>

      {/* Balanjo */}
      <Pressable
        onPress={() => Alert.alert('Balanjo segera hadir', 'Rincian balanjo bulanan dan tunjangan hari raya Anda akan dapat dilihat di sini.')}
        style={({ pressed }) => ({ marginHorizontal: 12, marginTop: 14, borderRadius: 20, padding: 16, backgroundColor: EMAS_TUA, opacity: pressed ? 0.9 : 1, overflow: 'hidden' })}
        accessibilityRole="button" accessibilityLabel="Balanjo, segera hadir"
      >
        <View pointerEvents="none" style={{ position: 'absolute', right: -30, top: -30, width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.1)' }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800', letterSpacing: 0.3 }}>Balanjo</Text>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3 }}>
            <Text style={{ color: '#5A4300', fontSize: 11, fontWeight: '800', letterSpacing: 0.4 }}>SEGERA HADIR</Text>
          </View>
        </View>
        <Text style={{ color: '#FFF1C7', fontSize: 13.5, marginTop: 6, lineHeight: 19 }}>Rincian balanjo bulanan dan tunjangan hari raya (THR) Anda.</Text>
      </Pressable>

      {/* Menu akun */}
      {judulBagian('AKUN')}
      {daftarBaris([
        { label: 'Username', urai: data?.username ? `@${data.username} · untuk disebut di grup` : 'Nama untuk disebut di grup (@nama)', ikon: '@', warnaIkon: '#0E7C86', tekan: () => setAturUsername(true) },
        { label: 'Pesan berbintang', urai: jumlahFavorit ? `${jumlahFavorit} pesan` : 'Pesan yang Anda tandai', ikon: '★', warnaIkon: '#E0A100', tekan: bukaFavorit },
        { label: 'Pengaturan', urai: 'Tema, kunci biometrik, bacaan, tentang', ikon: '⚙', warnaIkon: '#5B6B7A', tekan: bukaPengaturan },
      ])}

      {admin ? (
        <>
          {judulBagian('ADMIN')}
          {daftarBaris([
            { label: 'Kelola anggota', urai: menunggu ? `${menunggu} permohonan menunggu` : 'Anggota, kode masuk, peran', ikon: <IkonGrup ukuran={19} />, warnaIkon: P.aksen, lencana: menunggu || undefined, tekan: bukaAdmin },
            { label: 'Grup baru', urai: 'Buat grup dan pilih anggotanya', ikon: '+', warnaIkon: '#2E8B57', tekan: bukaGrupBaru },
            ...(peran === 'ADMIN_UTAMA' ? [{ label: 'Lacak kebocoran dokumen', urai: 'Siapa mengunduh berkas apa', ikon: '⌕', warnaIkon: '#8E44AD', tekan: bukaLacak }] : []),
          ])}
        </>
      ) : null}

      {/* Grup */}
      {judulBagian(`GRUP SAYA${data ? ` · ${grup.length}` : ''}`)}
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
      {daftarBaris([{ label: 'Keluar', urai: 'Kunci dan riwayat pesan di HP ini dihapus', ikon: '⏻', warnaIkon: '#E53935', tekan: keluar, bahaya: true }])}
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
