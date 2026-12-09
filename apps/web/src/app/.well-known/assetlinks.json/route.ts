// App Links Android (LKO-98) : empreinte SHA-256 du certificat de signature EAS, fournie au déploiement.
const FINGERPRINTS = (process.env.ANDROID_CERT_SHA256 ?? '').split(',').filter(Boolean)
const PACKAGES = (process.env.ANDROID_PACKAGES ?? 'fr.lucko.app').split(',')

export const dynamic = 'force-dynamic'

export function GET() {
  if (!FINGERPRINTS.length) return new Response('ANDROID_CERT_SHA256 manquant', { status: 404 })
  return Response.json(
    PACKAGES.map((name) => ({
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: name.trim(),
        sha256_cert_fingerprints: FINGERPRINTS.map((f) => f.trim()),
      },
    })),
  )
}
