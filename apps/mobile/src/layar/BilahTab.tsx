import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Svg, { Path, Rect } from 'react-native-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { warna as warnaTema } from '../gaya'

export type Tab = 'obrolan' | 'pengumuman' | 'kanal' | 'profil'

/** Ikon sederhana digambar dengan View (tanpa emoji, tajam di semua ukuran layar). */
function Ikon({ tab, warna }: { tab: Tab; warna: string }) {
  if (tab === 'obrolan') {
    return (
      <View style={{ width: 24, height: 22 }}>
        <View style={{ width: 22, height: 17, borderRadius: 7, borderWidth: 2, borderColor: warna, marginLeft: 1 }} />
        <View style={{ position: 'absolute', left: 5, top: 15, width: 0, height: 0, borderTopWidth: 6, borderTopColor: warna, borderRightWidth: 6, borderRightColor: 'transparent' }} />
      </View>
    )
  }
  if (tab === 'pengumuman') {
    // toa: badan trapesium + gagang
    return (
      <View style={{ width: 24, height: 22, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ width: 6, height: 8, borderRadius: 2, borderWidth: 2, borderColor: warna }} />
        <View style={{ width: 0, height: 0, borderTopWidth: 8, borderBottomWidth: 8, borderLeftWidth: 0, borderRightWidth: 12, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: warna, transform: [{ scaleX: -1 }], marginLeft: -1 }} />
        <View style={{ width: 2.5, height: 16, borderRadius: 1.5, backgroundColor: warna, marginLeft: 1 }} />
      </View>
    )
  }
  if (tab === 'kanal') {
    // gedung kantor: atap segitiga + tiga tiang
    return (
      <View style={{ width: 24, height: 22, alignItems: 'center' }}>
        <View style={{ width: 0, height: 0, borderLeftWidth: 12, borderRightWidth: 12, borderBottomWidth: 7, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: warna }} />
        <View style={{ flexDirection: 'row', gap: 4, marginTop: 2 }}>
          {[0, 1, 2].map(i => <View key={i} style={{ width: 3, height: 9, borderRadius: 1, backgroundColor: warna }} />)}
        </View>
        <View style={{ width: 22, height: 2.5, borderRadius: 1, backgroundColor: warna, marginTop: 1.5 }} />
      </View>
    )
  }
  return (
    <View style={{ width: 24, height: 22, alignItems: 'center' }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: warna }} />
      <View style={{ width: 18, height: 9, borderTopLeftRadius: 9, borderTopRightRadius: 9, borderWidth: 2, borderBottomWidth: 0, borderColor: warna, marginTop: 2 }} />
    </View>
  )
}

const LABEL: Record<Tab, string> = { obrolan: 'Obrolan', pengumuman: 'Pengumuman', kanal: 'Channel', profil: 'Profil' }

/** Tinggi ruang transparan di atas bilah, tempat tombol tengah menonjol. */
const TONJOL = 34
/** Ukuran tombol tengah dan lekukan bilah di sekelilingnya. */
const TOMBOL = 58
const LEKUK_LEBAR = 60 // setengah lebar mulut lekukan
const LEKUK_DALAM = 36 // kedalaman lekukan dari garis atas bilah

/** Garis atas bilah dengan lekukan mangkuk yang halus di tengah (tempat tombol Pesan baru duduk). */
function jalurAtas(w: number, cx: number) {
  const t = TONJOL, a = LEKUK_LEBAR, d = LEKUK_DALAM
  return `M0,${t} H${cx - a} C${cx - a + 24},${t} ${cx - 36},${t + d} ${cx},${t + d} C${cx + 36},${t + d} ${cx + a - 24},${t} ${cx + a},${t} H${w}`
}

/** Tombol "Pesan baru": lingkaran putih bertanda + biru yang duduk di lekukan bilah biru. */
function TombolTengah({ tekan }: { tekan: () => void }) {
  const P = warnaTema()
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Pressable
        onPress={tekan}
        accessibilityRole="button"
        accessibilityLabel="Pesan baru"
        hitSlop={8}
        style={({ pressed }) => ({
          // pusat tombol tepat di garis atas bilah, menyisakan celah merata di dalam lekukan
          marginTop: -(6 + TOMBOL / 2), width: TOMBOL, height: TOMBOL, borderRadius: TOMBOL / 2,
          backgroundColor: pressed ? '#E3EEF9' : '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: P.aksen,
          elevation: 6, shadowColor: '#06284A', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 4 },
          transform: [{ scale: pressed ? 0.94 : 1 }],
        })}
      >
        <View style={{ position: 'absolute', width: 22, height: 3.5, borderRadius: 2, backgroundColor: P.bilah }} />
        <View style={{ position: 'absolute', width: 3.5, height: 22, borderRadius: 2, backgroundColor: P.bilah }} />
      </Pressable>
    </View>
  )
}

export function BilahTab({ aktif, pilih, lencana, pesanBaru }: { aktif: Tab; pilih: (t: Tab) => void; lencana?: Partial<Record<Tab, number>>; pesanBaru?: () => void }) {
  const insets = useSafeAreaInsets()
  // Bilah berdasar warna tema (biru HKBP pada tema standar); ikon putih, tab tak aktif warna muda padat.
  const P = warnaTema()
  const DASAR = P.bilah
  const PUDAR = P.bilahPudar
  const daftar = Object.keys(LABEL) as Tab[]
  const [ukuran, setUkuran] = useState({ w: 0, h: 0 })
  const atas = ukuran.w ? jalurAtas(ukuran.w, ukuran.w / 2) : ''
  return (
    // Bilah diperluas ke atas (transparan, sentuhan diteruskan ke daftar di belakangnya) agar tombol yang menonjol
    // tetap bisa diketuk — di Android sentuhan di luar batas induk tidak sampai ke tombol.
    <View
      pointerEvents="box-none"
      onLayout={e => { const { width, height } = e.nativeEvent.layout; setUkuran({ w: width, h: height }) }}
      style={{ flexDirection: 'row', marginTop: -TONJOL, paddingTop: TONJOL + 6, paddingBottom: Math.max(insets.bottom, 8) }}
    >
      {ukuran.w ? (
        <Svg pointerEvents="none" width={ukuran.w} height={ukuran.h} style={StyleSheet.absoluteFill}>
          {pesanBaru ? (
            <>
              <Path d={`${atas} V${ukuran.h} H0 Z`} fill={DASAR} />
            </>
          ) : (
            <>
              <Rect x={0} y={TONJOL} width={ukuran.w} height={ukuran.h - TONJOL} fill={DASAR} />
            </>
          )}
        </Svg>
      ) : null}
      {daftar.flatMap((t, i) => {
        const on = t === aktif
        const warna = on ? '#fff' : PUDAR
        const n = lencana?.[t] ?? 0
        const tombol = (
          <Pressable key={t} onPress={() => pilih(t)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={n ? `${LABEL[t]}, ${n} belum dibaca` : LABEL[t]} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
            <View style={{ paddingHorizontal: 16, paddingVertical: 3, borderRadius: 14, backgroundColor: on ? 'rgba(255,255,255,0.18)' : 'transparent' }}>
              <Ikon tab={t} warna={warna} />
              {n > 0 ? (
                <View style={{ position: 'absolute', top: -2, right: 4, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, backgroundColor: '#E53935', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: DASAR }}>
                  <Text style={{ color: '#fff', fontSize: 10, fontWeight: '800' }}>{n > 99 ? '99+' : n}</Text>
                </View>
              ) : null}
            </View>
            <Text style={{ fontSize: 11.5, fontWeight: on ? '800' : '600', color: warna }}>{LABEL[t]}</Text>
          </Pressable>
        )
        // tombol Pesan baru disisipkan tepat di tengah (di antara tab ke-2 dan ke-3)
        return pesanBaru && i === daftar.length / 2 - 1 ? [tombol, <TombolTengah key="pesanBaru" tekan={pesanBaru} />] : [tombol]
      })}
    </View>
  )
}
