import { Text, View } from 'react-native'
import Signal from '../modules/signal-protocol/src'
import { PALET_STANDAR, setTemaWarna, type Palet } from './gaya'

export type Tema = 'standar' | 'hitam' | 'adven' | 'natal'

type InfoTema = Palet & { nama: string; urai: string; contoh: string[] }

const PERMUKAAN_TERANG = {
  kartu: PALET_STANDAR.kartu, kartuTekan: PALET_STANDAR.kartuTekan, teks: PALET_STANDAR.teks, teksPudar: PALET_STANDAR.teksPudar,
  kolom: PALET_STANDAR.kolom, masuk: PALET_STANDAR.masuk, pemisah: PALET_STANDAR.pemisah, label: PALET_STANDAR.label,
}

/** Setiap tema mewarnai seluruh aplikasi, bukan hanya header. */
export const TEMA: Record<Tema, InfoTema> = {
  standar: { ...PALET_STANDAR, nama: 'Standar', urai: 'Biru HKBP', contoh: ['#0B4F8A', '#42A5F5'] },
  hitam: {
    // mode gelap penuh: latar, kartu, teks, kolom, dan gelembung ikut gelap
    nama: 'Hitam', urai: 'Gelap penuh, nyaman di malam hari', contoh: ['#0E1114', '#4C8DD6'],
    gelap: true,
    header: '#15191E', subjudul: '#9AA6B2', latar: '#0B0D10',
    aksen: '#3B82C4', aksenTua: '#9CC7F0', aksenMuda: '#1E2C3A',
    gelembung: '#1E3A57', ruang: '#0B0D10', bilahKetik: '#15191E', garis: '#232A31', garisAktif: '#2F4E6E',
    bilah: '#15191E', bilahPudar: '#6B7783',
    kartu: '#171B20', kartuTekan: '#20262D', teks: '#E6EAEE', teksPudar: '#8B96A1',
    kolom: '#1D2228', masuk: '#1C2127', pemisah: '#232A31', label: '#1D2228E6',
  },
  adven: {
    ...PERMUKAAN_TERANG,
    nama: 'Adven', urai: 'Ungu, empat lilin Adven', contoh: ['#4A1F6E', '#E7A5C9'],
    header: '#4A1F6E', subjudul: '#E3D3F2', latar: '#F5F1F9',
    aksen: '#6E3FA0', aksenTua: '#4A1F6E', aksenMuda: '#EEE4F7',
    gelembung: '#E7DAF4', ruang: '#EDE6F4', bilahKetik: '#F2ECF8', garis: '#E8DFF1', garisAktif: '#D5C2EA',
    bilah: '#4A1F6E', bilahPudar: '#CDB8E3',
  },
  natal: {
    ...PERMUKAAN_TERANG,
    nama: 'Natal', urai: 'Lampu, salju, merah, hijau, dan bintang', contoh: ['#B3141E', '#1E6B3C', '#F5C518'],
    header: '#B3141E', subjudul: '#FFE3E5', latar: '#FFF7F2',
    aksen: '#C62828', aksenTua: '#8E1B22', aksenMuda: '#FDE4E4',
    // gelembung keluar hijau muda, header merah, bilah bawah hijau: suasana Natal di seluruh aplikasi
    gelembung: '#D9F0DF', ruang: '#F8EEE8', bilahKetik: '#FBF0EA', garis: '#F1E1DA', garisAktif: '#F3B9BC',
    bilah: '#1E6B3C', bilahPudar: '#BFE3CB',
  },
}

let aktif: Tema = 'standar'
export const temaAktif = () => aktif

/** Memasang warna tema ke gaya bersama (header, subjudul, latar layar). */
export function pasangTema(t: Tema) {
  aktif = TEMA[t] ? t : 'standar'
  setTemaWarna(TEMA[aktif])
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
    const salju = [[14, 4, 3], [44, 26, 2], [78, 10, 4], [112, 30, 2], [140, 2, 3], [176, 22, 3], [205, 8, 2], [236, 28, 4], [268, 4, 3], [300, 20, 2]]
    const lampu = ['#FF4D4D', '#FFD54A', '#4CD07D', '#5AB8FF', '#FFFFFF']
    return (
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
        {salju.map(([x, y, r], i) => (
          <View key={i} style={{ position: 'absolute', left: `${(x / 320) * 100}%`, top: 26 + y, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: 'rgba(255,255,255,0.55)' }} />
        ))}
        <Bintang kanan={150} atas={34} />
        {/* untaian lampu Natal di tepi bawah header */}
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 2, height: 16 }}>
          <View style={{ position: 'absolute', left: 0, right: 0, top: 4, height: 1.5, backgroundColor: '#2E7D4F' }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            {Array.from({ length: 16 }, (_, i) => (
              <View key={i} style={{ alignItems: 'center', marginTop: i % 2 ? 4 : 2 }}>
                <View style={{ width: 4, height: 3, backgroundColor: '#2E7D4F', borderRadius: 1 }} />
                <View style={{ width: 7, height: 9, borderRadius: 4, backgroundColor: lampu[i % lampu.length], shadowColor: lampu[i % lampu.length], shadowOpacity: 0.9, shadowRadius: 4, elevation: 3 }} />
              </View>
            ))}
          </View>
        </View>
      </View>
    )
  }
  return null
}

/** Bintang Betlehem berkilau (delapan sinar + inti bercahaya). */
function Bintang({ kanan, atas, ukuran = 18 }: { kanan: number; atas: number; ukuran?: number }) {
  const u = ukuran
  return (
    <View style={{ position: 'absolute', right: kanan, top: atas, width: u * 2, height: u * 2, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: u * 1.6, height: u * 1.6, borderRadius: u, backgroundColor: 'rgba(255,213,74,0.22)' }} />
      <View style={{ position: 'absolute', width: u * 1.5, height: 3, borderRadius: 2, backgroundColor: '#FFD54A' }} />
      <View style={{ position: 'absolute', width: 3, height: u * 1.9, borderRadius: 2, backgroundColor: '#FFD54A' }} />
      <View style={{ position: 'absolute', width: u, height: 2, borderRadius: 1, backgroundColor: '#FFE88A', transform: [{ rotate: '45deg' }] }} />
      <View style={{ position: 'absolute', width: u, height: 2, borderRadius: 1, backgroundColor: '#FFE88A', transform: [{ rotate: '-45deg' }] }} />
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFF6CC' }} />
    </View>
  )
}

/**
 * Hiasan latar badan aplikasi (di belakang daftar obrolan dan percakapan). Natal: kepingan salju dan bintang kecil
 * yang samar; tema lain tanpa hiasan. Tidak dapat diketuk.
 */
export function HiasanLatar({ tema }: { tema: Tema }) {
  if (tema !== 'natal') return null
  const titik: [number, number, string, number][] = [
    [6, 8, '❄', 18], [78, 4, '✦', 12], [40, 16, '❄', 13], [88, 22, '❄', 20], [18, 34, '✦', 10], [62, 38, '❄', 16],
    [92, 48, '✦', 11], [8, 56, '❄', 21], [46, 62, '❄', 12], [74, 70, '✦', 13], [24, 78, '❄', 17], [86, 86, '❄', 14], [52, 92, '✦', 10],
  ]
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>
      {titik.map(([x, y, c, u], i) => (
        <Text key={i} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, fontSize: u, color: c === '✦' ? '#E8B931' : i % 2 ? '#E7B7B2' : '#A9D3B5', opacity: 0.55 }}>{c}</Text>
      ))}
    </View>
  )
}
