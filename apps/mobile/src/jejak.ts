import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import Signal from '../modules/signal-protocol/src'
import { adalahFoto, type Lampiran } from './konten'
import { catatJejak, labelJejak } from './server'

/**
 * Penanda kebocoran dokumen.
 *
 * Isi lampiran terenkripsi ujung ke ujung, jadi penandaan dilakukan di HP penerima: setiap kali berkas dikeluarkan
 * dari aplikasi (Unduh / Buka dengan aplikasi lain), gateway mencatat siapa, berkas mana, dan kapan, lalu memberi
 * kode pelacak unik. Kode + nama + nomor penerima ditanam di salinan berkasnya:
 *  - foto: tanda air miring berulang + pita bawah (dibuat native),
 *  - PDF: kaki halaman + tanda air miring di setiap halaman + metadata (pdf-lib),
 *  - berkas lain (video, Word, Excel, …): hanya dicatat (penanda menyusul di tahap 2).
 * Tanpa koneksi, berkas tidak bisa dikeluarkan — agar setiap salinan yang beredar pasti tercatat.
 */

let labelTersimpan: string | null = null
/** Teks tanda air di penampil: "Nama · 0812…". */
export async function labelSaya() {
  if (labelTersimpan) return labelTersimpan
  labelTersimpan = (await labelJejak()).label
  return labelTersimpan
}

export const adalahPdf = (l: Lampiran) => /pdf/i.test(l.m) || /\.pdf$/i.test(l.n)

/** Font standar PDF hanya memuat huruf Latin dasar: huruf beraksen diubah ke bentuk dasarnya. */
const latinDasar = (t: string) => t.replace(/·/g, '-').normalize('NFKD').replace(/[^\x20-\x7E]/g, '')

export type SalinanBertanda = { uri: string; nama: string; mime: string; kode: string; ditandai: boolean }

async function tandaiPdf(uri: string, l: Lampiran, label: string, kode: string) {
  let doc: PDFDocument
  try {
    doc = await PDFDocument.load(await Signal.bacaBase64(uri), { updateMetadata: false })
  } catch {
    throw new Error('PDF ini terkunci atau rusak sehingga tidak dapat diberi penanda, jadi tidak bisa dikeluarkan dari aplikasi. Dokumen tetap bisa dibaca di ApaKabaR.')
  }
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const tebal = await doc.embedFont(StandardFonts.HelveticaBold)
  const teks = latinDasar(label)
  for (const hal of doc.getPages()) {
    const { width, height } = hal.getSize()
    // kaki halaman: terbaca jelas
    let uk = 7.5
    while (font.widthOfTextAtSize(teks, uk) > width - 24 && uk > 4) uk -= 0.5
    hal.drawRectangle({ x: 0, y: 0, width, height: uk + 8, color: rgb(1, 1, 1), opacity: 0.9 })
    hal.drawText(teks, { x: 12, y: 4.5, size: uk, font, color: rgb(0.2, 0.2, 0.2) })
    // tanda air miring samar, tiga baris — ukuran dan letak dihitung agar seluruh teks (termasuk kode di ujungnya)
    // tetap berada di dalam halaman, tidak terpotong tepi kanan/atas
    const cos = Math.cos(Math.PI / 6), sin = Math.sin(Math.PI / 6)
    const tepi = Math.min(width, height) * 0.05
    let besar = Math.min(width, height) / 30
    while (besar > 6 && (tebal.widthOfTextAtSize(teks, besar) * cos > width - 2 * tepi || tebal.widthOfTextAtSize(teks, besar) * sin > height * 0.6)) besar -= 0.5
    const naik = tebal.widthOfTextAtSize(teks, besar) * sin
    const ruang = Math.max(0, height - naik - 2 * tepi - (uk + 8))
    for (const posisi of [0.1, 0.5, 0.9]) {
      hal.drawText(teks, { x: tepi, y: uk + 8 + tepi + ruang * posisi, size: besar, font: tebal, color: rgb(0.45, 0.45, 0.45), opacity: 0.16, rotate: degrees(30) })
    }
  }
  doc.setSubject(teks)
  doc.setKeywords([`apakabar-jejak:${kode}`])
  doc.setProducer('ApaKabaR HKBP')
  const jalur = await Signal.tulisBase64(await doc.saveAsBase64(), l.n)
  return `file://${jalur}`
}

/**
 * Menyiapkan salinan berkas untuk dikeluarkan dari aplikasi: dicatat di gateway (wajib berhasil), lalu ditandai.
 * Melempar Error berpesan jelas bila tidak bisa (luring, PDF terkunci, gagal menandai).
 */
export async function siapkanSalinan(l: Lampiran, uri: string, jenis: 'UNDUH' | 'BAGIKAN'): Promise<SalinanBertanda> {
  const pdf = adalahPdf(l)
  const foto = adalahFoto(l)
  let catatan: { kode: string; label: string }
  try {
    catatan = await catatJejak({ berkasId: l.id, namaBerkas: l.n, mime: l.m, jenis, ditandai: pdf || foto })
  } catch {
    throw new Error('Perlu koneksi internet. Setiap berkas yang dikeluarkan dari ApaKabaR dicatat dan diberi penanda nama Anda.')
  }
  if (foto) {
    const p = await Signal.tandaiGambar(uri, catatan.label).catch(() => null)
    if (!p) throw new Error('Foto gagal diberi penanda, jadi belum bisa dikeluarkan dari aplikasi. Coba lagi.')
    return { uri: `file://${p}`, nama: l.n.replace(/\.[^.]+$/, '') + '.jpg', mime: 'image/jpeg', kode: catatan.kode, ditandai: true }
  }
  if (pdf) return { uri: await tandaiPdf(uri, l, catatan.label, catatan.kode), nama: l.n, mime: 'application/pdf', kode: catatan.kode, ditandai: true }
  return { uri, nama: l.n, mime: l.m, kode: catatan.kode, ditandai: false }
}
