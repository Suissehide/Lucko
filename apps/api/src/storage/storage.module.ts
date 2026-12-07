import { Global, Module } from '@nestjs/common'
import { ImageScanService } from './image-scan.service'
import { StorageService } from './storage.service'

@Global()
@Module({
  providers: [StorageService, ImageScanService],
  exports: [StorageService, ImageScanService],
})
export class StorageModule {}
