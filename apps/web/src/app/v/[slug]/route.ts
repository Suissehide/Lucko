import { redirect } from 'next/navigation'

/** Lien court d'un lieu (LKO-98) : l'app l'ouvre si elle est installée, sinon la page publique. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  redirect(`/lieux/${encodeURIComponent((await params).slug)}`)
}
