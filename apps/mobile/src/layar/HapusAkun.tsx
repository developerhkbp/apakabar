import { useState } from 'react'
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Pressable, Text, TextInput, View } from 'react-native'
import { hapusAkunSaya, type PeranAnggota } from '../server'
import { warna as permukaan } from '../gaya'

const MERAH = '#E53935'
const KATA = 'HAPUS'

/**
 * Tombol "Hapus akun" di Profil saya (syarat App Store 5.1.1(v)). Membuka prompt yang meminta pengguna
 * mengetik HAPUS; setelah server menghapus akun, `selesai` membersihkan perangkat dan kembali ke layar masuk.
 */
export function TombolHapusAkun({ token, peran, selesai }: { token: string; peran?: PeranAnggota; selesai: () => void }) {
  const [buka, setBuka] = useState(false)
  const [teks, setTeks] = useState('')
  const [sibuk, setSibuk] = useState(false)
  const cocok = teks.trim().toUpperCase() === KATA

  if (peran === 'ADMIN_UTAMA') {
    return (
      <View style={{ backgroundColor: permukaan().kartu, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16, marginTop: 22 }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: '#8696A0' }}>Hapus akun</Text>
        <Text style={{ fontSize: 13, color: '#667781', marginTop: 3, lineHeight: 18 }}>Akun admin utama tidak dapat dihapus dari aplikasi. Hubungi developer@hkbp.or.id.</Text>
      </View>
    )
  }

  const tutup = () => { if (!sibuk) { setBuka(false); setTeks('') } }
  const hapus = async () => {
    if (!cocok || sibuk) return
    setSibuk(true)
    try {
      await hapusAkunSaya(token)
      setBuka(false)
      Alert.alert('Akun dihapus', 'Akun ApaKabaR Anda beserta datanya sudah dihapus dari server.')
      selesai()
    } catch (e) {
      setSibuk(false)
      Alert.alert('Gagal menghapus akun', e instanceof Error && e.message ? e.message : 'Periksa koneksi internet lalu coba lagi.')
    }
  }

  return (
    <>
      <Pressable
        onPress={() => setBuka(true)}
        style={({ pressed }) => ({ backgroundColor: pressed ? '#FDF1F1' : permukaan().kartu, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 16, marginTop: 22 })}
      >
        <Text style={{ fontSize: 16, fontWeight: '600', color: MERAH }}>Hapus akun</Text>
        <Text style={{ fontSize: 13, color: '#6B7A86', marginTop: 3, lineHeight: 18 }}>Hapus akun dan semua data Anda dari server secara permanen</Text>
      </Pressable>

      <Modal visible={buka} transparent animationType="fade" onRequestClose={tutup}>
        {/* 'padding' juga di Android: aplikasi edge-to-edge, jendela Modal tidak mengecil sendiri saat keyboard muncul */}
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: permukaan().kartu, borderRadius: 22, padding: 22 }}>
            <Text style={{ fontSize: 19, fontWeight: '700', color: permukaan().teks }}>Hapus akun?</Text>
            <Text style={{ fontSize: 14.5, color: '#3B4A54', lineHeight: 21, marginTop: 10 }}>
              Akun ApaKabaR Anda dihapus permanen dari server: foto profil, kunci enkripsi, kabar, keanggotaan grup, dan pesan yang belum terkirim. Riwayat percakapan di perangkat ini juga dihapus.
            </Text>
            <Text style={{ fontSize: 14.5, color: '#3B4A54', lineHeight: 21, marginTop: 8 }}>
              Untuk memakai ApaKabaR lagi, Anda harus mendaftar ulang dan menunggu persetujuan admin. Tindakan ini tidak bisa dibatalkan.
            </Text>
            <Text style={{ fontSize: 13.5, color: '#667781', marginTop: 16 }}>Ketik <Text style={{ fontWeight: '800', color: MERAH }}>{KATA}</Text> untuk melanjutkan</Text>
            <TextInput
              value={teks}
              onChangeText={setTeks}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!sibuk}
              placeholder={KATA}
              placeholderTextColor="#B0BEC5"
              style={{ marginTop: 8, borderWidth: 1.5, borderColor: cocok ? MERAH : '#D5DEE6', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16, color: permukaan().teks, letterSpacing: 1 }}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
              <Pressable onPress={tutup} disabled={sibuk} style={{ flex: 1, borderRadius: 14, paddingVertical: 13, alignItems: 'center', backgroundColor: '#EEF2F5' }}>
                <Text style={{ fontWeight: '700', color: '#3B4A54' }}>Batal</Text>
              </Pressable>
              <Pressable onPress={hapus} disabled={!cocok || sibuk} style={{ flex: 1, borderRadius: 14, paddingVertical: 13, alignItems: 'center', backgroundColor: cocok ? MERAH : '#F3B5B4' }}>
                {sibuk ? <ActivityIndicator color="#fff" /> : <Text style={{ fontWeight: '700', color: '#fff' }}>Hapus akun</Text>}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  )
}
