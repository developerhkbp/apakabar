import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { timingSafeEqual } from 'crypto'

/** Panggilan antar-sistem dari superapp/Personalia: header X-Service-Key = SUPERAPP_SERVICE_KEY (sama dengan APAKABAR_SERVICE_KEY di superapp). */
@Injectable()
export class KunciLayananGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const kunci = process.env.SUPERAPP_SERVICE_KEY ?? ''
    const dikirim = String(ctx.switchToHttp().getRequest().headers['x-service-key'] ?? '')
    const a = Buffer.from(dikirim)
    const b = Buffer.from(kunci)
    if (!kunci || a.length !== b.length || !timingSafeEqual(a, b)) throw new UnauthorizedException('Kunci layanan tidak sah')
    return true
  }
}
