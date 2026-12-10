import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common'
import { Type } from 'class-transformer'
import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator'
import { KunciLayananGuard } from '../common/kunci-layanan.guard'
import { PengumumanService } from './pengumuman.service'

class PenerimaDto {
  @IsIn(['PELAYAN', 'CALON', 'PEGAWAI'])
  jenis: 'PELAYAN' | 'CALON' | 'PEGAWAI'
  @IsString() @MaxLength(60)
  id: string
}
class TautanDto {
  @IsString() @MaxLength(2000)
  url: string
  @IsOptional() @IsString() @MaxLength(200)
  judul?: string
}
class TerbitkanDto {
  @IsString() @MaxLength(20)
  kanalKode: string
  @IsString({ message: 'Judul wajib diisi' }) @MinLength(1, { message: 'Judul wajib diisi' }) @MaxLength(200, { message: 'Judul maksimal 200 karakter' })
  judul: string
  @IsOptional() @IsString() @MaxLength(50000, { message: 'Isi maksimal 50.000 karakter' })
  isi?: string
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => TautanDto)
  tautan?: TautanDto[]
  @IsArray() @ArrayMaxSize(20000) @ValidateNested({ each: true }) @Type(() => PenerimaDto)
  penerima: PenerimaDto[]
  @IsOptional() @IsString() @MaxLength(100)
  sumber?: string
}

/** Integrasi antar-sistem: aplikasi Personalia menerbitkan boaboa langsung ke orang-orang tertentu. */
@Controller('integrasi')
@UseGuards(KunciLayananGuard)
export class IntegrasiPengumumanController {
  constructor(private readonly svc: PengumumanService) {}

  @Get('kanal')
  kanal() {
    return this.svc.kanalIntegrasi()
  }

  @Get('anggota-aktif')
  anggotaAktif() {
    return this.svc.anggotaAktifIntegrasi()
  }

  @Post('pengumuman')
  @HttpCode(200)
  terbitkan(@Body() d: TerbitkanDto) {
    return this.svc.terbitkanIntegrasi(d)
  }
}
