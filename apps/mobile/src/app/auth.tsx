import {
  Banner,
  Button,
  Captcha,
  type CaptchaHandle,
  colors,
  font,
  InlineLink,
  Logo,
  Note,
  ProviderButton,
  Segmented,
  SITE_URL,
  TextLink,
  Typography,
} from '@lucko/design-system'
import {
  type AgeRegime,
  ageRegime,
  DISPOSABLE_EMAIL,
  emailSchema,
  MIN_AGE,
  PASSWORD_MIN,
  parseBirthDate,
  passwordSchema,
} from '@lucko/shared'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Linking from 'expo-linking'
import { router, useLocalSearchParams } from 'expo-router'
import { Eye, EyeOff } from 'lucide-react-native'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { Pressable, type TextInput, useWindowDimensions, View } from 'react-native'
import { Frame, StepAction, StepButton, StepLayout, WIDE, Wide } from '@/components/StepFrame'
import { TableScene } from '@/components/TableScene'
import { useAppForm } from '@/hooks/formConfig'
import {
  authClient,
  CAPTCHA_FAILED,
  captchaFailed,
  TOO_MANY_ATTEMPTS,
  TURNSTILE_SITE_KEY,
} from '@/lib/auth'
import { goBack } from '@/lib/navigation'
import { ApiError } from '@/lib/queryClient'
import { forgetMe, loadSignedInMe, useMeMutations } from '@/queries/useMe'

type Step = 'welcome' | 'email' | 'forgot' | 'birth' | AgeRegime

/** Page à rouvrir après la connexion (`/auth?next=/consent/…`), seulement un chemin de l'app. */
const afterAuth = { next: '/' }
/** Sans `next` : retour à l'écran qui a ouvert la connexion (fiche événement, room…), sinon l'accueil. */
const goNext = () =>
  afterAuth.next === '/' && router.canGoBack()
    ? router.back()
    : router.replace(afterAuth.next as '/')

/** Écran rouvert après la connexion, nommé dans l'accroche (« Tu arrives sur Mes parties juste après »). */
const NEXT_LABELS: Record<string, string> = {
  '/my-games': 'Mes parties',
  '/messages': 'Messages',
  '/profile': 'ton profil',
  '/rooms/new': 'la création de room',
  '/settings': 'tes réglages',
}

/**
 * Refus « moins de 13 ans » retenu 24 h sur l'appareil (LKO-162) : pas de nouvel essai tout de suite avec
 * une autre date. Seule l'heure du refus est gardée, jamais la date de naissance.
 */
const TOO_YOUNG_KEY = 'lucko.too-young-at'
const TOO_YOUNG_MS = 24 * 60 * 60 * 1000
const refusedRecently = async () =>
  Date.now() - Number((await AsyncStorage.getItem(TOO_YOUNG_KEY).catch(() => null)) ?? 0) <
  TOO_YOUNG_MS

/**
 * Accueil (A1), e-mail (A2) et date de naissance obligatoire (A3, LKO-44), branchés sur Better Auth (LKO-9).
 * Téléphone et navigateur desktop.
 */
export default function AuthScreen() {
  const { width } = useWindowDimensions()
  const [step, setStep] = useState<Step>('welcome')
  const [email, setEmail] = useState('')
  const [mode, setMode] = useState<AccountMode>('login')
  /** Création par e-mail : date de naissance demandée d'abord, le compte est créé à l'étape e-mail (LKO-162). */
  const [birth, setBirth] = useState<{ date: string; regime: AgeRegime } | null>(null)
  /** Connecté par Apple / Google / Discord, il ne manque que la date de naissance (le compte existe déjà). */
  const [social, setSocial] = useState(false)
  const [providerError, setProviderError] = useState(false)
  const { signedOut, next } = useLocalSearchParams<{ signedOut?: string; next?: string }>()
  afterAuth.next = next?.startsWith('/') && !next.startsWith('//') ? next : '/'
  const wide = width >= WIDE
  const { setBirthDate } = useMeMutations()
  const nextName =
    afterAuth.next === '/' ? null : (NEXT_LABELS[afterAuth.next] ?? 'la page demandée')
  const nextLine = nextName ? (
    <>
      Tu arrives sur{' '}
      <Typography weight={800} style={{ fontSize: 16 }}>
        {nextName}
      </Typography>{' '}
      juste après.
    </>
  ) : null

  /** Après une connexion : accueil, ou date de naissance si Apple / Google / Discord vient de créer le compte. */
  const resume = useCallback(async () => {
    const { data: session } = await authClient.getSession()
    if (!session) return
    const me = await loadSignedInMe()
    if (!me) return
    if (me.hasBirthDate) return goNext()
    setSocial(true)
    setStep('birth')
  }, [])

  // Retour d'Apple / Google / Discord sur le web (la page est rechargée sur /auth), ou joueur déjà connecté.
  // Le profil gardé en mémoire peut être celui d'un autre compte : on l'oublie
  useEffect(() => {
    forgetMe()
    void resume()
  }, [resume])

  const signInWith = async (provider: 'apple' | 'google' | 'discord') => {
    setProviderError(false)
    const { error } = await authClient.signIn.social({
      provider,
      // Le web recharge la page au retour : `next` doit faire l'aller-retour
      callbackURL: Linking.createURL('/auth', { queryParams: { next: afterAuth.next } }),
    })
    if (error) return setProviderError(true)
    // Téléphone : le navigateur système est refermé, la session est là
    await resume()
  }

  /**
   * Fin de l'étape date de naissance : complète le compte d'Apple / Google / Discord ; en création par e-mail,
   * retient la date et passe à l'e-mail et au mot de passe (refus immédiat avant 13 ans).
   */
  const finishBirth = async (date: Date): Promise<string | undefined> => {
    const regime = !social && (await refusedRecently()) ? 'too-young' : ageRegime(date)
    const birthDate = date.toISOString().slice(0, 10)
    if (social) {
      const error = await setBirthDate
        .mutateAsync(birthDate)
        .then(() => null)
        .catch((e: unknown) => e)
      // 403 : trop jeune, l'API a supprimé le compte créé par Apple / Google / Discord
      if (error instanceof ApiError && error.status === 403)
        await authClient.signOut().catch(() => undefined)
      else if (error) return 'Impossible d’enregistrer ta date de naissance. Réessaie.'
    } else if (regime !== 'too-young') {
      setBirth({ date: birthDate, regime })
      setMode('create')
      return void setStep('email')
    }
    if (regime === 'too-young')
      await AsyncStorage.setItem(TOO_YOUNG_KEY, String(Date.now())).catch(() => {})
    setStep(regime)
  }

  /** Création du compte e-mail, date de naissance connue : l'erreur revient sur le champ e-mail. */
  const createAccount = async (
    address: string,
    password: string,
    headers: Record<string, string>,
  ) => {
    if (!birth) return void setStep('birth')
    const { error } = await authClient.signUp.email({
      email: address,
      password,
      name: '',
      birthDate: birth.date,
      fetchOptions: { headers },
    })
    if (error?.code?.startsWith('USER_ALREADY_EXISTS'))
      return 'Un compte existe déjà avec cet e-mail : utilise « Se connecter ».'
    if (error?.code === DISPOSABLE_EMAIL)
      return 'Les adresses jetables ne sont pas acceptées : utilise ton adresse habituelle.'
    if (error?.status === 429) return TOO_MANY_ATTEMPTS
    if (error && captchaFailed(error)) return CAPTCHA_FAILED
    if (error) return 'Impossible de créer ton compte pour l’instant. Réessaie.'
    await loadSignedInMe()
    setEmail(address)
    setStep(birth.regime)
  }

  let content: ReactNode
  if (step === 'welcome') {
    content = (
      <Frame
        title="Connexion"
        phoneTitle={false}
        onClose={goBack}
        footer={
          <>
            {/* Desktop : les boutons prennent la largeur du plus long bouton, pas toute la carte */}
            <View style={wide ? { alignSelf: 'flex-start', gap: 12 } : { gap: 10 }}>
              <ProviderButton provider="apple" onPress={() => void signInWith('apple')} />
              <ProviderButton provider="google" onPress={() => void signInWith('google')} />
              <ProviderButton provider="discord" onPress={() => void signInWith('discord')} />
              <Button label="Continuer avec un e-mail" onPress={() => setStep('email')} />
            </View>
            {providerError ? (
              <Note>
                La connexion avec Apple, Google ou Discord n’a pas marché. Réessaie, ou utilise ton
                e-mail.
              </Note>
            ) : null}
            <Typography variant="small" style={wide ? null : { textAlign: 'center' }}>
              En continuant, tu acceptes les{' '}
              <InlineLink href={`${SITE_URL}/terms`}>conditions d'utilisation</InlineLink> et la{' '}
              <InlineLink href={`${SITE_URL}/privacy`}>politique de confidentialité</InlineLink>.
            </Typography>
          </>
        }
      >
        {wide ? (
          <>
            {signedOut ? <Banner tone="ok" message="Tu es déconnecté·e." /> : null}
            <Typography>{nextLine ?? 'Connecte-toi ou crée ton compte Lucko.'}</Typography>
          </>
        ) : nextLine ? (
          <View style={{ flex: 1, paddingTop: 28, gap: 12 }}>
            <Typography variant="label">Lucko</Typography>
            <Typography variant="h1">Connecte-toi pour continuer</Typography>
            <Typography style={{ ...font('body', 500), fontSize: 16, lineHeight: 23 }}>
              {nextLine}
            </Typography>
          </View>
        ) : (
          <View style={{ flex: 1, justifyContent: 'center', gap: 12 }}>
            <Logo size={44} />
            <Typography variant="display">Lucko</Typography>
            <Typography style={{ ...font('body', 600), fontSize: 17, lineHeight: 24 }}>
              Trouve où jouer ce soir et avec qui.
            </Typography>
          </View>
        )}
      </Frame>
    )
  } else if (step === 'email') {
    content = (
      <AccountStep
        email={email}
        mode={mode}
        onMode={(next, typed) => {
          setMode(next)
          setEmail(typed)
          // Créer un compte : la date de naissance d'abord
          if (next === 'create' && !birth) setStep('birth')
        }}
        onBack={() => setStep('welcome')}
        onCreate={createAccount}
        onForgot={(e) => {
          setEmail(e)
          setStep('forgot')
        }}
      />
    )
  } else if (step === 'forgot') {
    content = <ForgotStep email={email} onBack={() => setStep('email')} />
  } else if (step === 'birth') {
    content = (
      <BirthStep
        onBack={() => {
          setMode('login')
          setStep(social ? 'welcome' : 'email')
        }}
        onDone={finishBirth}
      />
    )
  } else {
    content = (
      <Outcome
        regime={step}
        sentTo={social ? undefined : email}
        onRestart={() => {
          setSocial(false)
          setStep('welcome')
        }}
      />
    )
  }

  return (
    <Wide.Provider value={wide}>
      {wide ? <WideLayout>{content}</WideLayout> : content}
    </Wide.Provider>
  )
}

/** Navigateur desktop : accroche et pièces 3D à gauche, étape à droite. */
function WideLayout({ children }: { children: ReactNode }) {
  return (
    <StepLayout
      aside={
        <>
          <Typography variant="hero" style={{ maxWidth: 560 }}>
            Trouve où jouer ce soir et avec qui.
          </Typography>
          <View style={{ height: 300, marginTop: 56 }}>
            <TableScene />
          </View>
        </>
      }
    >
      {children}
    </StepLayout>
  )
}

type AccountMode = 'login' | 'create'

/** E-mail + mot de passe : connexion à un compte existant, ou fin de la création (après la date de naissance). */
function AccountStep({
  email,
  mode,
  onMode,
  onBack,
  onCreate,
  onForgot,
}: {
  email: string
  mode: AccountMode
  /** `typed` : l'e-mail déjà saisi, gardé si on passe par la date de naissance. */
  onMode: (mode: AccountMode, typed: string) => void
  onBack: () => void
  /** Renvoie un message d'erreur si le compte n'a pas pu être créé (e-mail déjà utilisé…). */
  onCreate: (
    email: string,
    password: string,
    headers: Record<string, string>,
  ) => Promise<string | undefined>
  onForgot: (email: string) => void
}) {
  const passwordRef = useRef<TextInput>(null)
  const captcha = useRef<CaptchaHandle>(null)
  const [showPassword, setShowPassword] = useState(false)
  const create = mode === 'create'
  const form = useAppForm({
    defaultValues: { email, password: '' },
    onSubmit: async ({ value, formApi }) => {
      const address = emailSchema.parse(value.email)
      if (create) {
        const failure = await onCreate(
          address,
          value.password,
          (await captcha.current?.headers()) ?? {},
        )
        if (failure) formApi.setErrorMap({ onSubmit: { fields: { email: failure } } })
        return
      }
      const { error } = await authClient.signIn.email({ email: address, password: value.password })
      if (error)
        return formApi.setErrorMap({
          onSubmit: {
            fields: {
              password:
                error.status === 429 ? TOO_MANY_ATTEMPTS : 'E-mail ou mot de passe incorrect.',
            },
          },
        })
      await loadSignedInMe()
      goNext()
    },
  })

  return (
    <Frame
      // Titre neutre : « Se connecter » n'est écrit que sur l'onglet actif et le bouton (LKO-200)
      title="Avec ton e-mail"
      onBack={onBack}
      progress={create ? 2 : undefined}
      footer={
        <form.AppForm>
          <StepAction>
            <form.SubmitButton
              testID="auth-submit"
              label={create ? 'Créer mon compte' : 'Se connecter'}
            />
          </StepAction>
        </form.AppForm>
      }
    >
      <Segmented
        items={['Se connecter', 'Créer un compte']}
        value={create ? 1 : 0}
        onChange={(i) => {
          onMode(i ? 'create' : 'login', form.state.values.email.trim())
          // Les erreurs de l'autre mode ne valent plus : on garde la saisie
          form.reset(form.state.values)
        }}
      />
      <form.AppField
        name="email"
        validators={{
          onSubmit: ({ value }) =>
            emailSchema.safeParse(value).success
              ? undefined
              : 'Cette adresse e-mail ne semble pas valide. Vérifie-la.',
        }}
      >
        {(field) => (
          <field.Text
            testID="auth-email"
            label="Adresse e-mail"
            placeholder="toi@exemple.fr"
            autoFocus
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
        )}
      </form.AppField>
      <form.AppField
        name="password"
        validators={{
          onSubmit: ({ value }) =>
            create
              ? passwordSchema.safeParse(value).error?.issues[0]?.message
              : value
                ? undefined
                : 'Saisis ton mot de passe.',
        }}
      >
        {(field) => (
          <field.Text
            ref={passwordRef}
            testID="auth-password"
            label="Mot de passe"
            help={create ? `${PASSWORD_MIN} caractères minimum` : undefined}
            secureTextEntry={!showPassword}
            right={
              <Pressable
                role="button"
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                hitSlop={12}
                onPress={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <EyeOff size={22} color={colors.ink} />
                ) : (
                  <Eye size={22} color={colors.ink} />
                )}
              </Pressable>
            }
            autoCapitalize="none"
            autoComplete={create ? 'new-password' : 'current-password'}
            returnKeyType="done"
            onSubmitEditing={() => void form.handleSubmit()}
          />
        )}
      </form.AppField>
      {create ? (
        <Captcha ref={captcha} siteKey={TURNSTILE_SITE_KEY} />
      ) : (
        <TextLink
          muted
          label="Mot de passe oublié ?"
          onPress={() => onForgot(form.state.values.email.trim())}
        />
      )}
    </Frame>
  )
}

/**
 * Mot de passe oublié (LKO-138) : Better Auth envoie un lien valable une heure, qui rouvre l'app sur
 * /reset-password. Même réponse que le compte existe ou non (pas de fuite des e-mails inscrits).
 */
function ForgotStep({ email, onBack }: { email: string; onBack: () => void }) {
  const [sent, setSent] = useState(false)
  const captcha = useRef<CaptchaHandle>(null)
  const form = useAppForm({
    defaultValues: { email },
    onSubmit: async ({ value, formApi }) => {
      const { error } = await authClient.requestPasswordReset({
        email: emailSchema.parse(value.email),
        redirectTo: Linking.createURL('/reset-password'),
        fetchOptions: { headers: await captcha.current?.headers() },
      })
      if (error)
        return formApi.setErrorMap({
          onSubmit: {
            form:
              error.status === 429
                ? TOO_MANY_ATTEMPTS
                : captchaFailed(error)
                  ? CAPTCHA_FAILED
                  : 'Impossible d’envoyer le lien pour l’instant. Réessaie.',
            fields: {},
          },
        })
      setSent(true)
    },
  })

  return (
    <Frame
      title="Mot de passe oublié"
      onBack={onBack}
      footer={
        sent ? (
          <StepButton label="Revenir à la connexion" kind="ghost" onPress={onBack} />
        ) : (
          <form.AppForm>
            <StepAction>
              <form.SubmitButton label="Recevoir le lien" />
            </StepAction>
          </form.AppForm>
        )
      }
    >
      {sent ? (
        <Banner
          tone="info"
          message="Si un compte existe avec cette adresse, tu vas recevoir un e-mail avec un lien pour choisir un nouveau mot de passe. Pense à regarder tes spams."
        />
      ) : (
        <>
          <Typography>
            Indique l’adresse de ton compte : on t’envoie un lien pour choisir un nouveau mot de
            passe.
          </Typography>
          <form.AppField
            name="email"
            validators={{
              onSubmit: ({ value }) =>
                emailSchema.safeParse(value).success
                  ? undefined
                  : 'Cette adresse e-mail ne semble pas valide. Vérifie-la.',
            }}
          >
            {(field) => (
              <field.Text
                label="Adresse e-mail"
                placeholder="toi@exemple.fr"
                autoFocus
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                returnKeyType="send"
                onSubmitEditing={() => void form.handleSubmit()}
              />
            )}
          </form.AppField>
          <Captcha ref={captcha} siteKey={TURNSTILE_SITE_KEY} />
          <form.AppForm>
            <form.FormError />
          </form.AppForm>
        </>
      )}
    </Frame>
  )
}

function BirthStep({
  onBack,
  onDone,
}: {
  onBack: () => void
  /** Renvoie un message d'erreur si le compte n'a pas pu être créé ou complété. */
  onDone: (date: Date) => Promise<string | undefined>
}) {
  const monthRef = useRef<TextInput>(null)
  const yearRef = useRef<TextInput>(null)
  const form = useAppForm({
    defaultValues: { day: '', month: '', year: '' },
    validators: {
      onSubmit: ({ value }) => {
        const date = parseBirthDate(value.day, value.month, value.year)
        return !date || date > new Date()
          ? 'Cette date n’existe pas. Saisis le jour, le mois et l’année, ex. 14 07 2004.'
          : undefined
      },
    },
    onSubmit: async ({ value, formApi }) => {
      const date = parseBirthDate(value.day, value.month, value.year)
      const failure = date ? await onDone(date) : undefined
      if (failure) formApi.setErrorMap({ onSubmit: { form: failure, fields: {} } })
    },
  })

  return (
    <Frame
      title="Ta date de naissance"
      onBack={onBack}
      progress={1}
      footer={
        <form.AppForm>
          <StepAction>
            <form.SubmitButton label="Continuer" />
          </StepAction>
        </form.AppForm>
      }
    >
      <Typography>
        Lucko est ouvert dès {MIN_AGE} ans. Ta date de naissance règle ce que ton compte permet,
        elle n’est jamais affichée.
      </Typography>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <form.AppField name="day">
            {(field) => <field.Digits label="Jour" placeholder="JJ" length={2} next={monthRef} />}
          </form.AppField>
        </View>
        <View style={{ flex: 1 }}>
          <form.AppField name="month">
            {(field) => (
              <field.Digits
                ref={monthRef}
                label="Mois"
                placeholder="MM"
                length={2}
                next={yearRef}
              />
            )}
          </form.AppField>
        </View>
        <View style={{ flex: 1.6 }}>
          <form.AppField name="year">
            {(field) => (
              <field.Digits
                ref={yearRef}
                label="Année"
                placeholder="AAAA"
                length={4}
                onSubmitEditing={() => void form.handleSubmit()}
              />
            )}
          </form.AppField>
        </View>
      </View>
      <form.AppForm>
        <form.FormError />
      </form.AppForm>
    </Frame>
  )
}

const OUTCOMES: Record<
  AgeRegime,
  { title: string; text: string; tone: 'rating' | 'room' | 'venue' }
> = {
  adult: {
    title: 'C’est parti',
    text: 'Il reste tes jeux, ta ville et ton pseudo. Ensuite, tu vois les parties près de chez toi.',
    tone: 'venue',
  },
  minor: {
    title: 'C’est parti',
    text: 'Ton compte est protégé : pas de messages privés d’adultes inconnus, pas de parties à domicile et ta ville exacte reste cachée.',
    tone: 'venue',
  },
  'parental-consent': {
    title: 'Un parent doit valider',
    text: 'Avant 15 ans, la loi demande l’accord d’un parent pour créer ton compte. À l’étape suivante, indique son e-mail : il recevra un lien pour valider.',
    tone: 'rating',
  },
  'too-young': {
    title: `Reviens à ${MIN_AGE} ans`,
    text: `Lucko est réservé aux joueurs de ${MIN_AGE} ans et plus. Aucun compte n’a été créé et ta date de naissance n’est pas conservée.`,
    tone: 'room',
  },
}

function Outcome({
  regime,
  sentTo,
  onRestart,
}: {
  regime: AgeRegime
  /** Adresse à confirmer, pour un compte créé par e-mail (LKO-22). */
  sentTo?: string
  onRestart: () => void
}) {
  const o = OUTCOMES[regime]
  return (
    <Frame
      title={o.title}
      footer={
        regime === 'too-young' ? (
          <StepButton label="Revenir à l’accueil" kind="ghost" onPress={onRestart} />
        ) : (
          <StepButton
            label="Continuer"
            onPress={() =>
              regime === 'parental-consent' ? router.replace('/parental-consent') : goNext()
            }
          />
        )
      }
    >
      <Note tone={o.tone}>{o.text}</Note>
      {sentTo && regime !== 'too-young' ? (
        <Typography>
          On t’a envoyé un e-mail à {sentTo} : ouvre le lien pour pouvoir créer des rooms et écrire
          dans les chats.
        </Typography>
      ) : null}
    </Frame>
  )
}
