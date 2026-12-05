import { Body, Controller, ForbiddenException, HttpCode, Post, Put, UseGuards } from '@nestjs/common'
import { ArrayMaxSize, IsArray, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator'
import { PrismaService } from '../prisma/prisma.service'
import { JwtAuthGuard, Pengguna, PenggunaIni } from '../auth/jwt-auth.guard'
import { PushService } from './push.service'

class TokenPushDto {
  @IsString({ message: 'Token tidak valid' }) @MinLength(20, { message: 'Token tidak valid' }) @MaxLength(512, { message: 'Token tidak valid' })
  token: string
}

class FiturDto {
  @IsArray({ message: 'Daftar fitur tidak valid' }) @ArrayMaxSize(20, { message: 'Daftar fitur terlalu panjang' })
  @Matches(/^[a-z0-9-]{1,24}$/, { each: true, message: 'Nama fitur tidak valid' })
  fitur: string[]
}

class DukungDto {
  @Matches(/^[a-z0-9-]{1,24}$/, { message: 'Nama fitur tidak valid' })
  fitur: string

  @IsOptional() @IsString() @MaxLength(64)
  anggotaId?: string

  @IsOptional() @IsString() @MaxLength(64)
  grupId?: string
}

@Controller('perangkat')
@UseGuards(JwtAuthGuard)
export class PushController {
  constructor(private readonly push: PushService, private readonly prisma: PrismaService) {}

  /** Perangkat mendaftarkan token FCM-nya (dipanggil setiap aplikasi tersambung, token bisa berganti). */
  @Put('push')
  @HttpCode(200)
  async daftar(@PenggunaIni() saya: Pengguna, @Body() dto: TokenPushDto) {
    await this.push.daftarkan(saya.id, dto.token)
    return { ok: true }
  }

  /** Aplikasi melaporkan kemampuannya setiap tersambung. Aplikasi versi lama tidak memanggil ini → dianggap tidak mendukung. */
  @Put('fitur')
  @HttpCode(200)
  async fitur(@PenggunaIni() saya: Pengguna, @Body() dto: FiturDto) {
    await this.prisma.perangkat.updateMany({ where: { anggotaId: saya.id }, data: { fitur: [...new Set(dto.fitur)] } })
    return { ok: true }
  }

  /**
   * Peserta percakapan (lawan bicara atau anggota grup) yang aplikasinya BELUM mendukung suatu fitur.
   * Dipakai sebelum menyalakan/mengirim pesan senyap: aplikasi lama akan menampilkannya sebagai pesan biasa.
   */
  @Post('dukung')
  @HttpCode(200)
  async dukung(@PenggunaIni() saya: Pengguna, @Body() dto: DukungDto) {
    let ids: string[] = []
    if (dto.grupId) {
      const k = await this.prisma.anggotaGrup.findUnique({ where: { grupId_anggotaId: { grupId: dto.grupId, anggotaId: saya.id } }, select: { anggotaId: true } })
      if (!k) throw new ForbiddenException('Anda bukan anggota grup ini')
      ids = (await this.prisma.anggotaGrup.findMany({ where: { grupId: dto.grupId, anggotaId: { not: saya.id } }, select: { anggotaId: true } })).map((x) => x.anggotaId)
    } else if (dto.anggotaId) {
      ids = [dto.anggotaId]
    }
    if (!ids.length) return { belum: [] }
    const belum = await this.prisma.anggota.findMany({
      where: { id: { in: ids }, OR: [{ perangkat: null }, { perangkat: { NOT: { fitur: { has: dto.fitur } } } }] },
      select: { id: true, nama: true },
      orderBy: { nama: 'asc' },
      take: 50,
    })
    const jumlah = belum.length < 50 ? belum.length : await this.prisma.anggota.count({ where: { id: { in: ids }, OR: [{ perangkat: null }, { perangkat: { NOT: { fitur: { has: dto.fitur } } } }] } })
    return { belum, jumlah }
  }
}
