import { Injectable, Logger } from '@nestjs/common'
import { loadEnv } from '../config/env'
import { avatarVerdict, type ImageScores } from '../users/avatar.rules'

/**
 * Analyse des photos envoyées (avatars, photos des lieux) par la modération d'OpenAI (gratuite) : refusée d'office ou
 * publiée. Sans clé, quota dépassé ou si le service ne répond pas : publiée.
 */
@Injectable()
export class ImageScanService {
  private readonly logger = new Logger(ImageScanService.name)
  private readonly env = loadEnv()

  async verdict(file: Buffer, mime: string) {
    return avatarVerdict(await this.scan(file, mime))
  }

  private async scan(file: Buffer, mime: string): Promise<ImageScores | null> {
    const apiKey = this.env.OPENAI_API_KEY
    if (!apiKey) return null
    const url = `data:${mime};base64,${file.toString('base64')}`
    try {
      const response = await fetch('https://api.openai.com/v1/moderations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'omni-moderation-latest',
          input: [{ type: 'image_url', image_url: { url } }],
        }),
        signal: AbortSignal.timeout(10_000),
      })
      if (response.ok) {
        const { results } = (await response.json()) as {
          results: { category_scores: ImageScores }[]
        }
        return results[0]?.category_scores ?? null
      }
      this.logger.warn(`Analyse OpenAI en échec (${response.status}) : ${await response.text()}`)
    } catch (error) {
      this.logger.warn(`OpenAI injoignable : ${error}`)
    }
    return null
  }
}
