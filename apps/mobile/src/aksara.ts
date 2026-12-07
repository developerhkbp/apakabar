/**
 * Aksara Batak Toba (Unicode U+1BC0–U+1BFF).
 * - keBatak: ketik huruf Latin → aksara (dipakai saat mode aksara di kolom pesan menyala)
 * - keLatin: aksara → bacaan Latin (diperlihatkan saat pesan diusap lalu "Latin" diketuk)
 * Teks dikirim sebagai Unicode biasa, jadi tetap terenkripsi ujung ke ujung seperti pesan lain.
 * Font Noto Sans Batak dibawa aplikasi karena banyak HP (terutama iPhone) tidak punya font aksara Batak.
 */

export const FONT_BATAK = 'NotoSansBatak'

const RENTANG = /[ᯀ-᯿]/
export const adaAksara = (t: string) => RENTANG.test(t)

// Induk huruf (ina ni surat) ragam Toba
const INDUK: Record<string, string> = {
  // ka ditulis dengan huruf tersendiri (ᯄ) agar tidak tertukar dengan ha (ᯂ) saat dibaca kembali ke Latin
  h: 'ᯂ', k: 'ᯄ', q: 'ᯄ',
  b: 'ᯅ',
  p: 'ᯇ', f: 'ᯇ', v: 'ᯇ',
  n: 'ᯉ',
  w: 'ᯋ',
  g: 'ᯎ',
  j: 'ᯐ', z: 'ᯐ',
  d: 'ᯑ',
  r: 'ᯒ',
  m: 'ᯔ',
  t: 'ᯖ',
  s: 'ᯘ',
  y: 'ᯛ',
  ng: 'ᯝ',
  l: 'ᯞ',
  ny: 'ᯠ',
  c: 'ᯡ',
}
const HURUF_A = 'ᯀ'
const HURUF_I = 'ᯤ'
const HURUF_U = 'ᯥ'
// Anak ni surat (tanda vokal) ragam Toba
const TANDA: Record<string, string> = { e: 'ᯧ', i: 'ᯪ', o: 'ᯬ', u: 'ᯮ' }
const AMISARA = 'ᯰ' // -ng di akhir suku kata
const HAJORINGAN = 'ᯱ' // -h di akhir suku kata
const PANGOLAT = '᯲' // mematikan vokal

const VOKAL = new Set(['a', 'e', 'i', 'o', 'u'])

/** Baca satu konsonan (dwihuruf ng/ny didahulukan) di posisi i; null bila bukan konsonan yang dikenal. */
function konsonan(w: string, i: number): string | null {
  const dua = w.slice(i, i + 2)
  if (dua === 'ng' || dua === 'ny') return dua
  if (w[i] === 'x') return 'x'
  return INDUK[w[i]] ? w[i] : null
}

/** Satu kata huruf Latin (huruf kecil a–z saja) → aksara Batak Toba. */
function kataKeBatak(w: string): string {
  let hasil = ''
  let i = 0
  while (i < w.length) {
    const c = konsonan(w, i)
    if (c === 'x') { hasil += INDUK.k + PANGOLAT; w = w.slice(0, i) + 's' + w.slice(i + 1); continue } // x = ks
    const panjang = c ? c.length : 0
    const v = w[i + panjang]
    if (c && !VOKAL.has(v)) {
      // konsonan mati: -ng dan -h memakai tanda khusus bila mengakhiri suku kata
      hasil += c === 'ng' && hasil ? AMISARA : c === 'h' && hasil ? HAJORINGAN : INDUK[c] + PANGOLAT
      i += panjang
      continue
    }
    if (!c && !VOKAL.has(w[i])) { hasil += w[i]; i++; continue } // huruf lain dibiarkan
    // suku kata terbuka: konsonan + vokal, atau vokal saja
    const vokal = c ? v : w[i]
    if (c) hasil += INDUK[c] + (vokal === 'a' ? '' : TANDA[vokal])
    else hasil += vokal === 'i' ? HURUF_I : vokal === 'u' ? HURUF_U : HURUF_A + (vokal === 'a' ? '' : TANDA[vokal])
    i += panjang + 1
    // -ng / -h di akhir suku kata (tidak diikuti vokal) → amisara / hajoringan
    if (w.slice(i, i + 2) === 'ng' && !VOKAL.has(w[i + 2])) { hasil += AMISARA; i += 2 }
    else if (w[i] === 'h' && !VOKAL.has(w[i + 1])) { hasil += HAJORINGAN; i += 1 }
  }
  return hasil
}

/** Teks Latin → aksara Batak. Angka, tanda baca, dan kata berangka dibiarkan apa adanya. */
export function keBatak(teks: string): string {
  // kata berangka dan singkatan berhuruf kapital (HKBP, WA) dibiarkan Latin
  return teks.replace(/[A-Za-z0-9]+/g, kata => (/\d/.test(kata) || (kata.length > 1 && kata === kata.toUpperCase()) ? kata : kataKeBatak(kata.toLowerCase())))
}

const LATIN_INDUK: Record<string, string> = {
  'ᯀ': '', 'ᯁ': '',
  'ᯂ': 'h', 'ᯃ': 'h', 'ᯄ': 'k',
  'ᯅ': 'b', 'ᯆ': 'b',
  'ᯇ': 'p', 'ᯈ': 'p',
  'ᯉ': 'n', 'ᯊ': 'n',
  'ᯋ': 'w', 'ᯌ': 'w', 'ᯍ': 'w',
  'ᯎ': 'g', 'ᯏ': 'g',
  'ᯐ': 'j',
  'ᯑ': 'd',
  'ᯒ': 'r', 'ᯓ': 'r',
  'ᯔ': 'm', 'ᯕ': 'm',
  'ᯖ': 't', 'ᯗ': 't',
  'ᯘ': 's', 'ᯙ': 's', 'ᯚ': 's',
  'ᯛ': 'y', 'ᯜ': 'y',
  'ᯝ': 'ng',
  'ᯞ': 'l', 'ᯟ': 'l',
  'ᯠ': 'ny',
  'ᯡ': 'c',
  'ᯢ': 'nd',
  'ᯣ': 'mb',
}
const LATIN_TANDA: Record<string, string> = {
  'ᯧ': 'e', 'ᯨ': 'e', 'ᯩ': 'e',
  'ᯪ': 'i', 'ᯫ': 'i',
  'ᯬ': 'o', 'ᯭ': 'o',
  'ᯮ': 'u', 'ᯯ': 'u',
}

/** Aksara Batak → bacaan Latin (huruf kecil). Karakter di luar aksara Batak dibiarkan. */
export function keLatin(teks: string): string {
  let hasil = ''
  const t = [...teks]
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]
    if (ch === 'ᯤ') { hasil += 'i'; continue }
    if (ch === 'ᯥ') { hasil += 'u'; continue }
    if (ch === AMISARA) { hasil += 'ng'; continue }
    if (ch === HAJORINGAN) { hasil += 'h'; continue }
    if (ch === PANGOLAT || ch === '᯳' || ch === '᯦') continue
    if (ch in LATIN_INDUK) {
      const berikut = t[i + 1]
      let vokal = 'a'
      if (berikut && berikut in LATIN_TANDA) { vokal = LATIN_TANDA[berikut]; i++ }
      else if (berikut === PANGOLAT || berikut === '᯳') { vokal = ''; i++ }
      // ha yang dimatikan dibaca k (tulisan lama sebelum ka punya huruf sendiri: anak, bapak)
      hasil += (ch === 'ᯂ' && vokal === '' ? 'k' : LATIN_INDUK[ch]) + vokal
      continue
    }
    if (ch === '᯼' || ch === '᯽') { hasil += '.'; continue } // bindu (tanda baca)
    hasil += ch
  }
  return hasil
}
