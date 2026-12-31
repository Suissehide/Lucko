import { useEffect, useImperativeHandle, useRef } from 'react'
import {
  type CaptchaHandle,
  type CaptchaProps,
  captchaHeaders,
  TURNSTILE_SCRIPT,
} from './Captcha.types'

interface Turnstile {
  render(box: HTMLElement, options: Record<string, unknown>): string
  remove(widget: string): void
}

let script: Promise<Turnstile | undefined> | undefined
function loadTurnstile() {
  script ??= new Promise((resolve) => {
    const tag = document.createElement('script')
    tag.src = TURNSTILE_SCRIPT
    tag.onload = () => resolve((window as { turnstile?: Turnstile }).turnstile)
    tag.onerror = () => {
      // Réseau coupé ou bloqueur : nouvel essai au prochain envoi
      script = undefined
      tag.remove()
      resolve(undefined)
    }
    document.head.append(tag)
  })
  return script
}

/** Vérification anti-robot Cloudflare Turnstile (LKO-22) : invisible, sauf si Cloudflare demande une action. */
export function Captcha({ siteKey, ref }: CaptchaProps) {
  const box = useRef<HTMLDivElement>(null)
  const remove = useRef<(() => void) | undefined>(undefined)

  useEffect(() => {
    if (siteKey) void loadTurnstile()
    return () => remove.current?.()
  }, [siteKey])

  useImperativeHandle(
    ref,
    (): CaptchaHandle => ({
      async headers() {
        const turnstile = siteKey ? await loadTurnstile() : undefined
        if (!turnstile || !box.current) return {}
        const container = box.current
        remove.current?.()
        return captchaHeaders(
          await new Promise<string | undefined>((resolve) => {
            const fail = () => {
              resolve(undefined)
              return true
            }
            const widget = turnstile.render(container, {
              sitekey: siteKey,
              appearance: 'interaction-only',
              language: 'fr',
              retry: 'never',
              callback: resolve,
              'error-callback': fail,
              'timeout-callback': fail,
              'unsupported-callback': fail,
            })
            remove.current = () => {
              turnstile.remove(widget)
              remove.current = undefined
            }
          }),
        )
      },
    }),
    [siteKey],
  )

  return siteKey ? <div ref={box} /> : null
}
