import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native'
import { Avatar, pilihFoto } from '../avatar'
import { HIJAU, HIJAU_TUA, LATAR } from '../gaya'
import { TombolKembali } from '../ui'
import type { PeranAnggota, ProfilAnggota } from '../server'
import { useTarikSegarkan } from '../segarkan'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

/** 6281234567890 → +62 812-3456-7890 */
function formatNomor(n: string) {
  const sisa = n.startsWith('62') ? n.slice(2) : n
  const potong = sisa.match(/^(\d{3})(\d{4})(\d+)$/)
  return `+${n.startsWith('62') ? '62 ' : ''}${potong ? `${potong[1]}-${potong[2]}-${potong[3]}` : sisa}`
}

function tanggal(iso: string) {
  const d = new Date(iso)
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`
}

const LABEL_PERAN: Record<PeranAnggota, string | null> = { USER: null, ADMIN: 'ADMIN', ADMIN_UTAMA: 'ADMIN UTAMA' }

function Baris({ ikon, judul, nilai, tekan }: { ikon: string; judul: string; nilai: string; tekan?: () => void }) {
  return (
    <Pressable disabled={!tekan} onPress={tekan} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 }}>
      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#E6F0FB', alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: 17 }}>{ikon}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 12, color: '#667781' }}>{judul}</Text>
        <Text style={{ fontSize: 16, color: '#111B21', marginTop: 1 }}>{nilai}</Text>
      </View>
      {tekan ? <Text style={{ color: '#8696A0', fontSize: 20 }}>›</Text> : null}
    </Pressable>
  )
}

function Kartu({ judul, children }: { judul?: string; children: React.ReactNode }) {
  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 6, marginTop: 12 }}>
      {judul ? <Text style={{ fontSize: 12, fontWeight: '700', color: HIJAU_TUA, letterSpacing: 0.6, marginTop: 10 }}>{judul}</Text> : null}
      {children}
    </View>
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
        <View style={{ backgroundColor: HIJAU_TUA, paddingTop: 48, paddingBottom: 74, paddingHorizontal: 14, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', right: -70, top: -90, width: 230, height: 230, borderRadius: 115, backgroundColor: 'rgba(255,255,255,0.08)' }} />
          <View style={{ position: 'absolute', left: -50, bottom: -80, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(66,165,245,0.22)' }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <TombolKembali onPress={kembali} />
            <Text style={{ flex: 1, color: '#fff', fontSize: 19, fontWeight: '700' }}>{jenis === 'grup' ? 'Info grup' : saya ? 'Profil saya' : 'Profil'}</Text>
            {itemMenu.length ? (
              <Pressable
                onPress={() => setMenuBuka(true)} hitSlop={10} accessibilityLabel="Menu"
                style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', gap: 3 }}
              >
                {[0, 1, 2].map(i => <View key={i} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#fff' }} />)}
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* Foto menumpuk di batas sampul */}
        <View style={{ alignItems: 'center', marginTop: -62 }}>
          <View style={{ padding: 5, backgroundColor: '#fff', borderRadius: 100, elevation: 2, shadowColor: '#0B2540', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } }}>
            <Avatar jenis={jenis} id={id} v={v} nama={nama} ukuran={132} />
            {sibuk ? (
              <View style={{ position: 'absolute', left: 5, top: 5, width: 132, height: 132, borderRadius: 66, backgroundColor: '#00000066', alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator color="#fff" />
              </View>
            ) : null}
            {bolehUbah ? (
              <Pressable
                disabled={sibuk}
                onPress={ubahFoto}
                accessibilityLabel="Ubah foto"
                hitSlop={8}
                style={{ position: 'absolute', right: 2, bottom: 6, width: 42, height: 42, borderRadius: 21, backgroundColor: HIJAU_TUA, borderWidth: 3, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', elevation: 3 }}
              >
                <Text style={{ fontSize: 18 }}>📷</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={{ fontSize: 24, fontWeight: '700', color: '#111B21', textAlign: 'center', marginTop: 12, paddingHorizontal: 24 }}>{nama}</Text>
          {subjudul ? <Text style={{ color: '#667781', marginTop: 2 }}>{subjudul}</Text> : null}
          {online ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: HIJAU }} />
              <Text style={{ color: HIJAU_TUA, fontWeight: '600' }}>online</Text>
            </View>
          ) : null}
          {labelPeran ? (
            <View style={{ backgroundColor: '#A67C00', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3, marginTop: 8 }}>
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 }}>{labelPeran}</Text>
            </View>
          ) : null}
        </View>

        <View style={{ paddingHorizontal: 16 }}>
          {/* Aksi cepat */}
          {jenis === 'anggota' && !saya && data ? (
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
              {kirimPesan ? (
                <Pressable onPress={kirimPesan} style={{ flex: 1, backgroundColor: HIJAU_TUA, borderRadius: 14, paddingVertical: 13, alignItems: 'center' }}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>💬  Kirim pesan</Text>
                </Pressable>
              ) : null}
              {data.nomorHp ? (
                <Pressable
                  onPress={() => Linking.openURL(`tel:+${data.nomorHp}`).catch(() => Alert.alert('Tidak dapat menelepon'))}
                  style={{ flex: 1, backgroundColor: '#fff', borderRadius: 14, paddingVertical: 13, alignItems: 'center', borderWidth: 1, borderColor: HIJAU_TUA }}
                >
                  <Text style={{ color: HIJAU_TUA, fontWeight: '700' }}>📞  Telepon</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {tambahan}

          {/* Data anggota */}
          {muat ? (
            data ? (
              <>
                <Kartu judul="INFORMASI">
                  {data.nomorHp ? (
                    <Baris ikon="📱" judul="Nomor HP" nilai={formatNomor(data.nomorHp)} tekan={saya ? undefined : () => Linking.openURL(`tel:+${data.nomorHp}`).catch(() => {})} />
                  ) : null}
                  <Baris ikon="🗓" judul="Bergabung di ApaKabaR" nilai={tanggal(data.dibuatPada)} />
                  <Baris ikon="👥" judul="Grup diikuti" nilai={saya ? `${data.grupBersama.length} grup` : `${data.grupBersama.length} grup bersama Anda`} />
                </Kartu>
                {data.grupBersama.length ? (
                  <Kartu judul={saya ? 'GRUP SAYA' : 'GRUP BERSAMA'}>
                    {data.grupBersama.map(g => (
                      <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 }}>
                        <Avatar jenis="grup" id={g.id} v={g.fotoV} nama={g.nama} ukuran={42} />
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 16, color: '#111B21' }} numberOfLines={1}>{g.nama}</Text>
                          <Text style={{ fontSize: 12, color: '#667781' }}>{g.jumlah} anggota{g.peranDiGrup === 'ADMIN_GRUP' ? ' · admin grup' : ''}</Text>
                        </View>
                      </View>
                    ))}
                  </Kartu>
                ) : null}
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
          <View style={{ position: 'absolute', right: 12, top: 92, backgroundColor: '#fff', borderRadius: 18, elevation: 8, minWidth: 200, paddingVertical: 6 }}>
            {itemMenu.map(m => (
              <Pressable key={m.label} onPress={() => { setMenuBuka(false); m.onPress() }} style={{ paddingHorizontal: 16, paddingVertical: 13 }}>
                <Text style={{ fontSize: 15.5, color: m.warna ?? '#111B21', fontWeight: '600' }}>{m.label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      ) : null}
    </View>
  )
}
