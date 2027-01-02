import { useImperativeHandle, useRef, useState } from 'react'
import { View } from 'react-native'
import { WebView } from 'react-native-webview'
import { SITE_URL } from '../organisms/SiteFooter'
import {
  type CaptchaHandle,
  type CaptchaProps,
  captchaHeaders,
  TURNSTILE_SCRIPT,
} from './Captcha.types'

const page = (siteKey: string) => `<!doctype html>
<meta name="viewport" content="width=device-width,initial-scale=1">
<body style="margin:0"><div id="box"></div>
<script>
  const send = (type, token) => window.ReactNativeWebView.postMessage(JSON.stringify({ type, token }))
  const fail = () => { send('done'); return true }
  function start() {
    turnstile.render('#box', {
      sitekey: ${JSON.stringify(siteKey)},
      appearance: 'interaction-only',
      language: 'fr',
      retry: 'never',
      callback: (token) => send('done', token),
      'before-interactive-callback': () => send('show'),
      'error-callback': fail,
      'timeout-callback': fail,
      'unsupported-callback': fail,
    })
  }
</script>
<script src="${TURNSTILE_SCRIPT}" onload="start()" onerror="fail()"></script>`

/** Turnstile n'a pas de version native : page web minimale, montée le temps de la vérification (LKO-22). */
export function Captcha({ siteKey, ref }: CaptchaProps) {
  const [run, setRun] = useState(0)
  const [shown, setShown] = useState(false)
  const resolve = useRef<((token?: string) => void) | undefined>(undefined)

  const finish = (token?: string) => {
    resolve.current?.(token)
    resolve.current = undefined
    setRun(0)
    setShown(false)
  }

  useImperativeHandle(
    ref,
    (): CaptchaHandle => ({
      async headers() {
        if (!siteKey) return {}
        return captchaHeaders(
          await new Promise<string | undefined>((done) => {
            resolve.current?.()
            resolve.current = done
            setRun((n) => n + 1)
          }),
        )
      },
    }),
    [siteKey],
  )

  if (!siteKey || !run) return null
  return (
    <View style={shown ? { height: 70 } : { height: 1, opacity: 0 }}>
      <WebView
        key={run}
        // Le domaine du site doit être autorisé dans le widget Cloudflare
        source={{ html: page(siteKey), baseUrl: SITE_URL }}
        // Turnstile ouvre ses cadres en about:blank et about:srcdoc
        originWhitelist={['https://*', 'http://*', 'about:*']}
        scrollEnabled={false}
        style={{ backgroundColor: 'transparent' }}
        onMessage={({ nativeEvent }) => {
          const { type, token } = JSON.parse(nativeEvent.data) as { type: string; token?: string }
          if (type === 'show') setShown(true)
          else finish(token)
        }}
        onError={() => finish()}
      />
    </View>
  )
}
