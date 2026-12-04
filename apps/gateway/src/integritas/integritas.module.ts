import { Global, Module } from '@nestjs/common'
import { IntegritasController } from './integritas.controller'
import { IntegritasService } from './integritas.service'

@Global()
@Module({ controllers: [IntegritasController], providers: [IntegritasService], exports: [IntegritasService] })
export class IntegritasModule {}
