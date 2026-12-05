import { useState } from 'react'
import { Pressable, Text, View, type StyleProp, type TextStyle } from 'react-native'
import { adaAksara, FONT_BATAK, keBatak, keLatin } from './aksara'
import { warna as permukaan } from './gaya'

/** Gaya font untuk teks yang memuat aksara Batak (font dibawa aplikasi). */
export const gayaAksara = (t: string): TextStyle | null => (adaAksara(t) ? { fontFamily: FONT_BATAK } : null)

/** Tombol mode aksara Batak di kolom ketik: menyala = huruf Latin yang diketik dikirim sebagai aksara. */
/** `dasar`: warna lingkaran saat tidak aktif (bilah alat percakapan); saat aktif dibalik jadi putih. */
export function TombolAksara({ aktif, ubah, ukuran = 40, dasar }: { aktif: boolean; ubah: () => void; ukuran?: number; dasar?: string }) {
  return (
    <Pressable
      onPress={ubah}
      hitSlop={6}
      accessibilityRole="switch"
      accessibilityState={{ checked: aktif }}
      accessibilityLabel="Tulis dengan aksara Batak"
      style={dasar
        ? ({ pressed }) => ({ width: ukuran, height: ukuran, borderRadius: ukuran / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: aktif ? permukaan().kartu : dasar, borderWidth: aktif ? 2 : 0, borderColor: dasar, opacity: pressed ? 0.75 : 1, elevation: aktif ? 0 : 2 })
        : { width: ukuran, height: ukuran, borderRadius: ukuran / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: aktif ? '#0B4F8A' : 'transparent' }}
    >
      <Text style={{ fontFamily: FONT_BATAK, fontSize: 20, color: dasar ? (aktif ? dasar : '#fff') : aktif ? '#fff' : '#667781', opacity: aktif || dasar ? 1 : 0.75 }}>{'ᯅ'}</Text>
    </Pressable>
  )
}

/** Pratinjau aksara di atas kolom ketik selama mode aksara menyala. */
export function PratinjauAksara({ teks }: { teks: string }) {
  const hasil = keBatak(teks)
  return (
    <View style={{ backgroundColor: permukaan().kartu, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 0.5, borderTopColor: '#E3E6E8', gap: 2 }}>
      <Text style={{ fontSize: 12, fontWeight: '600', color: '#0B4F8A' }}>Aksara Batak · ketik dengan huruf Latin</Text>
      <Text style={{ fontFamily: FONT_BATAK, fontSize: 22, color: teks.trim() ? permukaan().teks : '#B0BCC6', lineHeight: 34 }} numberOfLines={3}>
        {teks.trim() ? hasil : keBatak('horas')}
      </Text>
    </View>
  )
}

/** Teks yang bila memuat aksara Batak bisa diketuk untuk menukar aksara ⇄ bacaan Latin. */
export function TeksAksara({ teks, style, numberOfLines }: { teks: string; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const [latin, setLatin] = useState(false)
  if (!adaAksara(teks)) return <Text style={style} numberOfLines={numberOfLines}>{teks}</Text>
  return (
    <Pressable onPress={() => setLatin(v => !v)}>
      <Text style={[style, latin ? null : { fontFamily: FONT_BATAK }]} numberOfLines={numberOfLines}>{latin ? keLatin(teks) : teks}</Text>
      <Text style={{ fontSize: 11.5, color: '#1976D2', marginTop: 2 }}>{latin ? 'Lihat aksara' : 'Lihat bacaan Latin'}</Text>
    </Pressable>
  )
}
