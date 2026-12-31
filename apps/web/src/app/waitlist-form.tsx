'use client'
import { createApiClient } from '@lucko/api-client'
import { Captcha, type CaptchaHandle } from '@lucko/design-system'
import { joinWaitlistSchema } from '@lucko/shared'
import { type FormEvent, useRef, useState } from 'react'
import s from './landing.module.css'

const api = createApiClient(process.env.NEXT_PUBLIC_API_URL ?? 'http://lucko.localhost:3009')

type Status = { tone: 'ok' | 'err'; message: string } | null

/** Inscription à la liste d'attente : même schéma Zod que l'API, puis POST /waitlist. */
export function WaitlistForm() {
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState<Status>(null)
  const captcha = useRef<CaptchaHandle>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const parsed = joinWaitlistSchema.safeParse({
      email: form.get('email'),
      city: form.get('city'),
      digitalMajority: form.get('digitalMajority') === 'on',
    })
    if (!parsed.success) {
      setStatus({ tone: 'err', message: parsed.error.issues[0]?.message ?? 'Données invalides' })
      return
    }
    setSending(true)
    const { error, response } = await api
      .POST('/waitlist', { body: parsed.data, headers: await captcha.current?.headers() })
      .catch(() => ({ error: true, response: undefined }))
    setSending(false)
    const tooMany = response?.status === 429
    const robot = response?.status === 403
    setStatus(
      error
        ? {
            tone: 'err',
            message: tooMany
              ? 'Trop d’inscriptions depuis ta connexion : réessaie dans quelques minutes.'
              : robot
                ? 'La vérification anti-robot a échoué, réessaie.'
                : 'Inscription impossible pour le moment, réessaie plus tard.',
          }
        : {
            tone: 'ok',
            message: 'C’est noté ! On te prévient dès que Lucko arrive près de chez toi.',
          },
    )
  }

  if (status?.tone === 'ok') {
    return (
      <p className={s.success} role="status">
        {status.message}
      </p>
    )
  }

  return (
    <form className={s.form} onSubmit={submit} noValidate>
      <label className={s.field}>
        <span className="lk-label">E-mail</span>
        <input
          className="lk-field"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="toi@exemple.fr"
          required
        />
      </label>
      <label className={s.field}>
        <span className="lk-label">Ta ville (facultatif)</span>
        <input
          className="lk-field"
          name="city"
          autoComplete="address-level2"
          placeholder="Lyon, Lille, Toulouse…"
          maxLength={80}
        />
      </label>
      <label className={s.check}>
        <input type="checkbox" name="digitalMajority" />
        <span>J’ai 15 ans ou plus</span>
      </label>
      <Captcha ref={captcha} siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} />
      {status ? (
        <p className={s.error} role="alert">
          {status.message}
        </p>
      ) : null}
      <button className="lk-btn lk-btn--room" type="submit" disabled={sending}>
        {sending ? 'Envoi…' : 'Rejoindre la liste'}
      </button>
      <p className="lk-small">
        Ton e-mail sert uniquement à te prévenir du lancement de Lucko (
        <a href="/privacy">confidentialité</a>).
      </p>
    </form>
  )
}
