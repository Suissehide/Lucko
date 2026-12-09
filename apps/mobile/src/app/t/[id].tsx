import { Redirect, useLocalSearchParams } from 'expo-router'

/** Lien court d’un tournoi (LKO-98) ouvert dans l’app : la fiche de l’événement. */
export default function EventLink() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <Redirect href={{ pathname: '/events/[id]', params: { id } }} />
}
