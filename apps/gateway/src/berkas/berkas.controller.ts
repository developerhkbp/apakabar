import { BadRequestException, Body, Controller, ForbiddenException, Get, HttpCode, NotFoundException, Param, PayloadTooLargeException, Post, Req, Res, UseGuards } from '@nestjs/common'
import { IsInt, Max, Min } from 'class-validator'
import type { Request, Response } from 'express'
import { randomUUID } from 'crypto'
import { JwtAuthGuard, Pengguna, PenggunaIni } from '../auth/jwt-auth.guard'
import { PrismaService } from '../prisma/prisma.service'
import { BerkasService, MAKS_BERKAS } from './berkas.service'

/** Masa simpan paling lama dokumen senyap di server. */
const MASA_SENYAP_MS = 3 * 24 * 3600_000

class SenyapDto {
  @IsInt({ message: 'Jumlah penerima tidak valid' }) @Min(1, { message: 'Jumlah penerima tidak valid' }) @Max(5000, { message: 'Jumlah penerima tidak valid' })
  penerima: number
}

@Controller('berkas')
@UseGuards(JwtAuthGuard)
export class BerkasController {
  constructor(private readonly prisma: PrismaService, private readonly berkas: BerkasService) {}

  /** Unggah blob terenkripsi (badan permintaan mentah). Server tidak pernah melihat isi aslinya. */
  @Post()
  @HttpCode(201)
  async unggah(@PenggunaIni() p: Pengguna, @Req() req: Request) {
    const panjang = parseInt(req.headers['content-length'] ?? '0', 10)
    if (!panjang) throw new BadRequestException('Berkas kosong')
    if (panjang > MAKS_BERKAS) throw new PayloadTooLargeException('Berkas terlalu besar')
    const id = randomUUID()
    let total: number
    try {
      total = await this.berkas.simpan(id, req, MAKS_BERKAS)
    } catch (e) {
      if ((e as Error).message === 'melebihi-batas') throw new PayloadTooLargeException('Berkas terlalu besar')
      throw e
    }
    await this.prisma.berkas.create({ data: { id, pengunggah: p.id, ukuran: total, kedaluwarsa: new Date(Date.now() + this.berkas.masaSimpanMs) } })
    return { id, ukuran: total }
  }

  /**
   * Pengunggah menandai blob sebagai dokumen senyap (sesaat setelah mengunggah): masa simpan dipendekkan
   * menjadi paling lama 3 hari, dan blob dihapus begitu `penerima` orang (selain pengunggah) sudah mengunduhnya.
   */
  @Post(':id/senyap')
  @HttpCode(200)
  async tandaiSenyap(@PenggunaIni() p: Pengguna, @Param('id') id: string, @Body() dto: SenyapDto) {
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new NotFoundException('Berkas tidak ditemukan')
    const b = await this.prisma.berkas.findUnique({ where: { id }, select: { pengunggah: true, dibuatPada: true, kedaluwarsa: true } })
    if (!b) throw new NotFoundException('Berkas tidak ditemukan')
    if (b.pengunggah !== p.id) throw new ForbiddenException('Hanya pengunggah yang dapat menandai berkas ini')
    if (Date.now() - b.dibuatPada.getTime() > 30 * 60_000) throw new BadRequestException('Berkas sudah terlalu lama untuk ditandai senyap')
    const batas = new Date(Math.min(b.kedaluwarsa.getTime(), Date.now() + MASA_SENYAP_MS))
    await this.prisma.berkas.update({ where: { id }, data: { senyap: true, penerima: dto.penerima, kedaluwarsa: batas } })
    return { ok: true, kedaluwarsa: batas }
  }

  @Get(':id')
  async unduh(@PenggunaIni() p: Pengguna, @Param('id') id: string, @Res() res: Response) {
    if (!/^[0-9a-f-]{36}$/.test(id)) throw new NotFoundException('Berkas tidak ditemukan')
    const baris = await this.prisma.berkas.findUnique({ where: { id }, select: { id: true, kedaluwarsa: true, senyap: true, penerima: true, pengunggah: true, pengunduh: true } })
    if (!baris || baris.kedaluwarsa < new Date()) throw new NotFoundException('Berkas sudah tidak tersedia')
    const blob = await this.berkas.buka(id)
    if (!blob) throw new NotFoundException('Berkas sudah tidak tersedia')
    res.setHeader('Content-Type', 'application/octet-stream')
    res.setHeader('Content-Length', blob.ukuran)
    res.setHeader('Cache-Control', 'private, no-store')
    blob.aliran.on('error', () => res.destroy())
    if (baris.senyap && p.id !== baris.pengunggah) {
      // dokumen senyap: catat pengunduh; setelah semua penerima mendapatkannya, salinan di server dihapus
      res.on('finish', () => { this.catatPengunduhSenyap(id, p.id).catch(() => undefined) })
    }
    blob.aliran.pipe(res)
  }

  private async catatPengunduhSenyap(id: string, anggotaId: string) {
    const b = await this.prisma.berkas.findUnique({ where: { id }, select: { penerima: true, pengunduh: true } })
    if (!b) return
    const pengunduh = b.pengunduh.includes(anggotaId) ? b.pengunduh : [...b.pengunduh, anggotaId]
    if (b.penerima && pengunduh.length >= b.penerima) {
      await this.berkas.hapus(id)
      await this.prisma.berkas.deleteMany({ where: { id } })
      return
    }
    if (pengunduh !== b.pengunduh) await this.prisma.berkas.update({ where: { id }, data: { pengunduh } })
  }
}
