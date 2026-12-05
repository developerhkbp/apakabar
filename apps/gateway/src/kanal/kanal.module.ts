import { Global, Module } from '@nestjs/common'
import { PesanModule } from '../pesan/pesan.module'
import { KanalController } from './kanal.controller'
import { KanalService } from './kanal.service'

@Global()
@Module({ imports: [PesanModule], controllers: [KanalController], providers: [KanalService], exports: [KanalService] })
export class KanalModule {}
