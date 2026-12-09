import { Redirect, useLocalSearchParams } from 'expo-router'

/** Lien court du site (LKO-98) ouvert dans l'app : la fiche de la room. */
export default function RoomLink() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <Redirect href={{ pathname: '/rooms/[id]', params: { id } }} />
}
