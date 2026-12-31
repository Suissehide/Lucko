import {
  Banner,
  Button,
  Chip,
  DataCredit,
  ListCard,
  ListRow,
  TextField,
  TextLink,
  Typography,
} from '@lucko/design-system'
import { VENUE_TYPE_LABELS, VENUE_TYPES, type VenueType, venueProposalSchema } from '@lucko/shared'
import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { DetailScreen } from '@/components/DetailScreen'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import type { AddressSuggestion } from '@/lib/geocode'
import { openClaimVenue, openVenues } from '@/lib/navigation'
import { useLocation } from '@/lib/useLocation'
import { addressSearchQueryOptions } from '@/queries/useGeocode'
import { useMeQuery } from '@/queries/useMe'
import { useProposeVenueMutation } from '@/queries/useVenueStaff'

/**
 * Lieu absent de Lucko : un joueur le propose, l'équipe relit la fiche avant de la publier.
 * Le gérant coche « Je gère ce lieu » : sa proposition vaut demande d'accès à l'espace lieu.
 */
export default function ProposeVenueScreen() {
  const params = useLocalSearchParams<{ name?: string }>()
  useMeQuery({ required: true })
  const { place } = useLocation()
  const [name, setName] = useState(params.name ?? '')
  const [q, setQ] = useState('')
  const [address, setAddress] = useState<AddressSuggestion | null>(null)
  const [type, setType] = useState<VenueType>('GAME_BAR')
  const [manages, setManages] = useState(false)
  const [message, setMessage] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)
  const query = useDebouncedValue(q)
  const addresses = useQuery({
    ...addressSearchQueryOptions(query, { lat: place.lat, lng: place.lng }),
    enabled: !address && query.trim().length >= 3,
  })
  const send = useProposeVenueMutation()

  const submit = () => {
    const parsed = venueProposalSchema.safeParse({
      name,
      type,
      address: address?.street ?? '',
      city: address?.city ?? '',
      latitude: address?.lat ?? 0,
      longitude: address?.lng ?? 0,
      manages,
      message: manages ? message : '',
      phone: manages ? phone : '',
    })
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Vérifie le formulaire')
    setError(null)
    send.mutate(parsed.data, { onError: (e) => setError(e.message) })
  }

  if (send.data) {
    const { id, name: sent, claimed } = send.data
    return (
      <DetailScreen title="Proposer un lieu">
        <Typography variant="h1">On vérifie le lieu</Typography>
        <Banner tone="ok" message={`Proposition envoyée pour ${sent}.`} />
        <Typography>
          {claimed
            ? 'L’équipe Lucko vérifie le lieu et ta demande de gestion, puis te répond par e-mail.'
            : 'Merci. L’équipe Lucko vérifie le lieu avant de publier sa fiche.'}
        </Typography>
        {claimed ? <Button label="Suivre ma demande" onPress={() => openClaimVenue(id)} /> : null}
        <Button kind="ghost" label="Revenir aux lieux" onPress={openVenues} />
      </DetailScreen>
    )
  }

  const suggestions = addresses.data ?? []
  return (
    <DetailScreen title="Proposer un lieu">
      <Typography variant="h1">Proposer un lieu</Typography>
      <Typography>
        Un bar à jeux, une boutique ou une ludothèque manque sur Lucko ? Indique-le : l’équipe
        vérifie et publie sa fiche.
      </Typography>
      <TextField
        label="Nom du lieu"
        placeholder="La Taverne des Dés"
        value={name}
        onChangeText={setName}
        maxLength={120}
      />
      {address ? (
        <View style={{ gap: 6 }}>
          <Typography variant="label">Adresse</Typography>
          <Typography weight={700}>{address.label}</Typography>
          <View style={{ alignSelf: 'flex-start' }}>
            <TextLink label="Changer d’adresse" onPress={() => setAddress(null)} />
          </View>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <TextField
            label="Adresse"
            placeholder="12 rue des Faures, Bordeaux"
            help="Choisis l’adresse dans la liste."
            value={q}
            onChangeText={setQ}
          />
          {addresses.isError ? (
            <Banner tone="err" message="La recherche d’adresse ne répond pas, réessaie." />
          ) : null}
          {suggestions.length ? (
            <>
              <ListCard>
                {suggestions.map((suggestion, i) => (
                  <ListRow
                    key={suggestion.label}
                    inset={14}
                    title={suggestion.street}
                    subtitle={suggestion.areaLabel}
                    onPress={() => setAddress(suggestion)}
                    last={i === suggestions.length - 1}
                  />
                ))}
              </ListCard>
              <DataCredit
                source="Base Adresse Nationale (IGN)"
                href="https://adresse.data.gouv.fr"
              />
            </>
          ) : null}
        </View>
      )}
      <View style={{ gap: 8 }}>
        <Typography variant="label">Type de lieu</Typography>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {VENUE_TYPES.map((t) => (
            <Chip
              key={t}
              tall
              label={VENUE_TYPE_LABELS[t]}
              active={type === t}
              onPress={() => setType(t)}
            />
          ))}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Typography variant="label">Ton lien avec ce lieu</Typography>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip tall label="J’y joue" active={!manages} onPress={() => setManages(false)} />
          <Chip tall label="Je gère ce lieu" active={manages} onPress={() => setManages(true)} />
        </View>
      </View>
      {manages ? (
        <>
          <TextField
            label="Qui es-tu dans ce lieu ?"
            placeholder="Gérant depuis 2021, je m’occupe des soirées Commander du jeudi"
            help="Ta proposition vaut demande d’accès à l’espace lieu : l’équipe s’en sert pour vérifier."
            value={message}
            onChangeText={setMessage}
            multiline
            maxLength={1000}
          />
          <TextField
            label="Téléphone (facultatif)"
            placeholder="05 56 00 00 00"
            help="Pour te rappeler si besoin ; jamais montré aux joueurs."
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
        </>
      ) : null}
      {error ? <Banner tone="err" message={error} /> : null}
      <Button label="Envoyer la proposition" disabled={send.isPending} onPress={submit} />
    </DetailScreen>
  )
}
