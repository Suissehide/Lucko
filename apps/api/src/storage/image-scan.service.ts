import { Injectable, Logger } from '@nestjs/common'
import { loadEnv } from '../config/env'
import { avatarVerdict, type ImageScores, SIGHTENGINE_MODELS } from '../users/avatar.rules'

/**
 * Analyse des photos envoyées (avatars, photos des lieux) par Sightengine : refusée d'office, validée,
 * ou en attente d'un admin au moindre doute. Sans clé ou si le service ne répond pas : en attente.
 */
@Injectable()
export class ImageScanService {
  private readonly logger = new Logger(ImageScanService.name)
  private readonly env = loadEnv()

  async verdict(file: Buffer, mime: string) {
    return avatarVerdict(await this.scan(file, mime))
  }

  private async scan(file: Buffer, mime: string): Promise<ImageScores | null> {
    const { SIGHTENGINE_API_USER: apiUser, SIGHTENGINE_API_SECRET: apiSecret } = this.env
    if (!apiUser || !apiSecret) return null
    const form = new FormData()
    form.append('media', new Blob([new Uint8Array(file)], { type: mime }), 'photo')
    form.append('models', SIGHTENGINE_MODELS)
    form.append('api_user', apiUser)
    form.append('api_secret', apiSecret)
    try {
      const response = await fetch('https://api.sightengine.com/1.0/check.json', {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(10_000),
      })
      const result = (await response.json()) as ImageScores & { status: string; error?: unknown }
      if (result.status === 'success') return result
      this.logger.warn(`Analyse Sightengine en échec : ${JSON.stringify(result.error)}`)
    } catch (error) {
      this.logger.warn(`Sightengine injoignable : ${error}`)
    }
    return null
  }
}
