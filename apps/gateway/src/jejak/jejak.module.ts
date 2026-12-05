import { Module } from '@nestjs/common'
import { JejakController } from './jejak.controller'
import { JejakService } from './jejak.service'

@Module({ controllers: [JejakController], providers: [JejakService] })
export class JejakModule {}
