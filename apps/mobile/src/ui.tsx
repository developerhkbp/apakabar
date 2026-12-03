import { Pressable, View } from 'react-native'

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
