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
  { jalur: 'M74 52 C78 47.5 83 46 88.5 46 C95 46 99 49.5 99 56 V84', tebal: 11 },
  { jalur: 'M99 61 H87 C79.5 61 74.5 64.5 74.5 69.5 C74.5 74.5 78.5 78 84.5 78 C91 78 96 75 99 70', tebal: 11 },
  { jalur: 'M168.5 52 C172.5 47.5 177.5 46 183.0 46 C189.5 46 193.5 49.5 193.5 56 V84', tebal: 11 },
  { jalur: 'M193.5 61 H181.5 C174.0 61 169.0 64.5 169.0 69.5 C169.0 74.5 173.0 78 179.0 78 C185.5 78 190.5 75 193.5 70', tebal: 11 },
]
const TENGAH_BADAN: Bagian[] = [
  { poli: '114.5,40 127.5,40 127.5,84 114.5,84' },
  { cincin: [136.5, 62] },
]
const TENGAH_ATAS: Bagian[] = [
  { poli: '114.5,4 127.5,4 127.5,40 114.5,40' },
]
const TENGAH_BAWAH: Bagian[] = [
  { poli: '114.5,84 127.5,84 127.5,108 114.5,108' },
]
const R: Bagian[] = [
  { poli: '208.5,22 221.5,22 221.5,84 208.5,84' },
  { jalur: 'M215 28.5 H230 A16.5 16.5 0 0 1 230 61.5 H215', tebal: 13 },
  { poli: '222,62 237,62 254,84 238,84' },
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
 * tepi putih agar tetap terbaca (termasuk tema Natal yang headernya merah). Vektor, rasio ±2,3:1.
 */
export function Wordmark({ tinggi = 30, varian = 'terang' }: { tinggi?: number; varian?: Varian }) {
  const w = WARNA[varian]
  return (
    <Svg width={tinggi * 2.3} height={tinggi} viewBox="6 1 253 110" accessibilityLabel="ApaKabaR">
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
