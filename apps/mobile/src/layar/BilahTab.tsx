import { Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ABU, HIJAU_TUA } from '../gaya'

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

/** Seberapa tinggi gelembung tombol tengah menonjol di atas bilah. */
const TONJOL = 32

const LABEL: Record<Tab, string> = { obrolan: 'Obrolan', pengumuman: 'Pengumuman', kanal: 'Channel', profil: 'Profil' }

/** Tombol "Pesan baru" di tengah bilah: lingkaran biru yang menggelembung ke atas melewati garis bilah. */
function TombolTengah({ tekan }: { tekan: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Pressable
        onPress={tekan}
        accessibilityRole="button"
        accessibilityLabel="Pesan baru"
        hitSlop={6}
        style={({ pressed }) => ({ alignItems: 'center', marginTop: -TONJOL, transform: [{ scale: pressed ? 0.93 : 1 }] })}
      >
        {/* cincin putih = gelembung yang menonjol dari bilah */}
        <View style={{
          width: 68, height: 68, borderRadius: 34, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
          elevation: 8, shadowColor: HIJAU_TUA, shadowOpacity: 0.22, shadowRadius: 10, shadowOffset: { width: 0, height: -2 },
        }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#1976D2', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {/* kilau setengah atas agar tampak membulat */}
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 28, backgroundColor: 'rgba(255,255,255,0.14)' }} />
            {/* gelembung obrolan dengan tanda + */}
            <View style={{ width: 26, height: 26 }}>
              <View style={{ width: 26, height: 21, borderRadius: 8, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ position: 'absolute', width: 11, height: 2.6, borderRadius: 1.3, backgroundColor: '#1976D2' }} />
                <View style={{ position: 'absolute', width: 2.6, height: 11, borderRadius: 1.3, backgroundColor: '#1976D2' }} />
              </View>
              <View style={{ position: 'absolute', left: 5, top: 19, width: 0, height: 0, borderTopWidth: 6, borderTopColor: '#fff', borderRightWidth: 6, borderRightColor: 'transparent' }} />
            </View>
          </View>
        </View>
        <Text style={{ fontSize: 11.5, fontWeight: '800', color: HIJAU_TUA, marginTop: 1 }}>Pesan baru</Text>
      </Pressable>
    </View>
  )
}

export function BilahTab({ aktif, pilih, lencana, pesanBaru }: { aktif: Tab; pilih: (t: Tab) => void; lencana?: Partial<Record<Tab, number>>; pesanBaru?: () => void }) {
  const insets = useSafeAreaInsets()
  const daftar = Object.keys(LABEL) as Tab[]
  return (
    // Bilah diperluas ke atas (transparan, sentuhan diteruskan ke daftar di belakangnya) agar bagian gelembung yang
    // menonjol tetap bisa diketuk — di Android sentuhan di luar batas induk tidak sampai ke tombol.
    <View pointerEvents="box-none" style={{ flexDirection: 'row', marginTop: -TONJOL, paddingTop: TONJOL + 6, paddingBottom: Math.max(insets.bottom, 8) }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: TONJOL, bottom: 0, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#E6EBF0' }} />
      {daftar.flatMap((t, i) => {
        const on = t === aktif
        const warna = on ? HIJAU_TUA : ABU
        const n = lencana?.[t] ?? 0
        const tombol = (
          <Pressable key={t} onPress={() => pilih(t)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={n ? `${LABEL[t]}, ${n} belum dibaca` : LABEL[t]} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
            <View style={{ paddingHorizontal: 16, paddingVertical: 3, borderRadius: 14, backgroundColor: on ? '#E3EEF9' : 'transparent' }}>
              <Ikon tab={t} warna={warna} />
              {n > 0 ? (
                <View style={{ position: 'absolute', top: -2, right: 4, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 4, backgroundColor: '#E53935', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#fff' }}>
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
