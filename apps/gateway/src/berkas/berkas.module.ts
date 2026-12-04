import { Module } from '@nestjs/common'
import { BerkasController } from './berkas.controller'
import { BerkasService } from './berkas.service'

@Module({ controllers: [BerkasController], providers: [BerkasService], exports: [BerkasService] })
export class BerkasModule {}
