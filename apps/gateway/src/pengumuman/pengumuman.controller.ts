import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, UseGuards } from '@nestjs/common'
import { IsArray, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator'
import { JwtAuthGuard, Pengguna, PenggunaIni } from '../auth/jwt-auth.guard'
import { Lampiran, PengumumanService, Sasaran } from './pengumuman.service'

class UbahDto {
  @IsString({ message: 'Judul wajib diisi' }) @MinLength(1, { message: 'Judul wajib diisi' }) @MaxLength(200, { message: 'Judul maksimal 200 karakter' })
  judul: string
  @IsOptional() @IsString() @MaxLength(50000, { message: 'Isi maksimal 50.000 karakter' })
  isi: string
  @IsOptional() @IsArray()
  lampiran: Lampiran[]
  @IsOptional() @IsObject()
  sasaran: Sasaran
}
class BuatDto extends UbahDto {
  @IsString({ message: 'Kanal wajib dipilih' })
  kanalId: string
}
class SasaranDto {
  @IsObject()
  sasaran: Sasaran
}
class TolakDto {
  @IsOptional() @IsString() @MaxLength(1000)
  catatan: string
}

@Controller('pengumuman')
@UseGuards(JwtAuthGuard)
export class PengumumanController {
  constructor(private readonly svc: PengumumanService) {}

  @Get()
  beranda(@PenggunaIni() p: Pengguna, @Query('sebelum') sebelum?: string) {
    return this.svc.beranda(p, sebelum)
  }

  @Get('kelola')
  kelola(@PenggunaIni() p: Pengguna) {
    return this.svc.kelola(p)
  }

  @Get('pilihan-sasaran')
  pilihan() {
    return this.svc.pilihanSasaran()
  }

  @Post('hitung-penerima')
  @HttpCode(200)
  hitung(@Body() d: SasaranDto) {
    return this.svc.hitungPenerima(d.sasaran)
  }

  @Post('pratinjau-penerima')
  @HttpCode(200)
  pratinjau(@Body() d: SasaranDto) {
    return this.svc.pratinjauPenerima(d.sasaran)
  }

  @Get(':id')
  detail(@PenggunaIni() p: Pengguna, @Param('id') id: string) {
    return this.svc.detail(id, p)
  }

  @Post()
  buat(@PenggunaIni() p: Pengguna, @Body() d: BuatDto) {
    return this.svc.buat(p, d)
  }

  @Put(':id')
  ubah(@PenggunaIni() p: Pengguna, @Param('id') id: string, @Body() d: UbahDto) {
    return this.svc.ubah(id, p, d)
  }

  @Post(':id/ajukan')
  @HttpCode(200)
  ajukan(@PenggunaIni() p: Pengguna, @Param('id') id: string) {
    return this.svc.ajukan(id, p)
  }

  @Post(':id/tarik')
  @HttpCode(200)
  tarik(@PenggunaIni() p: Pengguna, @Param('id') id: string) {
    return this.svc.tarik(id, p)
  }

  @Post(':id/tolak')
  @HttpCode(200)
  tolak(@PenggunaIni() p: Pengguna, @Param('id') id: string, @Body() d: TolakDto) {
    return this.svc.tolak(id, p, d.catatan)
  }

  @Post(':id/rilis')
  @HttpCode(200)
  rilis(@PenggunaIni() p: Pengguna, @Param('id') id: string) {
    return this.svc.rilis(id, p)
  }

  @Delete(':id')
  hapus(@PenggunaIni() p: Pengguna, @Param('id') id: string) {
    return this.svc.hapus(id, p)
  }
}
