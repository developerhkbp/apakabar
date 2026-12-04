import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useState } from 'react'
import { AppState, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native'
import Signal from '../../modules/signal-protocol/src'
import { Logo } from '../logo'

export type Temuan = { root: boolean; modePengembang: boolean; debugUsb: boolean }

const AMAN: Temuan = { root: false, modePengembang: false, debugUsb: false }

function periksa(): Temuan {
  // Build pengembangan (expo start) tidak diblokir agar tetap bisa diuji di emulator/HP pengembang.
  if (__DEV__) return AMAN
  try { return Signal.periksaPerangkat() } catch { return AMAN }
}

export const adaMasalah = (t: Temuan) => t.root || t.modePengembang || t.debugUsb

/** Memeriksa perangkat saat dibuka dan setiap kali aplikasi kembali ke depan (mis. setelah mode pengembang dimatikan). */
export function useKeamananPerangkat() {
  const [temuan, setTemuan] = useState<Temuan>(periksa)
  const ulang = useCallback(() => setTemuan(periksa()), [])
  useEffect(() => {
    const l = AppState.addEventListener('change', st => { if (st === 'active') ulang() })
    return () => l.remove()
  }, [ulang])
  return { temuan, ulang }
}

const Butir = ({ judul, isi }: { judul: string; isi: string }) => (
  <View style={{ backgroundColor: '#fff', borderRadius: 16, padding: 16, gap: 4 }}>
    <Text style={{ fontSize: 16, fontWeight: '700', color: '#111B21' }}>{judul}</Text>
    <Text style={{ fontSize: 14.5, color: '#4A5A66', lineHeight: 21 }}>{isi}</Text>
  </View>
)

/** Layar penolakan: ApaKabaR tidak berjalan di perangkat root/jailbreak atau dengan mode pengembang aktif. */
export function PerangkatTidakAman({ temuan, ulang }: { temuan: Temuan; ulang: () => void }) {
  const ios = Platform.OS === 'ios'
  return (
    <View style={{ flex: 1, backgroundColor: '#F2F5F9' }}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 72, gap: 14 }}>
        <View style={{ alignItems: 'center', gap: 14, marginBottom: 6 }}>
          <Logo ukuran={84} />
          <Text style={{ fontSize: 22, fontWeight: '700', color: '#111B21', textAlign: 'center' }}>Perangkat ini belum aman</Text>
          <Text style={{ fontSize: 15, color: '#4A5A66', textAlign: 'center', lineHeight: 22 }}>
            Demi menjaga kerahasiaan percakapan para pelayan, ApaKabaR hanya bisa dipakai di perangkat yang tidak diubah sistemnya.
          </Text>
        </View>
        {temuan.root ? (
          <Butir
            judul={ios ? 'iPhone ini di-jailbreak' : 'HP ini di-root'}
            isi={ios
              ? 'Jailbreak membuka akses ke data aplikasi lain, termasuk kunci enkripsi. Kembalikan iPhone ke iOS resmi untuk memakai ApaKabaR.'
              : 'Akses root membuat aplikasi lain bisa membaca kunci enkripsi dan riwayat pesan. Kembalikan HP ke sistem resmi (unroot) untuk memakai ApaKabaR.'}
          />
        ) : null}
        {temuan.modePengembang ? (
          <Butir judul="Opsi pengembang menyala" isi="Buka Setelan → Sistem → Opsi pengembang, lalu matikan sakelar di bagian paling atas. Setelah itu kembali ke ApaKabaR." />
        ) : null}
        {temuan.debugUsb && !temuan.modePengembang ? (
          <Butir judul="Debug USB menyala" isi="Buka Setelan → Opsi pengembang, lalu matikan Debug USB. Setelah itu kembali ke ApaKabaR." />
        ) : null}
        <Pressable onPress={ulang} style={({ pressed }) => ({ backgroundColor: '#0B4F8A', opacity: pressed ? 0.85 : 1, borderRadius: 24, paddingVertical: 15, alignItems: 'center', marginTop: 8 })}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Periksa lagi</Text>
        </Pressable>
        {!ios && (temuan.modePengembang || temuan.debugUsb) ? (
          <Pressable onPress={() => Linking.sendIntent('android.settings.APPLICATION_DEVELOPMENT_SETTINGS').catch(() => Linking.openSettings())} style={{ alignItems: 'center', paddingVertical: 10 }}>
            <Text style={{ color: '#1976D2', fontWeight: '600', fontSize: 15 }}>Buka Opsi pengembang</Text>
          </Pressable>
        ) : null}
        <Text style={{ fontSize: 12.5, color: '#8696A0', textAlign: 'center', marginTop: 6 }}>Data Anda di perangkat ini tetap tersimpan dan tidak dihapus.</Text>
      </ScrollView>
    </View>
  )
}
