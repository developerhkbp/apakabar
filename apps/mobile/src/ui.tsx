import { Pressable, Text, View } from 'react-native'
import { warna as permukaan } from './gaya'

/** Tombol kembali di header: lingkaran tembus pandang dengan panah ‹ yang digambar (tanpa huruf/emoji). */
export function TombolKembali({ onPress, warna = '#fff' }: { onPress: () => void; warna?: string }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel="Kembali"
      style={({ pressed }) => ({
        width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center',
        backgroundColor: pressed ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.16)',
      })}
    >
      <View style={{ width: 11, height: 11, borderLeftWidth: 2.4, borderBottomWidth: 2.4, borderColor: warna, borderRadius: 1.5, transform: [{ rotate: '45deg' }], marginLeft: 4 }} />
    </Pressable>
  )
}

/** Ikon kamera kecil yang digambar (badan bulat + lensa + tonjolan atas), tanpa emoji. */
export function IkonKamera({ warna = '#fff', ukuran = 18 }: { warna?: string; ukuran?: number }) {
  const t = ukuran * 0.72
  return (
    <View style={{ width: ukuran, height: ukuran, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', top: (ukuran - t) / 2 - ukuran * 0.1, width: ukuran * 0.38, height: ukuran * 0.2, borderTopLeftRadius: 2, borderTopRightRadius: 2, backgroundColor: warna }} />
      <View style={{ width: ukuran, height: t, borderRadius: ukuran * 0.18, backgroundColor: warna, alignItems: 'center', justifyContent: 'center', marginTop: ukuran * 0.08 }}>
        <View style={{ width: t * 0.55, height: t * 0.55, borderRadius: t, borderWidth: Math.max(1.6, ukuran * 0.1), borderColor: '#0B4F8A' }} />
      </View>
    </View>
  )
}

/** Panah › kecil yang digambar, untuk baris yang bisa diketuk. */
export function Chevron({ warna = '#B0BCC6' }: { warna?: string }) {
  return <View style={{ width: 8, height: 8, borderRightWidth: 2, borderTopWidth: 2, borderColor: warna, transform: [{ rotate: '45deg' }], marginRight: 4 }} />
}

/** Bagian berjudul gaya daftar berkelompok: label abu kecil di luar kartu putih bersudut bulat. */
export function Bagian({ judul, children }: { judul?: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: 22 }}>
      {judul ? <Text style={{ fontSize: 13, fontWeight: '600', color: '#6B7A86', marginLeft: 6, marginBottom: 8 }}>{judul}</Text> : null}
      <View style={{ backgroundColor: permukaan().kartu, borderRadius: 18, overflow: 'hidden' }}>{children}</View>
    </View>
  )
}

/** Garis pemisah tipis antarbaris di dalam Bagian (menjorok dari kiri). */
export const Pemisah = ({ kiri = 16 }: { kiri?: number }) => <View style={{ height: 1, backgroundColor: permukaan().pemisah, marginLeft: kiri }} />
