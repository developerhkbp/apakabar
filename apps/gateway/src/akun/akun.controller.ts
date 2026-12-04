import { Controller, Delete, HttpCode, UseGuards } from '@nestjs/common'
import { JwtAuthGuard, Pengguna, PenggunaIni } from '../auth/jwt-auth.guard'
import { AkunService } from './akun.service'

@Controller('akun')
@UseGuards(JwtAuthGuard)
export class AkunController {
  constructor(private readonly akun: AkunService) {}

  /** Pengguna menghapus akunnya sendiri secara permanen (syarat App Store 5.1.1(v) & Google Play). */
  @Delete('saya')
  @HttpCode(200)
  async hapusSaya(@PenggunaIni() p: Pengguna) {
    await this.akun.hapus(p.id)
    return { ok: true }
  }
}
