import { ListCard, ListRow, Section, StatusPill } from '@lucko/design-system'
import { shortDay } from '@/lib/explore'
import { openLeague } from '@/lib/navigation'
import { useLeaguesQuery } from '@/queries/useLeagues'

/** Ligues maison du lieu (LKO-70), sur sa fiche : rien tant qu'il n'en a pas. */
export function VenueLeagues({ venueId }: { venueId: string }) {
  const { data } = useLeaguesQuery(venueId)
  if (!data?.length) return null
  return (
    <Section title="Ligues">
      <ListCard>
        {data.map((l, i) => (
          <ListRow
            key={l.id}
            inset={16}
            title={l.name}
            subtitle={`Jusqu’au ${shortDay(`${l.endsOn}T12:00:00Z`)} · ${l.players} joueur${l.players > 1 ? 's' : ''} classé${l.players > 1 ? 's' : ''}`}
            right={
              <StatusPill
                tone={l.finished ? 'strong' : 'ok'}
                label={l.finished ? 'Terminée' : 'En cours'}
              />
            }
            onPress={() => openLeague(l.id)}
            last={i === data.length - 1}
          />
        ))}
      </ListCard>
    </Section>
  )
}
