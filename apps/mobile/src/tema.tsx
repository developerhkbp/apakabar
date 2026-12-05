import { View } from 'react-native'
import Signal from '../modules/signal-protocol/src'
import { setTemaWarna } from './gaya'

export type Tema = 'standar' | 'hitam' | 'adven' | 'natal'

export const TEMA: Record<Tema, { nama: string; urai: string; header: string; subjudul: string; latar: string; contoh: string[] }> = {
  standar: { nama: 'Standar', urai: 'Biru HKBP', header: '#0B4F8A', subjudul: '#CFE3F7', latar: '#F2F5F9', contoh: ['#0B4F8A', '#42A5F5'] },
  hitam: { nama: 'Hitam', urai: 'Elegan dan tenang', header: '#14181C', subjudul: '#B8C2CC', latar: '#ECEFF2', contoh: ['#14181C', '#5F6B76'] },
  adven: { nama: 'Adven', urai: 'Ungu, empat lilin Adven', header: '#4A1F6E', subjudul: '#E3D3F2', latar: '#F5F1F9', contoh: ['#4A1F6E', '#E7A5C9'] },
  natal: { nama: 'Natal', urai: 'Merah, hijau, dan bintang', header: '#8E1B22', subjudul: '#F6D9DA', latar: '#FBF4F2', contoh: ['#8E1B22', '#1E6B3C'] },
}

let aktif: Tema = 'standar'
export const temaAktif = () => aktif

/** Memasang warna tema ke gaya bersama (header, subjudul, latar layar). */
export function pasangTema(t: Tema) {
  aktif = TEMA[t] ? t : 'standar'
  const w = TEMA[aktif]
  setTemaWarna(w.header, w.subjudul, w.latar)
}

export async function muatTema(): Promise<Tema> {
  const t = ((await Signal.baca('tema').catch(() => null)) ?? 'standar') as Tema
  pasangTema(t)
  return aktif
}

export const simpanTema = (t: Tema) => { pasangTema(t); return Signal.simpan('tema', t).catch(() => {}) }

/** Jumlah lilin Adven yang menyala hari ini (0 di luar masa Adven; 4 sejak Minggu Adven IV sampai Natal). */
export function lilinAdven(sekarang = new Date()) {
  const th = sekarang.getFullYear()
  const natal = new Date(th, 11, 25)
  // Minggu Adven IV = hari Minggu terakhir sebelum 25 Desember
  const adven4 = new Date(natal)
  adven4.setDate(natal.getDate() - (natal.getDay() === 0 ? 7 : natal.getDay()))
  const hari = new Date(th, sekarang.getMonth(), sekarang.getDate())
  if (hari > natal) return 4
  let n = 0
  for (let i = 3; i >= 0; i--) {
    const minggu = new Date(adven4)
    minggu.setDate(adven4.getDate() - i * 7)
    if (hari >= minggu) n++
  }
  return n
}

function Lilin({ warna, nyala }: { warna: string; nyala: boolean }) {
  return (
    <View style={{ alignItems: 'center', width: 9 }}>
      <View style={{ width: 6, height: 9, borderRadius: 4, backgroundColor: nyala ? '#FFC94A' : 'transparent', marginBottom: 1, opacity: 0.95 }} />
      <View style={{ width: 7, height: 18, borderRadius: 2, backgroundColor: warna, opacity: nyala ? 1 : 0.55 }} />
    </View>
  )
}

/** Hiasan kecil di header beranda sesuai tema (tidak dapat diketuk). */
export function HiasanTema({ tema }: { tema: Tema }) {
  if (tema === 'adven') {
    const n = Math.max(1, lilinAdven())
    // urutan liturgi: ungu, ungu, merah muda (Gaudete, Adven III), ungu
    const warna = ['#9B6BC8', '#9B6BC8', '#E7A5C9', '#9B6BC8']
    return (
      <View pointerEvents="none" style={{ position: 'absolute', right: 150, bottom: 8, flexDirection: 'row', alignItems: 'flex-end', gap: 4, opacity: 0.9 }}>
        {warna.map((w, i) => <Lilin key={i} warna={w} nyala={i < n} />)}
        <View style={{ position: 'absolute', left: -4, right: -4, bottom: -3, height: 4, borderRadius: 2, backgroundColor: '#2F6B3A' }} />
      </View>
    )
  }
  if (tema === 'natal') {
    const salju = [[18, 10, 4], [60, 30, 3], [110, 6, 5], [160, 26, 3], [210, 12, 4], [250, 34, 3], [300, 8, 3]]
    return (
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
        {salju.map(([x, y, r], i) => (
          <View key={i} style={{ position: 'absolute', left: `${(x / 320) * 100}%`, top: 34 + y, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: 'rgba(255,255,255,0.35)' }} />
        ))}
        {/* bintang Betlehem */}
        <View style={{ position: 'absolute', right: 152, top: 44, width: 14, height: 14, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', width: 14, height: 3, borderRadius: 2, backgroundColor: '#F5C518' }} />
          <View style={{ position: 'absolute', width: 3, height: 14, borderRadius: 2, backgroundColor: '#F5C518' }} />
          <View style={{ position: 'absolute', width: 10, height: 2, borderRadius: 1, backgroundColor: '#F5C518', transform: [{ rotate: '45deg' }] }} />
          <View style={{ position: 'absolute', width: 10, height: 2, borderRadius: 1, backgroundColor: '#F5C518', transform: [{ rotate: '-45deg' }] }} />
        </View>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: '#1E6B3C' }} />
      </View>
    )
  }
  return null
}
