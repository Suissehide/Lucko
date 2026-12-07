import {
  Banner,
  Button,
  colors,
  EmptyState,
  Segmented,
  SkeletonCard,
  StripeRow,
} from '@lucko/design-system'
import {
  type AdminVenueClaim,
  VENUE_CLAIM_STATUS_LABELS,
  VENUE_CLAIM_STATUSES,
} from '@lucko/shared'
import { ArrowUpRight, Store } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { dateTime, openAdminUser, openAdminVenue } from '@/lib/admin'
import { useAdminVenueClaimsQuery, useDecideVenueClaimMutation } from '@/queries/useAdminVenueStaff'
import { ActionDialog } from './ActionDialog'
import { AdminScreen } from './AdminScreen'

/**
 * Revendications « C'est mon lieu » (LKO-173) : vérifier que le joueur gère bien le lieu (appel,
 * réseaux du lieu), puis accepter (il devient gérant) ou refuser avec un motif. Réponse par e-mail.
 */
export function AdminClaims() {
  const [tab, setTab] = useState(0)
  const status = VENUE_CLAIM_STATUSES[tab] ?? 'PENDING'
  const claims = useAdminVenueClaimsQuery(status)
  const decide = useDecideVenueClaimMutation()
  const [refusing, setRefusing] = useState<AdminVenueClaim | null>(null)

  return (
    <AdminScreen
      section="claims"
      note="Un joueur dit gérer un lieu. Vérifie (appel au lieu, réseaux sociaux) avant d’accepter : il pourra publier pour ce lieu et inviter son équipe."
    >
      <Segmented
        items={VENUE_CLAIM_STATUSES.map((s) => VENUE_CLAIM_STATUS_LABELS[s])}
        value={tab}
        onChange={setTab}
        color={colors.venue}
      />
      {decide.error ? (
        <Banner tone="err" message={decide.error.message} onClose={() => decide.reset()} />
      ) : null}
      {claims.isError ? (
        <Banner
          tone="err"
          message={claims.error.message}
          action="Réessayer"
          onAction={() => void claims.refetch()}
        />
      ) : !claims.data ? (
        <SkeletonCard />
      ) : claims.data.length === 0 ? (
        <EmptyState
          dashed
          icon={<Store size={28} color={colors.ink} strokeWidth={2.5} />}
          title="Rien ici"
          text="Aucune demande dans cette file."
        />
      ) : (
        <View style={{ gap: 12 }}>
          {claims.data.map((claim) => (
            <StripeRow
              key={claim.id}
              stripe={claim.venue.managerCount ? colors.rating : colors.venue}
              title={`${claim.user.pseudo ?? 'Sans pseudo'} · ${claim.venue.name} (${claim.venue.city})`}
              subtitle={claimLine(claim)}
              actions={
                <>
                  <Button
                    small
                    kind="ghost"
                    icon={ArrowUpRight}
                    label="Lieu"
                    onPress={() => openAdminVenue(claim.venue.id)}
                  />
                  <Button
                    small
                    kind="ghost"
                    icon={ArrowUpRight}
                    label="Joueur"
                    onPress={() => openAdminUser(claim.user.id)}
                  />
                  {claim.status === 'PENDING' ? (
                    <>
                      <Button
                        small
                        kind="venue"
                        label="Accepter"
                        disabled={decide.isPending}
                        onPress={() => decide.mutate({ id: claim.id, approve: true, reason: '' })}
                      />
                      <Button
                        small
                        kind="danger"
                        label="Refuser…"
                        onPress={() => setRefusing(claim)}
                      />
                    </>
                  ) : null}
                </>
              }
            />
          ))}
        </View>
      )}
      <ActionDialog
        visible={refusing !== null}
        title="Refuser la demande ?"
        message={`${refusing?.user.pseudo ?? 'Le joueur'} recevra ce motif par e-mail et pourra refaire une demande.`}
        confirmLabel="Refuser"
        placeholder="Le lieu ne te connaît pas comme gérant."
        onConfirm={({ text }) =>
          refusing
            ? decide
                .mutateAsync({ id: refusing.id, approve: false, reason: text })
                .then(() => setRefusing(null))
            : Promise.resolve()
        }
        onCancel={() => setRefusing(null)}
      />
    </AdminScreen>
  )
}

function claimLine(claim: AdminVenueClaim) {
  return [
    `« ${claim.message} »`,
    claim.phone ? `Tél. ${claim.phone}` : null,
    claim.user.email,
    `Envoyée ${dateTime(claim.createdAt)}`,
    claim.venue.managerCount
      ? `${claim.venue.managerCount} gérant(s) déjà rattaché(s)`
      : 'Aucun gérant pour l’instant',
    claim.status === 'REJECTED' && claim.reason ? `Refus : ${claim.reason}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}
