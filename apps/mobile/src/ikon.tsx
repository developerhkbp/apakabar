import Svg, { Circle, Path, Rect } from 'react-native-svg'

/**
 * Ikon garis (24×24, ujung membulat) untuk bilah alat percakapan. Digambar sendiri dengan react-native-svg agar
 * seragam ketebalannya dan tajam di semua kepadatan layar.
 */
type P = { warna?: string; ukuran?: number; tebal?: number }
const dasar = (warna: string, tebal: number) => ({ stroke: warna, strokeWidth: tebal, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' })

export function IkonMik({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  const g = dasar(warna, tebal)
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Rect x={9} y={2.5} width={6} height={11.5} rx={3} {...g} fill={warna} />
      <Path d="M5.5 11a6.5 6.5 0 0 0 13 0" {...g} />
      <Path d="M12 17.5V21M9 21h6" {...g} />
    </Svg>
  )
}

export function IkonKamera({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  const g = dasar(warna, tebal)
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Path d="M3.5 8.5A2.5 2.5 0 0 1 6 6h1.6l1.4-2.2h6L16.4 6H18a2.5 2.5 0 0 1 2.5 2.5v8.5a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 17z" {...g} />
      <Circle cx={12} cy={12.6} r={3.6} {...g} />
    </Svg>
  )
}

export function IkonKlip({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Path d="M20.5 11.2l-8.1 8.1a5.2 5.2 0 0 1-7.4-7.4l8.4-8.4a3.5 3.5 0 0 1 4.9 4.9l-8.4 8.4a1.8 1.8 0 0 1-2.5-2.5l7.7-7.7" {...dasar(warna, tebal)} />
    </Svg>
  )
}

export function IkonSenyum({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  const g = dasar(warna, tebal)
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={9} {...g} />
      <Path d="M8.2 14.2c.9 1.5 2.2 2.3 3.8 2.3s2.9-.8 3.8-2.3" {...g} />
      <Circle cx={9} cy={9.8} r={1.25} fill={warna} />
      <Circle cx={15} cy={9.8} r={1.25} fill={warna} />
    </Svg>
  )
}

export function IkonPapanKetik({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  const g = dasar(warna, tebal)
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Rect x={2.5} y={5.5} width={19} height={13} rx={2.6} {...g} />
      <Path d="M6.5 9.5h.01M10 9.5h.01M13.5 9.5h.01M17 9.5h.01M8 14.5h8" {...g} strokeWidth={tebal + 0.3} />
    </Svg>
  )
}

/** Pesawat kertas untuk tombol kirim. */
export function IkonKirim({ warna = '#fff', ukuran = 22, dasar = '#1976D2' }: P & { dasar?: string }) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Path d="M3.4 10.6L20.2 3.5c.6-.25 1.2.35.95.95l-7.1 16.8c-.3.7-1.3.62-1.5-.12l-1.7-6.1-6.1-1.7c-.74-.2-.82-1.2-.12-1.5z" fill={warna} />
      <Path d="M10.9 13.1l3.9-3.9" stroke={dasar} strokeOpacity={0.55} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  )
}

export function IkonCentang({ warna = '#fff', ukuran = 22, tebal = 2.6 }: P) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Path d="M5 12.5l4.5 4.5L19 7.5" {...dasar(warna, tebal)} />
    </Svg>
  )
}

/** Dua orang: penanda percakapan grup. */
export function IkonGrup({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  const g = dasar(warna, tebal)
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Circle cx={9} cy={8} r={3.6} {...g} />
      <Path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" {...g} />
      <Path d="M15.5 4.6a3.6 3.6 0 0 1 0 6.8M18 14.4c2.1.8 3.5 2.8 3.5 5.6" {...g} />
    </Svg>
  )
}

/** Mata tertutup bergaris: mode senyap (isi tersembunyi sampai dibuka). */
export function IkonSenyap({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  const g = dasar(warna, tebal)
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Path d="M3 12s3.4-6 9-6c1.6 0 3 .5 4.2 1.2M21 12s-3.4 6-9 6c-1.6 0-3-.5-4.2-1.2" {...g} />
      <Path d="M9.9 14.1a3 3 0 0 1 4.2-4.2" {...g} />
      <Path d="M4 20L20 4" {...g} />
    </Svg>
  )
}

/** Silang untuk tombol tutup. */
export function IkonTutup({ warna = '#fff', ukuran = 22, tebal = 2.4 }: P) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Path d="M6 6l12 12M18 6L6 18" {...dasar(warna, tebal)} />
    </Svg>
  )
}

/** Palet cat untuk memilih warna latar. */
export function IkonPalet({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Path d="M12 21.5a9.5 9.5 0 1 1 9.5-9.5c0 2.1-1.7 3.4-3.8 3.4h-1.5a1.8 1.8 0 0 0-1.3 3.05 1.8 1.8 0 0 1-1.3 3.05H12z" {...dasar(warna, tebal)} />
      <Circle cx={7.5} cy={11.5} r={1.4} fill={warna} />
      <Circle cx={9.5} cy={7} r={1.4} fill={warna} />
      <Circle cx={14.5} cy={7} r={1.4} fill={warna} />
      <Circle cx={17.2} cy={11} r={1.4} fill={warna} />
    </Svg>
  )
}

/** Rantai untuk tautan. */
export function IkonTautan({ warna = '#fff', ukuran = 22, tebal = 2.2 }: P) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Path d="M10 13.5a4.5 4.5 0 0 0 6.8.5l2.7-2.7a4.5 4.5 0 0 0-6.4-6.4l-1.5 1.5" {...dasar(warna, tebal)} />
      <Path d="M14 10.5a4.5 4.5 0 0 0-6.8-.5l-2.7 2.7a4.5 4.5 0 0 0 6.4 6.4l1.5-1.5" {...dasar(warna, tebal)} />
    </Svg>
  )
}

/** Tempat sampah untuk hapus. */
export function IkonSampah({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Path d="M4 7h16M9.5 7V4.8c0-.45.35-.8.8-.8h3.4c.45 0 .8.35.8.8V7M6.5 7l.9 12.2c.05.7.6 1.3 1.35 1.3h6.5c.75 0 1.3-.6 1.35-1.3L17.5 7M10 11v6M14 11v6" {...dasar(warna, tebal)} />
    </Svg>
  )
}

/** Pengeras suara dengan gelombang: ikon tab Boaboa. */
export function IkonBoaboa({ warna = '#fff', ukuran = 24, tebal = 2 }: P) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Path d="M3.5 10.2v3.6c0 .6.5 1.1 1.1 1.1H7l7.2 4.3c.4.2.8 0 .8-.4V5.2c0-.4-.4-.6-.8-.4L7 9.1H4.6c-.6 0-1.1.5-1.1 1.1z" {...dasar(warna, tebal)} />
      <Path d="M7.6 15.2l1.3 4.1M18.2 9.6a3.6 3.6 0 0 1 0 4.8M20.6 7.2a7 7 0 0 1 0 9.6" {...dasar(warna, tebal)} />
    </Svg>
  )
}

/** Orang dengan tanda tambah: menambah anggota. */
export function IkonTambahOrang({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  const g = dasar(warna, tebal)
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Circle cx={9.5} cy={8} r={3.8} {...g} />
      <Path d="M2.5 20c0-3.7 3.1-6.2 7-6.2 1.6 0 3 .4 4.2 1.1M18.5 13v7M15 16.5h7" {...g} />
    </Svg>
  )
}

/** Pensil: mengubah nama. */
export function IkonPensil({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Path d="M4 20l1-4.2L15.6 5.2a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.2 19 4 20zM13.8 7l3.2 3.2" {...dasar(warna, tebal)} />
    </Svg>
  )
}

/** Bingkai foto bergunung: media dan dokumen. */
export function IkonGaleri({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  const g = dasar(warna, tebal)
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Rect x={3.5} y={4.5} width={17} height={15} rx={3} {...g} />
      <Circle cx={9} cy={9.6} r={1.6} {...g} />
      <Path d="M4 17l4.6-4.4 3.4 3 3-2.6 5 4.2" {...g} />
    </Svg>
  )
}

/** Pintu dengan panah keluar: meninggalkan grup. */
export function IkonKeluar({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10M15 8l4 4-4 4M19 12H9.5" {...dasar(warna, tebal)} />
    </Svg>
  )
}

/** Gembok: enkripsi ujung ke ujung. */
export function IkonGembok({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  const g = dasar(warna, tebal)
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Rect x={5} y={10.5} width={14} height={10} rx={2.5} {...g} />
      <Path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" {...g} />
    </Svg>
  )
}

/** Kaca pembesar: mencari. */
export function IkonCari({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Circle cx={10.5} cy={10.5} r={6} {...dasar(warna, tebal)} />
      <Path d="M15 15l5 5" {...dasar(warna, tebal)} />
    </Svg>
  )
}

/** Widget layar utama: satu ubin lebar dan dua ubin kecil. */
export function IkonWidget({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Rect x={3} y={3} width={18} height={8} rx={2.5} {...dasar(warna, tebal)} />
      <Rect x={3} y={14} width={7.5} height={7} rx={2.2} {...dasar(warna, tebal)} />
      <Rect x={13.5} y={14} width={7.5} height={7} rx={2.2} {...dasar(warna, tebal)} />
    </Svg>
  )
}

/** Bintang garis: pesan berbintang. */
export function IkonBintang({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" {...dasar(warna, tebal)} />
    </Svg>
  )
}

/** Tanda @: username untuk disebut di grup. */
export function IkonAt({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  const g = dasar(warna, tebal)
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={3.8} {...g} />
      <Path d="M15.8 8.2v4.6a2.8 2.8 0 0 0 5.6 0V12a9.4 9.4 0 1 0-3.7 7.5" {...g} />
    </Svg>
  )
}

/** Tiga penggeser: pengaturan. */
export function IkonPengaturan({ warna = '#fff', ukuran = 22, tebal = 2 }: P) {
  const g = dasar(warna, tebal)
  return (
    <Svg width={ukuran} height={ukuran} viewBox="0 0 24 24">
      <Path d="M4 6.5h9M17.5 6.5H20M4 12h3M11.5 12H20M4 17.5h11M19.5 17.5H20" {...g} />
      <Circle cx={15.2} cy={6.5} r={2.2} {...g} />
      <Circle cx={9.2} cy={12} r={2.2} {...g} />
      <Circle cx={17.2} cy={17.5} r={2.2} {...g} />
    </Svg>
  )
}
