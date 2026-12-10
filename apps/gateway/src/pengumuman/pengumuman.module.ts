import { Module } from '@nestjs/common'
import { PesanModule } from '../pesan/pesan.module'
import { PengumumanController } from './pengumuman.controller'
import { IntegrasiPengumumanController } from './integrasi-pengumuman.controller'
import { PengumumanService } from './pengumuman.service'

@Module({ imports: [PesanModule], controllers: [PengumumanController, IntegrasiPengumumanController], providers: [PengumumanService] })
export class PengumumanModule {}
