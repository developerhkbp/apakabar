import { Type } from 'class-transformer'
import { IsOptional, IsString, Length, Matches, ValidateNested } from 'class-validator'
import { PaketPerangkatDto } from '../common/dto-perangkat'
import { BuktiIntegritasDto } from '../integritas/integritas.dto'

export class MintaOtpDto {
  @IsString({ message: 'Nomor HP wajib diisi' }) nomorHp: string
}

export class VerifikasiOtpDto {
  @IsString() nomorHp: string
  @Matches(/^\d{6}$/, { message: 'Kode harus 6 digit' }) kode: string
  @ValidateNested() @Type(() => PaketPerangkatDto) perangkat: PaketPerangkatDto
  /** Bukti Play Integrity / App Attest (aplikasi 1.2.3+). */
  @IsOptional() @ValidateNested() @Type(() => BuktiIntegritasDto) integritas?: BuktiIntegritasDto
}

export class RefreshDto {
  @IsString() @Length(20, 2000) refreshToken: string
  @IsOptional() @ValidateNested() @Type(() => BuktiIntegritasDto) integritas?: BuktiIntegritasDto
}
