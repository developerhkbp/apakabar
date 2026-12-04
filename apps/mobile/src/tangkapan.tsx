import { useEffect, useRef, useState } from 'react'
import { Platform, Text, View } from 'react-native'
import Signal from '../modules/signal-protocol/src'
import { Logo } from './logo'

/**
 * iPhone tidak bisa melarang tangkapan layar (Android memakai FLAG_SECURE). Sebagai gantinya:
 *  - pengguna diberi tahu sejak onboarding dan di setiap percakapan,
 *  - lawan bicara / anggota grup menerima pemberitahuan terenkripsi setiap kali layar percakapan dipotret,
 *  - isi aplikasi disembunyikan selama layar direkam atau ditayangkan (AirPlay/mirroring).
 */
export const DIAWASI_TANGKAPAN = Platform.OS === 'ios'

/**
 * Pemberitahuan tangkapan layar dikirim sebagai pesan terenkripsi biasa. Penanda tak terlihat (U+2063) membuat
 * aplikasi versi baru menampilkannya sebagai baris sistem; versi lama menampilkannya sebagai teks yang tetap jelas.
 */
const PENANDA = '⁣📸 '
export const ISI_TANGKAPAN = `${PENANDA}Mengambil tangkapan layar percakapan ini`
export const adalahTangkapan = (teks: string) => teks.startsWith(PENANDA)

/** Memanggil `f` setiap kali pengguna memotret layar (khusus iOS; dibatasi sekali per 3 detik). */
export function useTangkapanLayar(f: () => void) {
  const ref = useRef(f)
  ref.current = f
  useEffect(() => {
    if (!DIAWASI_TANGKAPAN) return
    let terakhir = 0
    const l = Signal.addListener('tangkapanLayar', () => {
      const kini = Date.now()
      if (kini - terakhir < 3000) return
      terakhir = kini
      ref.current()
    })
    return () => l.remove()
  }, [])
}

/** Selama layar direkam/ditayangkan, seluruh isi aplikasi ditutup (khusus iOS). */
export function PelindungRekam() {
  const [direkam, setDirekam] = useState(false)
  useEffect(() => {
    if (!DIAWASI_TANGKAPAN) return
    Signal.sedangDirekam?.().then(setDirekam).catch(() => {})
    const l = Signal.addListener('perekamanLayar', e => setDirekam(!!e.direkam))
    return () => l.remove()
  }, [])
  if (!direkam) return null
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#061F45', alignItems: 'center', justifyContent: 'center', padding: 36, gap: 18 }}>
      <Logo ukuran={96} />
      <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700', textAlign: 'center' }}>Layar sedang direkam atau ditayangkan</Text>
      <Text style={{ color: '#C9D6E6', fontSize: 15, lineHeight: 22, textAlign: 'center' }}>
        Demi kerahasiaan percakapan, isi ApaKabaR disembunyikan sampai perekaman atau penayangan layar dihentikan.
      </Text>
    </View>
  )
}
