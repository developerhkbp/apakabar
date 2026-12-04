import { IsIn, IsOptional, IsString, Length, Matches } from 'class-validator'

/** Bukti integritas dari aplikasi: token Play Integrity (Android) atau attestation App Attest (iOS). */
export class BuktiIntegritasDto {
  @IsIn(['android', 'ios']) platform: 'android' | 'ios'
  @IsString() @Length(40, 100) @Matches(/^[A-Za-z0-9_-]+$/) tantangan: string
  @IsOptional() @IsString() @Length(20, 20000) token?: string
  @IsOptional() @IsString() @Length(20, 200) keyId?: string
  @IsOptional() @IsString() @Length(100, 20000) attestation?: string
}
