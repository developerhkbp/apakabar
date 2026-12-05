import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common'
import { IsBoolean, IsIn, IsString, Matches, MaxLength } from 'class-validator'
import { JwtAuthGuard, Pengguna, PenggunaIni } from '../auth/jwt-auth.guard'
import { JejakService } from './jejak.service'

class CatatJejakDto {
  @IsString() @Matches(/^[A-Za-z0-9-]{8,64}$/, { message: 'Id berkas tidak sah' })
  berkasId!: string

  @IsString() @MaxLength(300)
  namaBerkas!: string

  @IsString() @MaxLength(120)
  mime!: string

  @IsIn(['UNDUH', 'BAGIKAN'])
  jenis!: 'UNDUH' | 'BAGIKAN'

  @IsBoolean()
  ditandai!: boolean
}

@Controller('jejak')
@UseGuards(JwtAuthGuard)
export class JejakController {
  constructor(private readonly jejak: JejakService) {}

  /** Teks tanda air penampil (nama · nomor HP). */
  @Get('label')
  label(@PenggunaIni() p: Pengguna) {
    return this.jejak.label(p)
  }

  /** Dicatat sebelum berkas keluar dari aplikasi; mengembalikan kode pelacak dan teks penanda. */
  @Post()
  catat(@PenggunaIni() p: Pengguna, @Body() d: CatatJejakDto) {
    return this.jejak.catat(p, d)
  }

  /** Lacak kebocoran (admin utama): cari kode, nama berkas, nama orang, atau nomor. */
  @Get('lacak')
  cari(@PenggunaIni() p: Pengguna, @Query('q') q?: string) {
    return this.jejak.cari(p, q)
  }

  /** Lacak kebocoran (admin utama): semua yang mengunduh/membagikan satu berkas. */
  @Get('lacak/berkas/:berkasId')
  perBerkas(@PenggunaIni() p: Pengguna, @Param('berkasId') berkasId: string) {
    return this.jejak.perBerkas(p, berkasId)
  }
}
