import { StatusBar } from 'expo-status-bar'
import { useState, type ReactElement } from 'react'
import { ActivityIndicator, Alert, Linking, Platform, Pressable, ScrollView, Switch, Text, View, type RefreshControlProps } from 'react-native'
import { aturBiometrik, useBiometrikAktif } from '../biometrik'
import { HiasanLatar, TEMA, type Tema } from '../tema'
import { LayarTema } from './Tema'
import { LayarWidget, PratinjauWidget } from './Widget'
import { useCuplikanWidget } from '../widget'
import app from '../../app.json'
import { BASE, type Sesi } from '../server'
import { Avatar } from '../avatar'
import { s } from '../gaya'
import { Logo, Wordmark } from '../logo'
import { TombolKembali } from '../ui'
import { BACAAN, type IdBacaan } from './Bacaan'
import { warna as permukaan } from '../gaya'

const VERSI = app.expo.version
const PAKET = 'id.or.hkbp.apakabar'

/** Bandingkan versi bertitik: negatif bila a < b. */
const bandingVersi = (a: string, b: string) => {
  const x = a.split('.').map(Number)
  const y = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0)
  return 0
}

const bukaPlayStore = () =>
  Linking.openURL(`market://details?id=${PAKET}`).catch(() => Linking.openURL(`https://play.google.com/store/apps/details?id=${PAKET}`).catch(() => {}))

const Baris = ({ judul, isi, onPress, merah }: { judul: string; isi?: string; onPress?: () => void; merah?: boolean }) => (
  <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => ({ paddingVertical: 14, paddingHorizontal: 18, backgroundColor: pressed ? permukaan().kartuTekan : permukaan().kartu })}>
    <Text style={{ fontSize: 16, color: merah ? '#E53935' : permukaan().teks, fontWeight: merah ? '600' : '500' }}>{judul}</Text>
    {isi ? <Text style={{ fontSize: 13, color: '#667781', marginTop: 3, lineHeight: 18 }}>{isi}</Text> : null}
  </Pressable>
)

const Seksi = ({ t }: { t: string }) => (
  <Text style={s.seksi}>{t}</Text>
)

export function Pengaturan({ sesi, fotoV, bukaProfil, kembali, keluar, tarik, tema, ubahTema, bukaBacaan }: {
  sesi: Sesi; fotoV?: number; bukaProfil: () => void; kembali: () => void; keluar: () => void; tarik?: ReactElement<RefreshControlProps>
  tema: Tema; ubahTema: (t: Tema) => void; bukaBacaan: (id: IdBacaan) => void
}) {
  const biometrik = useBiometrikAktif()
  const [sibukBio, setSibukBio] = useState(false)
  const ubahBiometrik = async (v: boolean) => {
    setSibukBio(true)
    try {
      const galat = await aturBiometrik(v)
      if (galat) Alert.alert('Kunci biometrik', galat)
    } catch (e) { Alert.alert('Kunci biometrik', (e as Error).message) } finally { setSibukBio(false) }
  }
  const [tentang, setTentang] = useState(false)
  const [halTema, setHalTema] = useState(false)
  const [halWidget, setHalWidget] = useState(false)
  const cuplikanWidget = useCuplikanWidget()
  const [mengecek, setMengecek] = useState(false)
  const cekPembaruan = async () => {
    if (mengecek) return
    setMengecek(true)
    try {
      const r = await fetch(`${BASE}/versi`)
      if (!r.ok) throw new Error()
      const { terbaru } = (await r.json()) as { terbaru: string }
      if (bandingVersi(VERSI, terbaru) < 0) {
        Alert.alert('Versi baru tersedia', `Versi ${terbaru} sudah tersedia (Anda memakai ${VERSI}).`, [
          { text: 'Nanti', style: 'cancel' },
          { text: 'Buka Play Store', onPress: bukaPlayStore },
        ])
      } else {
        Alert.alert('Sudah terbaru', `Anda memakai versi terbaru (${VERSI}).`)
      }
    } catch {
      Alert.alert('Tidak dapat memeriksa', 'Periksa koneksi internet lalu coba lagi.')
    }
    setMengecek(false)
  }
  const peran = sesi.peran === 'ADMIN_UTAMA' ? 'Admin utama' : sesi.peran === 'ADMIN' ? 'Admin' : 'Anggota'

  if (halTema) return <LayarTema tema={tema} ubahTema={ubahTema} kembali={() => setHalTema(false)} />
  if (halWidget) return <LayarWidget tema={tema} kembali={() => setHalWidget(false)} />

  if (tentang) {
    return (
      <View style={s.root}>
        <StatusBar style="light" />
        <View style={[s.header, s.barisHeader]}>
          <TombolKembali onPress={() => setTentang(false)} />
          <Text style={s.judul}>Tentang aplikasi</Text>
        </View>
        <ScrollView contentContainerStyle={{ alignItems: 'center', padding: 28, gap: 14 }}>
          <Logo ukuran={110} />
          <Wordmark tinggi={40} varian="gelap" />
          <Text style={{ color: '#667781' }}>Versi {VERSI}</Text>
          <Text style={{ fontSize: 15, lineHeight: 23, color: '#3B4A54', textAlign: 'center' }}>
            Aplikasi pesan tertutup untuk percakapan pribadi dan grup. Pendaftaran hanya untuk nomor yang telah didaftarkan dan disetujui admin.
          </Text>
          <View style={{ backgroundColor: permukaan().aksenMuda, borderRadius: 12, padding: 16, alignSelf: 'stretch' }}>
            <Text style={{ fontWeight: '700', color: '#0B4F8A', marginBottom: 6 }}>🔒 Enkripsi ujung ke ujung</Text>
            <Text style={{ fontSize: 14, lineHeight: 21, color: '#3B4A54' }}>
              Pesan dienkripsi di perangkat pengirim dan hanya dapat dibuka di perangkat penerima, memakai Protokol Signal (Double Ratchet untuk percakapan pribadi dan Sender Keys untuk grup). Kunci tidak pernah meninggalkan perangkat Anda; server hanya meneruskan data terenkripsi.
            </Text>
          </View>
          <Text style={{ fontSize: 12, color: '#8696A0' }}>© {new Date().getFullYear()} ApaKabaR</Text>
        </ScrollView>
      </View>
    )
  }

  return (
    <View style={s.root}>
      <StatusBar style="light" />
      <View style={[s.header, s.barisHeader]}>
        <TombolKembali onPress={kembali} />
        <Text style={s.judul}>Pengaturan</Text>
      </View>
      <ScrollView refreshControl={tarik}>
        <View style={[s.kartu, { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, marginTop: 14 }]}>
          <Pressable onPress={bukaProfil} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 }}>
            <Avatar jenis="anggota" id={sesi.id} v={fotoV} nama={sesi.nama} ukuran={64} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 19, fontWeight: '600', color: permukaan().teks }}>{sesi.nama}</Text>
              <Text style={{ color: '#667781', marginTop: 2 }}>{peran}</Text>
              <Text style={{ color: '#1976D2', marginTop: 2, fontSize: 13 }}>Ubah foto profil ›</Text>
            </View>
          </Pressable>
        </View>
        <Seksi t="TEMA APLIKASI" />
        <Pressable onPress={() => setHalTema(true)} accessibilityRole="button" accessibilityLabel={`Tema obrolan, sekarang ${TEMA[tema].nama}`}
          style={({ pressed }) => [s.kartu, { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, backgroundColor: pressed ? permukaan().kartuTekan : permukaan().kartu }]}>
          <View style={{ width: 56, height: 92, borderRadius: 10, overflow: 'hidden', backgroundColor: TEMA[tema].ruang }}>
            <HiasanLatar tema={tema} skala={0.4} />
            <View style={{ height: 16, backgroundColor: TEMA[tema].header, overflow: 'hidden' }} />
            <View style={{ padding: 6, gap: 6, marginTop: 8 }}>
              <View style={{ alignSelf: 'flex-start', width: 30, height: 11, borderRadius: 6, backgroundColor: TEMA[tema].masuk }} />
              <View style={{ alignSelf: 'flex-end', width: 30, height: 11, borderRadius: 6, backgroundColor: TEMA[tema].gelembung }} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: permukaan().teks }}>Tema obrolan</Text>
            <Text style={{ fontSize: 13, color: permukaan().teksPudar, marginTop: 2 }}>{TEMA[tema].nama} · {TEMA[tema].urai}</Text>
            <View style={{ flexDirection: 'row', gap: 5, marginTop: 8 }}>
              {TEMA[tema].contoh.map(c => <View key={c} style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c }} />)}
            </View>
          </View>
          <Text style={{ color: permukaan().teksPudar, fontSize: 22 }}>›</Text>
        </Pressable>
        <Seksi t="WIDGET LAYAR UTAMA" />
        <Pressable onPress={() => setHalWidget(true)} accessibilityRole="button" accessibilityLabel="Widget layar utama"
          style={({ pressed }) => [s.kartu, { padding: 14, gap: 12, backgroundColor: pressed ? permukaan().kartuTekan : permukaan().kartu }]}>
          <View pointerEvents="none" style={{ alignItems: 'center' }}>
            <PratinjauWidget jenis="kabar" tema={tema} lebar={260} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: '600', color: permukaan().teks }}>Widget</Text>
              <Text style={{ fontSize: 13, color: permukaan().teksPudar, marginTop: 2 }}>
                Kabar Hari Ini, Boaboa, Obrolan · cuplikan pesan {cuplikanWidget ? 'tampil' : 'disembunyikan'}
              </Text>
            </View>
            <Text style={{ color: permukaan().teksPudar, fontSize: 22 }}>›</Text>
          </View>
        </Pressable>
        <Seksi t="KEAMANAN" />
        <View style={s.kartu}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 18 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, color: permukaan().teks, fontWeight: '500' }}>Kunci dengan biometrik</Text>
              <Text style={{ fontSize: 13, color: '#667781', marginTop: 3, lineHeight: 18 }}>Minta sidik jari, wajah, atau PIN/pola/kata sandi layar HP setiap kali ApaKabaR dibuka, atau kembali setelah ditinggal lebih dari 30 detik.</Text>
            </View>
            {sibukBio ? <ActivityIndicator color="#1976D2" /> : <Switch value={biometrik} onValueChange={ubahBiometrik} trackColor={{ true: '#42A5F5' }} />}
          </View>
          <Baris judul="Enkripsi ujung ke ujung" isi="Semua pesan dilindungi Protokol Signal. Hanya Anda dan lawan bicara yang dapat membacanya." />
          {Platform.OS === 'ios' ? (
            <>
              <Baris judul="Tangkapan layar diberitahukan" isi="Bila layar percakapan dipotret, lawan bicara atau anggota grup langsung diberi tahu. Selama layar direkam atau ditayangkan, isi aplikasi disembunyikan." />
              <Baris judul="Pratinjau disembunyikan" isi="Isi aplikasi ditutup saat Anda berpindah aplikasi, sehingga pesan tidak terlihat di pengalih aplikasi." />
            </>
          ) : (
            <Baris judul="Tangkapan layar dilarang" isi="Layar aplikasi tidak dapat difoto atau direkam. Pratinjau di daftar aplikasi terbaru juga disembunyikan." />
          )}
          <Baris judul="Satu perangkat per akun" isi="Akun hanya aktif di satu perangkat. Masuk di perangkat baru akan mengeluarkan perangkat lama." />
        </View>
        <Seksi t="STANDAR KEAMANAN APLIKASI" />
        <View style={s.kartu}>
          {BACAAN.map(b => (
            <Pressable key={b.id} onPress={() => bukaBacaan(b.id)} style={({ pressed }) => ({ paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: pressed ? permukaan().kartuTekan : permukaan().kartu })}>
              <Text style={{ fontSize: 22 }}>📕</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, color: permukaan().teks, fontWeight: '500' }}>{b.judul}</Text>
                <Text style={{ fontSize: 13, color: '#667781', marginTop: 3, lineHeight: 18 }}>{b.urai}</Text>
              </View>
              <Text style={{ color: '#1976D2', fontSize: 20 }}>›</Text>
            </Pressable>
          ))}
        </View>
        <Seksi t="PESAN" />
        <View style={s.kartu}>
          <Baris judul="Menghapus pesan" isi="Tekan lama sebuah pesan untuk menghapusnya untuk Anda sendiri atau untuk semua orang." />
        </View>
        <Seksi t="LAINNYA" />
        <View style={s.kartu}>
          <Baris judul="Tentang aplikasi" isi={`Versi ${VERSI}`} onPress={() => setTentang(true)} />
          {/* iOS diperbarui lewat App Store/TestFlight; /versi gateway hanya untuk APK Android */}
          {Platform.OS === 'android' ? (
            <Pressable onPress={cekPembaruan} style={{ paddingVertical: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, color: permukaan().teks }}>Periksa pembaruan</Text>
                <Text style={{ fontSize: 13, color: '#667781', marginTop: 3 }}>Cek versi terbaru dan buka halaman Play Store</Text>
              </View>
              {mengecek ? <ActivityIndicator color="#1976D2" /> : <Text style={{ color: '#1976D2', fontSize: 20 }}>›</Text>}
            </Pressable>
          ) : null}
          <Baris
            judul="Keluar"
            merah
            onPress={() => Alert.alert('Keluar?', 'Kunci dan riwayat pesan di perangkat ini akan dihapus.', [
              { text: 'Batal', style: 'cancel' },
              { text: 'Keluar', style: 'destructive', onPress: keluar },
            ])}
          />
        </View>
        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  )
}
