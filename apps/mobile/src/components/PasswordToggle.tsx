import { colors } from '@lucko/design-system'
import { Eye, EyeOff } from 'lucide-react-native'
import { Pressable } from 'react-native'

/** Œil à droite d'un champ mot de passe : l'affiche ou le masque (LKO-200). */
export function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  const Icon = shown ? EyeOff : Eye
  return (
    <Pressable
      role="button"
      aria-label={shown ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
      hitSlop={12}
      onPress={onToggle}
    >
      <Icon size={22} color={colors.ink} />
    </Pressable>
  )
}
