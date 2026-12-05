import { Body, Controller, Get, HttpCode, Param, Post, Put, UseGuards } from '@nestjs/common'
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator'
import { JwtAuthGuard, Pengguna, PenggunaIni } from '../auth/jwt-auth.guard'
import { fotoDariBase64 } from '../foto/foto'
import { KanalService } from './kanal.service'

class AturDto {
  @IsBoolean({ message: 'Nilai aktif wajib benar/salah' })
  aktif: boolean
}

class FotoDto {
  @IsOptional() @IsString() @MaxLength(100000)
  data?: string | null
}

@Controller('kanal')
@UseGuards(JwtAuthGuard)
export class KanalController {
  constructor(private readonly kanal: KanalService) {}

  @Get()
  daftar(@PenggunaIni() p: Pengguna) {
    return this.kanal.daftar(p)
  }

  @Get('saya')
  saya(@PenggunaIni() p: Pengguna) {
    return this.kanal.saya(p)
  }

  @Get(':id')
  detail(@PenggunaIni() p: Pengguna, @Param('id') id: string) {
    return this.kanal.detail(id, p)
  }

  @Post(':id/mulai')
  @HttpCode(200)
  mulai(@PenggunaIni() p: Pengguna, @Param('id') id: string) {
    return this.kanal.mulai(id, p)
  }

  @Get(':id/percakapan')
  percakapan(@PenggunaIni() p: Pengguna, @Param('id') id: string) {
    return this.kanal.percakapan(id, p)
  }

  @Put(':id/foto')
  ubahFoto(@PenggunaIni() p: Pengguna, @Param('id') id: string, @Body() d: FotoDto) {
    return this.kanal.ubahFoto(id, p, fotoDariBase64(d.data))
  }

  @Put(':id/petugas/:anggotaId')
  aturPetugas(@PenggunaIni() p: Pengguna, @Param('id') id: string, @Param('anggotaId') anggotaId: string, @Body() d: AturDto) {
    return this.kanal.aturPetugas(id, p, anggotaId, d.aktif)
  }

  @Put(':id/pimpinan/:anggotaId')
  aturPimpinan(@PenggunaIni() p: Pengguna, @Param('id') id: string, @Param('anggotaId') anggotaId: string, @Body() d: AturDto) {
    return this.kanal.aturPimpinan(id, p, anggotaId, d.aktif)
  }
}
