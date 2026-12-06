import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native'
import { Avatar, pilihFoto } from '../avatar'
import { HIJAU, HIJAU_TUA, LATAR } from '../gaya'
import { Bagian, Chevron, IkonKamera, Pemisah, TombolKembali } from '../ui'
import type { PeranAnggota, ProfilAnggota } from '../server'
import { useTarikSegarkan } from '../segarkan'
import { warna as permukaan } from '../gaya'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

/** 6281234567890 → +62 812-3456-7890 */
export function formatNomor(n: string) {
  const sisa = n.startsWith('62') ? n.slice(2) : n
  const potong = sisa.match(/^(\d{3})(\d{4})(\d+)$/)
  return `+${n.startsWith('62') ? '62 ' : ''}${potong ? `${potong[1]}-${potong[2]}-${potong[3]}` : sisa}`
}

export function tanggal(iso: string) {
  const d = new Date(iso)
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`
}

const LABEL_PERAN: Record<PeranAnggota, string | null> = { USER: null, ADMIN: 'ADMIN', ADMIN_UTAMA: 'ADMIN UTAMA' }

/** Satu baris informasi: label kecil di atas nilai; bila bisa diketuk, ada aksi teks + panah di kanan. */
function Baris({ judul, nilai, aksi, tekan }: { judul: string; nilai: string; aksi?: string; tekan?: () => void }) {
  return (
    <Pressable
      disabled={!tekan}
      onPress={tekan}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 16, backgroundColor: pressed ? permukaan().kartuTekan : permukaan().kartu })}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 13, color: '#6B7A86' }}>{judul}</Text>
        <Text style={{ fontSize: 16.5, color: permukaan().teks, marginTop: 2 }}>{nilai}</Text>
      </View>
      {aksi ? <Text style={{ fontSize: 14, fontWeight: '600', color: '#1976D2' }}>{aksi}</Text> : null}
      {tekan ? <Chevron /> : null}
    </Pressable>
  )
}

/**
 * Profil seseorang atau sebuah grup. Foto bisa diganti bila `bolehUbah`
 * (profil sendiri; atau grup oleh admin grup / admin aplikasi). Foto diperkecil di perangkat sebelum diunggah.
 * Untuk anggota, `muat` mengambil data lengkap (nomor HP, tanggal bergabung, grup bersama) dari server.
 */
export function Profil({ jenis, id, nama, subjudul, lencana, v, bolehUbah, simpanFoto, kembali, muat, kirimPesan, saya, online, tambahan, menu, segarkan, bawah }: {
  /** Bagian paling bawah (mis. tombol hapus akun di profil sendiri). */
  bawah?: React.ReactNode
  /** Ikut dimuat ulang saat layar ditarik ke bawah (mis. status saya, foto/daftar grup). */
  segarkan?: () => unknown
  /** Isi menu ⋮ di pojok kanan atas; menerima profil terbaru (bila sudah termuat). Kosong = menu tidak ditampilkan. */
  menu?: (data: ProfilAnggota | null) => { label: string; warna?: string; onPress: () => void }[]
  /** Bagian tambahan di bawah aksi cepat (mis. kartu status). */
  tambahan?: React.ReactNode
  jenis: 'anggota' | 'grup'
  id: string
  nama: string
  subjudul?: string
  lencana?: string
  v?: number
  bolehUbah: boolean
  simpanFoto: (data: string | null) => Promise<void>
  kembali: () => void
  muat?: () => Promise<ProfilAnggota>
  kirimPesan?: () => void
  saya?: boolean
  online?: boolean
}) {
  const [sibuk, setSibuk] = useState(false)
  const [menuBuka, setMenuBuka] = useState(false)
  const [data, setData] = useState<ProfilAnggota | null>(null)
  const [galat, setGalat] = useState('')

  useEffect(() => {
    if (!muat) return
    let batal = false
    muat().then(d => { if (!batal) setData(d) }).catch(e => { if (!batal) setGalat((e as Error).message) })
    return () => { batal = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  const muatUlang = useCallback(() => Promise.all([
    muat?.().then(d => { setData(d); setGalat('') }).catch(e => setGalat((e as Error).message)),
    segarkan?.(),
  ]), [muat, segarkan])
  const tarik = useTarikSegarkan(muatUlang)

  /** `ambil` mengembalikan undefined bila dibatalkan, null untuk menghapus, atau data foto. */
  const jalankan = async (ambil: () => Promise<string | null | undefined>) => {
    setSibuk(true)
    try {
      const d = await ambil()
      if (d === undefined) return
      await simpanFoto(d)
    } catch (e) {
      Alert.alert('Foto gagal disimpan', (e as Error).message || 'Periksa koneksi lalu coba lagi.')
    } finally {
      setSibuk(false)
    }
  }

  const ubahFoto = () => {
    const pilih = () => jalankan(async () => (await pilihFoto()) ?? undefined)
    if (!v) { pilih(); return }
    Alert.alert('Foto profil', undefined, [
      { text: 'Pilih foto baru', onPress: pilih },
      { text: 'Hapus foto', style: 'destructive', onPress: () => jalankan(async () => null) },
      { text: 'Batal', style: 'cancel' },
    ])
  }

  const itemMenu = menu ? menu(data) : []

  const labelPeran = lencana ?? (data ? LABEL_PERAN[data.peran] : null)

  return (
    <View style={{ flex: 1, backgroundColor: LATAR }}>
      <StatusBar style="light" />
      <ScrollView refreshControl={tarik} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Sampul */}
        <View style={{ backgroundColor: HIJAU_TUA, paddingTop: 48, paddingBottom: 78, paddingHorizontal: 14, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <TombolKembali onPress={kembali} />
            <Text style={{ flex: 1, color: '#fff', fontSize: 18, fontWeight: '700' }}>{jenis === 'grup' ? 'Info grup' : saya ? 'Profil saya' : 'Profil'}</Text>
            {itemMenu.length ? (
              <Pressable
                onPress={() => setMenuBuka(true)} hitSlop={10} accessibilityLabel="Menu"
                style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', gap: 3 }}
              >
                {[0, 1, 2].map(i => <View key={i} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: permukaan().kartu }} />)}
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Foto menumpuk di batas sampul */}
        <View style={{ alignItems: 'center', marginTop: -64 }}>
          <View style={{ padding: 4, backgroundColor: permukaan().kartu, borderRadius: 100, elevation: 3, shadowColor: '#0B2540', shadowOpacity: 0.14, shadowRadius: 14, shadowOffset: { width: 0, height: 4 } }}>
            <Avatar jenis={jenis} id={id} v={v} nama={nama} ukuran={124} />
            {sibuk ? (
              <View style={{ position: 'absolute', left: 4, top: 4, width: 124, height: 124, borderRadius: 62, backgroundColor: '#00000066', alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator color="#fff" />
              </View>
            ) : null}
            {bolehUbah ? (
              <Pressable
                disabled={sibuk}
                onPress={ubahFoto}
                accessibilityLabel="Ubah foto"
                hitSlop={8}
                style={{ position: 'absolute', right: 0, bottom: 4, width: 38, height: 38, borderRadius: 19, backgroundColor: HIJAU_TUA, borderWidth: 3, borderColor: permukaan().kartu, alignItems: 'center', justifyContent: 'center', elevation: 3 }}
              >
                <IkonKamera ukuran={16} />
              </Pressable>
            ) : null}
          </View>
          <Text style={{ fontSize: 24, fontWeight: '700', color: permukaan().teks, textAlign: 'center', marginTop: 14, paddingHorizontal: 24, letterSpacing: -0.2 }}>{nama}</Text>
          {jenis === 'anggota' && data?.username ? <Text style={{ color: permukaan().aksenTua, fontWeight: '600', marginTop: 2 }}>@{data.username}</Text> : null}
          {subjudul ? <Text style={{ color: '#667781', marginTop: 2 }}>{subjudul}</Text> : null}
          {online ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: HIJAU }} />
              <Text style={{ color: permukaan().aksenTua, fontWeight: '600' }}>online</Text>
            </View>
          ) : null}
          {labelPeran ? (
            <View style={{ backgroundColor: '#FFF3D6', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4, marginTop: 8 }}>
              <Text style={{ color: '#8A6400', fontSize: 12, fontWeight: '700', letterSpacing: 0.4 }}>{labelPeran}</Text>
            </View>
          ) : null}
        </View>

        <View style={{ paddingHorizontal: 16 }}>
          {/* Aksi cepat */}
          {jenis === 'anggota' && !saya && data ? (
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
              {kirimPesan ? (
                <Pressable onPress={kirimPesan} style={({ pressed }) => ({ flex: 1, backgroundColor: HIJAU_TUA, opacity: pressed ? 0.85 : 1, borderRadius: 24, paddingVertical: 14, alignItems: 'center' })}>
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15.5 }}>Kirim pesan</Text>
                </Pressable>
              ) : null}
              {data.nomorHp ? (
                <Pressable
                  onPress={() => Linking.openURL(`tel:+${data.nomorHp}`).catch(() => Alert.alert('Tidak dapat menelepon'))}
                  style={({ pressed }) => ({ flex: 1, backgroundColor: pressed ? permukaan().garisAktif : permukaan().aksenMuda, borderRadius: 24, paddingVertical: 14, alignItems: 'center' })}
                >
                  <Text style={{ color: permukaan().aksenTua, fontWeight: '700', fontSize: 15.5 }}>Telepon</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {tambahan}

          {/* Data anggota */}
          {muat ? (
            data ? (
              <>
                <Bagian judul="Informasi">
                  {data.nomorHp ? (
                    <>
                      <Baris judul="Nomor HP" nilai={formatNomor(data.nomorHp)} aksi={saya ? undefined : 'Telepon'} tekan={saya ? undefined : () => Linking.openURL(`tel:+${data.nomorHp}`).catch(() => {})} />
                      <Pemisah />
                    </>
                  ) : null}
                  <Baris judul="Bergabung di ApaKabaR" nilai={tanggal(data.dibuatPada)} />
                </Bagian>
                <Bagian judul={`${saya ? 'Grup saya' : 'Grup bersama'} · ${data.grupBersama.length}`}>
                  {data.grupBersama.length ? data.grupBersama.map((g, i) => (
                    <View key={g.id}>
                      {i ? <Pemisah kiri={72} /> : null}
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 16 }}>
                        <Avatar jenis="grup" id={g.id} v={g.fotoV} nama={g.nama} ukuran={44} />
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 16, color: permukaan().teks }} numberOfLines={1}>{g.nama}</Text>
                          <Text style={{ fontSize: 13, color: '#6B7A86', marginTop: 1 }}>{g.jumlah} anggota{g.peranDiGrup === 'ADMIN_GRUP' ? ' · admin grup' : ''}</Text>
                        </View>
                      </View>
                    </View>
                  )) : (
                    <Text style={{ fontSize: 14.5, color: '#6B7A86', paddingVertical: 14, paddingHorizontal: 16 }}>{saya ? 'Belum mengikuti grup.' : 'Tidak ada grup bersama.'}</Text>
                  )}
                </Bagian>
              </>
            ) : galat ? (
              <Text style={{ color: '#E53935', textAlign: 'center', marginTop: 24 }}>{galat}</Text>
            ) : (
              <ActivityIndicator style={{ marginTop: 28 }} color={HIJAU_TUA} />
            )
          ) : null}
          {bawah}
        </View>
      </ScrollView>
      {menuBuka && itemMenu.length ? (
        <Pressable onPress={() => setMenuBuka(false)} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
          <View style={{ position: 'absolute', right: 12, top: 92, backgroundColor: permukaan().kartu, borderRadius: 18, elevation: 8, minWidth: 200, paddingVertical: 6 }}>
            {itemMenu.map(m => (
              <Pressable key={m.label} onPress={() => { setMenuBuka(false); m.onPress() }} style={{ paddingHorizontal: 16, paddingVertical: 13 }}>
                <Text style={{ fontSize: 15.5, color: m.warna ?? permukaan().teks, fontWeight: '600' }}>{m.label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      ) : null}
    </View>
  )
}
