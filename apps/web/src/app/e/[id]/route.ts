import { eventSlug } from '@lucko/shared'
import { redirect } from 'next/navigation'
import { getEvent } from '@/lib/public-api'

/**
 * Lien court partagé depuis l'app (LKO-98). Avec l'app installée, iOS et Android l'ouvrent directement
 * dans l'app ; sinon on arrive ici et on redirige vers la page publique.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const event = await getEvent((await params).id)
  if (!event) return new Response('Événement introuvable', { status: 404 })
  redirect(`/evenements/${eventSlug(event)}`)
}
