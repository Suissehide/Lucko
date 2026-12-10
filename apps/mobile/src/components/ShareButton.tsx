import { Button, SITE_URL } from '@lucko/design-system'
import { Share2 } from 'lucide-react-native'
import { useState } from 'react'
import { Platform, Share } from 'react-native'

/**
 * Partage du lien court du site (LKO-98), qui ouvre l'écran dans l'app si elle est installée,
 * sinon la page publique. Sur un navigateur sans partage natif, le lien est copié (`copied`).
 */
export function useShare(path: string, title: string) {
  const [copied, setCopied] = useState(false)
  const url = SITE_URL + path
  const share = async () => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && !navigator.share) {
      await navigator.clipboard?.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
      return
    }
    // iOS lit `url`, Android seulement `message` : le lien va dans les deux
    await Share.share({
      title,
      message: Platform.OS === 'ios' ? title : `${title} ${url}`,
      url,
    }).catch(() => undefined)
  }
  return { share: () => void share(), copied }
}

/** « Partager » (LKO-98). */
export function ShareButton({ path, title }: { path: string; title: string }) {
  const { share, copied } = useShare(path, title)
  return (
    <Button
      small
      kind="ghost"
      icon={Share2}
      label={copied ? 'Lien copié' : 'Partager'}
      onPress={share}
    />
  )
}
