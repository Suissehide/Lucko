import { Banner, Typography } from '@lucko/design-system'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect } from 'react'
import { useWindowDimensions } from 'react-native'
import { Frame, StepButton, StepLayout, WIDE, Wide } from '@/components/StepFrame'
import { queryClient } from '@/lib/queryClient'
import { meQueryOptions } from '@/queries/useMe'

/** Retour du lien de confirmation de l'e-mail (LKO-22), avec `?error=…` s'il a expiré. */
export default function EmailVerifiedScreen() {
  const wide = useWindowDimensions().width >= WIDE
  const { error } = useLocalSearchParams<{ error?: string }>()
  useEffect(() => void queryClient.invalidateQueries({ queryKey: meQueryOptions.queryKey }), [])

  const content = (
    <Frame
      title="Ton adresse e-mail"
      footer={
        error ? (
          <StepButton label="Aller aux réglages" onPress={() => router.replace('/settings')} />
        ) : (
          <StepButton label="Continuer" onPress={() => router.replace('/')} />
        )
      }
    >
      {error ? (
        <Banner
          tone="err"
          message="Ce lien a expiré ou n’est plus valable. Redemande un e-mail depuis tes réglages."
        />
      ) : (
        <Banner
          tone="ok"
          message="Adresse confirmée : tu peux créer des rooms et écrire dans les chats."
        />
      )}
    </Frame>
  )

  return (
    <Wide.Provider value={wide}>
      {wide ? (
        <StepLayout
          aside={
            <Typography variant="hero" style={{ maxWidth: 560 }}>
              Trouve où jouer ce soir et avec qui.
            </Typography>
          }
        >
          {content}
        </StepLayout>
      ) : (
        content
      )}
    </Wide.Provider>
  )
}
