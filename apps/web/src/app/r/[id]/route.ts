import { redirect } from 'next/navigation'

/** Lien court d'une room (LKO-98) : l'app l'ouvre si elle est installée, sinon la page publique. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  redirect(`/rooms/${encodeURIComponent((await params).id)}`)
}
