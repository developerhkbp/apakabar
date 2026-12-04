import { Controller, Get, HttpException, HttpStatus, Ip } from '@nestjs/common'
import { RedisService } from '../redis/redis.service'
import { IntegritasService } from './integritas.service'

@Controller('integritas')
export class IntegritasController {
  constructor(private readonly integritas: IntegritasService, private readonly redis: RedisService) {}

  /** Tantangan sekali pakai (berlaku 10 menit) untuk diserahkan ke Play Integrity / App Attest. Tanpa login. */
  @Get('tantangan')
  async tantangan(@Ip() ip: string) {
    if ((await this.redis.tambahHitung(`tantangan-ip:${ip}`, 60)) > 30) {
      throw new HttpException('Terlalu banyak permintaan. Coba lagi sebentar lagi', HttpStatus.TOO_MANY_REQUESTS)
    }
    return { tantangan: this.integritas.buatTantangan() }
  }
}
