import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import { launchImageLibraryAsync } from 'expo-image-picker'
import { Platform } from 'react-native'

// Assez net pour l'avatar le plus grand (104 px) sur un écran 3x, et bien sous la limite de 5 Mo de l'API
const AVATAR_PX = 512

/** Photo choisie dans la galerie, recadrée au carré et réduite, prête pour POST /me/avatar ; null si annulé. */
export async function pickAvatar() {
  const picked = await launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
  })
  const asset = picked.assets?.[0]
  if (picked.canceled || !asset) return null
  const resized = await ImageManipulator.manipulate(asset.uri)
    .resize({ width: AVATAR_PX })
    .renderAsync()
  const image = await resized.saveAsync({ compress: 0.8, format: SaveFormat.JPEG })
  const form = new FormData()
  if (Platform.OS === 'web')
    form.append('file', await (await fetch(image.uri)).blob(), 'avatar.jpg')
  // React Native lit le fichier à partir de son URI au moment de l'envoi
  else form.append('file', { uri: image.uri, name: 'avatar.jpg', type: 'image/jpeg' } as never)
  return form
}

// Assez large pour la galerie plein écran de la fiche lieu, et bien sous la limite de 8 Mo de l'API
const VENUE_PHOTO_PX = 1600

/** Photo du lieu choisie dans la galerie, réduite, prête pour POST /venues/:venueId/photos ; null si annulé. */
export async function pickVenuePhoto() {
  const picked = await launchImageLibraryAsync({ mediaTypes: ['images'] })
  const asset = picked.assets?.[0]
  if (picked.canceled || !asset) return null
  const manip = ImageManipulator.manipulate(asset.uri)
  if (asset.width > VENUE_PHOTO_PX) manip.resize({ width: VENUE_PHOTO_PX })
  const image = await (await manip.renderAsync()).saveAsync({
    compress: 0.8,
    format: SaveFormat.JPEG,
  })
  const form = new FormData()
  if (Platform.OS === 'web') form.append('file', await (await fetch(image.uri)).blob(), 'lieu.jpg')
  else form.append('file', { uri: image.uri, name: 'lieu.jpg', type: 'image/jpeg' } as never)
  return form
}
