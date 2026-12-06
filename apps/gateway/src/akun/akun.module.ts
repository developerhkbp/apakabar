import { Module } from '@nestjs/common'
import { PesanModule } from '../pesan/pesan.module'
import { BerkasModule } from '../berkas/berkas.module'
import { AkunController } from './akun.controller'
import { AkunService } from './akun.service'
import { UsernameService } from './username.service'

@Module({ imports: [PesanModule, BerkasModule], controllers: [AkunController], providers: [AkunService, UsernameService], exports: [AkunService, UsernameService] })
export class AkunModule {}
