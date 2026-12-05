import { Body, Controller, Get, Headers, HttpCode, Ip, Post, UnauthorizedException } from '@nestjs/common'
import { AuthService } from './auth.service'
import type { BuktiIntegritas } from '../integritas/integritas.service'
import { MintaOtpDto, RefreshDto, VerifikasiOtpDto } from './auth.dto'

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('otp/minta')
  @HttpCode(200)
  minta(@Body() dto: MintaOtpDto, @Ip() ip: string) {
    return this.auth.mintaOtp(dto.nomorHp, ip)
  }

  /** Tanpa WhatsApp: minta kode masuk lewat admin. */
  @Post('otp/minta-admin')
  @HttpCode(200)
  mintaAdmin(@Body() dto: MintaOtpDto, @Ip() ip: string) {
    return this.auth.mintaKodeAdmin(dto.nomorHp, ip)
  }

  @Post('otp/verifikasi')
  @HttpCode(200)
  verifikasi(@Body() dto: VerifikasiOtpDto) {
    return this.auth.verifikasiOtp(dto.nomorHp, dto.kode, dto.perangkat, dto.integritas as BuktiIntegritas | undefined)
  }

  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken, dto.integritas as BuktiIntegritas | undefined)
  }

  @Get('saya')
  saya(@Headers('authorization') h?: string) {
    if (!h?.startsWith('Bearer ')) throw new UnauthorizedException('Belum masuk')
    return this.auth.statusSaya(h.slice(7))
  }
}
