import { Image } from 'react-native'
import Svg, { Circle, Path, Polygon } from 'react-native-svg'

/** Ikon aplikasi (assets/icon.png) dengan sudut membulat. */
export function Logo({ ukuran = 96 }: { ukuran?: number }) {
  return (
    <Image
      source={require('../assets/icon.png')}
      style={{ width: ukuran, height: ukuran, borderRadius: ukuran * 0.22 }}
      accessibilityLabel="ApaKabaR"
    />
  )
}

type Varian = 'terang' | 'putih' | 'gelap'
/**
 * Warna per latar: gelap = di atas latar putih; terang = di atas header berwarna; putih = di atas header emas admin.
 * Huruf tengah: tangkai atas (b, "Kabar") sewarna K, tangkai bawah (p, "Apa") sewarna huruf a.
 */
const WARNA: Record<Varian, { k: string; tengah: string; atas: string; bawah: string; r: string; halo?: string }> = {
  gelap: { k: '#164A8A', tengah: '#1AA3EC', atas: '#164A8A', bawah: '#1AA3EC', r: '#D32F2F' },
  terang: { k: '#FFFFFF', tengah: '#6FD0FF', atas: '#FFFFFF', bawah: '#6FD0FF', r: '#E53935', halo: '#FFFFFF' },
  putih: { k: '#FFFFFF', tengah: '#FFF1C7', atas: '#FFFFFF', bawah: '#FFF1C7', r: '#E53935', halo: '#FFFFFF' },
}
const T = 13 // tebal goresan

/** Bagian huruf: poligon terisi, cincin (mangkuk huruf b/p), atau jalur bergaris (huruf a, lengkung R). */
type Bagian = { poli: string } | { cincin: [number, number] } | { jalur: string; tebal: number }
const K: Bagian[] = [
  { poli: '9,22 22,22 22,84 9,84' },
  { poli: '22,52 44,22 60,22 22,72' },
  { poli: '33,57 43,45 64,84 48,84' },
]
const A: Bagian[] = [
  { jalur: 'M69 52C73 47.5 78 46 83.5 46C90 46 94 49.5 94 56V84', tebal: 11 },
  { jalur: 'M94 61H82C74.5 61 69.5 64.5 69.5 69.5C69.5 74.5 73.5 78 79.5 78C86 78 91 75 94 70', tebal: 11 },
  { jalur: 'M161.5 52C165.5 47.5 170.5 46 176 46C182.5 46 186.5 49.5 186.5 56V84', tebal: 11 },
  { jalur: 'M186.5 61H174.5C167 61 162 64.5 162 69.5C162 74.5 166 78 172 78C178.5 78 183.5 75 186.5 70', tebal: 11 },
]
const TENGAH_BADAN: Bagian[] = [
  { poli: '106.5,40 119.5,40 119.5,84 106.5,84' },
  { cincin: [128.5, 62] },
]
const TENGAH_ATAS: Bagian[] = [
  { poli: '106.5,4 119.5,4 119.5,40 106.5,40' },
]
const TENGAH_BAWAH: Bagian[] = [
  { poli: '106.5,84 119.5,84 119.5,108 106.5,108' },
]
const R: Bagian[] = [
  { poli: '199.5,22 212.5,22 212.5,84 199.5,84' },
  { jalur: 'M206 28.5H221A16.5 16.5 0 0 1 221 61.5H206', tebal: 13 },
  { poli: '213,62 228,62 245,84 229,84' },
]

function Gambar({ bagian, warna, tambah = 0 }: { bagian: Bagian[]; warna: string; tambah?: number }) {
  return (
    <>
      {bagian.map((b, i) =>
        'poli' in b ? <Polygon key={i} points={b.poli} fill={warna} {...(tambah ? { stroke: warna, strokeWidth: tambah, strokeLinejoin: 'round' as const } : {})} />
          : 'cincin' in b ? <Circle key={i} cx={b.cincin[0]} cy={b.cincin[1]} r={15.5} fill="none" stroke={warna} strokeWidth={T + tambah} />
            : <Path key={i} d={b.jalur} fill="none" stroke={warna} strokeWidth={b.tebal + tambah} />)}
    </>
  )
}

/**
 * Wordmark "KabaR": huruf tengah bertangkai ke atas dan ke bawah sehingga terbaca "Apa" sekaligus "Kabar".
 * K biru tua, "a" biru langit, tangkai atas biru tua, tangkai bawah biru langit, R merah. Di atas header berwarna R diberi
 * tepi putih agar tetap terbaca (termasuk tema Natal yang headernya merah). Jarak antarhuruf disamakan (±7 satuan). Vektor, rasio ±2,2:1.
 */
export function Wordmark({ tinggi = 30, varian = 'terang' }: { tinggi?: number; varian?: Varian }) {
  const w = WARNA[varian]
  return (
    <Svg width={tinggi * 2.2} height={tinggi} viewBox="6 1 242 110" accessibilityLabel="ApaKabaR">
      <Gambar bagian={K} warna={w.k} />
      <Gambar bagian={A} warna={w.tengah} />
      <Gambar bagian={TENGAH_BADAN} warna={w.tengah} />
      <Gambar bagian={TENGAH_ATAS} warna={w.atas} />
      <Gambar bagian={TENGAH_BAWAH} warna={w.bawah} />
      {w.halo ? <Gambar bagian={R} warna={w.halo} tambah={5} /> : null}
      <Gambar bagian={R} warna={w.r} />
    </Svg>
  )
}
