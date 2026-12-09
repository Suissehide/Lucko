import { Redirect, useLocalSearchParams } from 'expo-router'

/** Lien court du site (LKO-98) ouvert dans l'app : la fiche du lieu. */
export default function VenueLink() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  return <Redirect href={{ pathname: '/venues/[slug]', params: { slug } }} />
}
