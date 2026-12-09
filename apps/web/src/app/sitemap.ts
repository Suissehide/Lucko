import { eventSlug } from '@lucko/shared'
import type { MetadataRoute } from 'next'
import { getSiteMap } from '@/lib/public-api'
import { siteUrl } from './site'

export const revalidate = 3600

/** Plan du site : pages fixes, lieux publiés et événements des 30 derniers et 90 prochains jours. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // API indisponible (build sans API) : les pages fixes suffisent
  const data = await getSiteMap().catch(() => null)
  return [
    { url: siteUrl, changeFrequency: 'weekly', priority: 1 },
    ...['/about', '/help'].map((path) => ({
      url: siteUrl + path,
      changeFrequency: 'monthly' as const,
      priority: 0.5,
    })),
    ...['/terms', '/privacy', '/legal-notice'].map((path) => ({
      url: siteUrl + path,
      changeFrequency: 'yearly' as const,
      priority: 0.1,
    })),
    ...(data?.venues ?? []).map((v) => ({
      url: `${siteUrl}/lieux/${v.slug}`,
      lastModified: v.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
    ...(data?.events ?? []).map((e) => ({
      url: `${siteUrl}/evenements/${eventSlug(e)}`,
      lastModified: e.updatedAt,
      changeFrequency: 'daily' as const,
      priority: 0.6,
    })),
  ]
}
