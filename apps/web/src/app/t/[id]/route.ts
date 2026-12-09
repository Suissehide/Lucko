import { eventSlug } from '@lucko/shared'
import { redirect } from 'next/navigation'
import { getEvent } from '@/lib/public-api'

/** Lien court d'un tournoi (LKO-98) : l'app l'ouvre si elle est installée, sinon la page de l'événement. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const event = await getEvent((await params).id)
  if (!event) return new Response('Événement introuvable', { status: 404 })
  redirect(`/evenements/${eventSlug(event)}`)
}
