import { randomInt } from 'crypto'
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { Pengguna } from '../auth/jwt-auth.guard'
import { PrismaService } from '../prisma/prisma.service'

/** Huruf kode pelacak: tanpa huruf/angka yang mudah tertukar (0/O, 1/I/L) agar bisa dibaca dari foto layar. */
const HURUF_KODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

/** 62812xxxx → 0812xxxx (tampilan nomor di tanda air). */
export const nomorTampil = (n: string) => (n.startsWith('62') ? '0' + n.slice(2) : n)

const waktuWib = (d: Date) =>
  new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d).replace(/\./g, ':') + ' WIB'

const PILIH_JEJAK = {
  id: true, kode: true, berkasId: true, namaBerkas: true, mime: true, jenis: true, ditandai: true, dibuatPada: true,
  anggota: { select: { id: true, nama: true, nomorHp: true } },
} satisfies Prisma.JejakBerkasSelect

/**
 * Jejak berkas: setiap kali lampiran dikeluarkan dari aplikasi (unduh / bagikan), perangkat meminta kode pelacak
 * unik di sini, lalu menanamkan kode + nama + nomor penerima ke salinan berkasnya. Server hanya menyimpan catatan
 * (siapa, berkas mana, kapan) — isi berkas tetap terenkripsi ujung ke ujung dan tidak pernah terbaca server.
 */
@Injectable()
export class JejakService {
  constructor(private readonly prisma: PrismaService) {}

  private async identitas(p: Pengguna) {
    const a = await this.prisma.anggota.findUnique({ where: { id: p.id }, select: { nama: true, nomorHp: true } })
    if (!a) throw new NotFoundException('Anggota tidak ditemukan')
    return a
  }

  /** Teks tanda air untuk penampil di dalam aplikasi: nama dan nomor HP pembaca. */
  async label(p: Pengguna) {
    const a = await this.identitas(p)
    return { label: `${a.nama} · ${nomorTampil(a.nomorHp)}` }
  }

  private buatKode() {
    let s = ''
    for (let i = 0; i < 8; i++) s += HURUF_KODE[randomInt(HURUF_KODE.length)]
    return `${s.slice(0, 4)}-${s.slice(4)}`
  }

  /** Mencatat satu kali ekspor dan memberi kode pelacak + teks penanda untuk ditanam di salinan berkas. */
  async catat(p: Pengguna, d: { berkasId: string; namaBerkas: string; mime: string; jenis: 'UNDUH' | 'BAGIKAN'; ditandai: boolean }) {
    const a = await this.identitas(p)
    for (let coba = 0; coba < 5; coba++) {
      const kode = this.buatKode()
      try {
        const j = await this.prisma.jejakBerkas.create({
          data: { kode, anggotaId: p.id, berkasId: d.berkasId, namaBerkas: d.namaBerkas.slice(0, 200), mime: d.mime.slice(0, 120), jenis: d.jenis, ditandai: d.ditandai },
          select: { kode: true, dibuatPada: true },
        })
        return { kode: j.kode, label: `Salinan untuk ${a.nama} · ${nomorTampil(a.nomorHp)} · ${waktuWib(j.dibuatPada)} · ${j.kode}` }
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') continue // kode kembar, ulangi
        throw e
      }
    }
    throw new Error('Gagal membuat kode pelacak')
  }

  private pastikanAdminUtama(p: Pengguna) {
    if (p.peran !== 'ADMIN_UTAMA') throw new ForbiddenException('Hanya admin utama yang dapat melacak dokumen')
  }

  private bentuk(j: Prisma.JejakBerkasGetPayload<{ select: typeof PILIH_JEJAK }>) {
    return { ...j, anggota: { ...j.anggota, nomorHp: nomorTampil(j.anggota.nomorHp) } }
  }

  /**
   * Pelacakan (admin utama): `q` boleh kode pelacak (dengan/tanpa tanda hubung), nama berkas, nama orang, atau nomor HP.
   * Tanpa `q`: ekspor terbaru.
   */
  async cari(p: Pengguna, q?: string) {
    this.pastikanAdminUtama(p)
    const t = (q ?? '').trim()
    let where: Prisma.JejakBerkasWhereInput = {}
    if (t) {
      const kode = t.toUpperCase().replace(/[^A-Z0-9]/g, '')
      const nomor = t.replace(/\D/g, '')
      const atau: Prisma.JejakBerkasWhereInput[] = [
        { namaBerkas: { contains: t, mode: 'insensitive' } },
        { anggota: { nama: { contains: t, mode: 'insensitive' } } },
      ]
      if (kode.length === 8) atau.push({ kode: `${kode.slice(0, 4)}-${kode.slice(4)}` })
      if (nomor.length >= 6) atau.push({ anggota: { nomorHp: { contains: nomor.startsWith('0') ? nomor.slice(1) : nomor } } })
      where = { OR: atau }
    }
    const hasil = await this.prisma.jejakBerkas.findMany({ where, select: PILIH_JEJAK, orderBy: { dibuatPada: 'desc' }, take: 200 })
    return hasil.map(j => this.bentuk(j))
  }

  /** Semua orang yang pernah mengeluarkan berkas yang sama (satu lampiran dibagikan ke banyak penerima di grup). */
  async perBerkas(p: Pengguna, berkasId: string) {
    this.pastikanAdminUtama(p)
    const hasil = await this.prisma.jejakBerkas.findMany({ where: { berkasId }, select: PILIH_JEJAK, orderBy: { dibuatPada: 'desc' }, take: 500 })
    return hasil.map(j => this.bentuk(j))
  }
}
