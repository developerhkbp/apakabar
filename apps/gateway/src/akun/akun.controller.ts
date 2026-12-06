import { Body, Controller, Delete, Get, HttpCode, Put, UseGuards } from '@nestjs/common'
import { IsString, MaxLength } from 'class-validator'
import { JwtAuthGuard, Pengguna, PenggunaIni } from '../auth/jwt-auth.guard'
import { AkunService } from './akun.service'
import { UsernameService } from './username.service'

class UsernameDto {
  @IsString() @MaxLength(40)
  username: string
}

@Controller('akun')
@UseGuards(JwtAuthGuard)
export class AkunController {
  constructor(private readonly akun: AkunService, private readonly username: UsernameService) {}

  /** Mengganti username sendiri (dipakai untuk sebutan @username di grup). */
  @Put('username')
  @HttpCode(200)
  ubahUsername(@PenggunaIni() p: Pengguna, @Body() d: UsernameDto) {
    return this.username.ubah(p.id, d.username)
  }

  /** Alias jabatan yang dipesan (@ephorus, @opung, @sekjen, @krp) beserta pemegangnya saat ini. */
  @Get('sebutan')
  sebutan() {
    return this.username.daftarAlias()
  }

  /** Pengguna menghapus akunnya sendiri secara permanen (syarat App Store 5.1.1(v) & Google Play). */
  @Delete('saya')
  @HttpCode(200)
  async hapusSaya(@PenggunaIni() p: Pengguna) {
    await this.akun.hapus(p.id)
    return { ok: true }
  }
}
