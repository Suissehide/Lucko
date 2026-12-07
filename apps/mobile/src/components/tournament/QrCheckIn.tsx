import { Banner, Button, colors, TextField, Typography } from '@lucko/design-system'
import { MANUAL_CODE } from '@lucko/shared'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { useRef, useState } from 'react'
import { Platform, View } from 'react-native'

/**
 * Check-in au tournoi par le QR Lucko du joueur (LKO-65), ou son code à 6 chiffres quand il n'y a
 * pas de caméra (ordinateur de l'orga). Un scan à la fois ; le résultat s'affiche sous le lecteur.
 */
export function QrCheckIn({
  onScan,
  busy,
  error,
  done,
  onNext,
}: {
  onScan: (token: string) => void
  busy: boolean
  error?: string
  /** Pseudo du joueur pointé par le dernier scan */
  done?: string
  onNext: () => void
}) {
  const [permission, requestPermission] = useCameraPermissions()
  const [code, setCode] = useState('')
  // La caméra signale le même QR plusieurs fois avant le rendu suivant : un seul envoi
  const locked = useRef(false)
  const camera = Platform.OS !== 'web' && permission?.granted
  const submit = () => {
    const clean = code.replace(/\s/g, '')
    if (MANUAL_CODE.test(clean)) onScan(clean)
  }
  const next = () => {
    locked.current = false
    setCode('')
    onNext()
  }

  if (done || error)
    return (
      <View style={{ gap: 10 }}>
        <Banner tone={error ? 'err' : 'ok'} message={error ?? `${done} est pointé.`} />
        <View style={{ alignSelf: 'flex-start' }}>
          <Button small kind="ink" label="Scanner le suivant" onPress={next} />
        </View>
      </View>
    )

  return (
    <View style={{ gap: 10 }}>
      {Platform.OS !== 'web' && permission && !permission.granted ? (
        <Banner
          tone="warn"
          message="Autorise la caméra pour scanner le QR Lucko des joueurs, ou saisis leur code."
          action={permission.canAskAgain ? 'Autoriser' : undefined}
          onAction={permission.canAskAgain ? () => void requestPermission() : undefined}
        />
      ) : null}
      {camera ? (
        <View
          style={{
            aspectRatio: 1,
            width: '100%',
            maxWidth: 320,
            borderRadius: 16,
            overflow: 'hidden',
            borderWidth: 2,
            borderColor: colors.ink,
          }}
        >
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => {
              if (locked.current) return
              locked.current = true
              onScan(data)
            }}
          />
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, maxWidth: 420 }}>
        <View style={{ flex: 1 }}>
          <TextField
            label="Code du joueur"
            help="Affiché sous son QR Lucko, dans l’app"
            placeholder="482 913"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            maxLength={7}
            onSubmitEditing={submit}
          />
        </View>
        <Button
          label="Pointer"
          kind="venue"
          disabled={busy || !MANUAL_CODE.test(code.replace(/\s/g, ''))}
          onPress={submit}
        />
      </View>
      {busy ? <Typography variant="small">Vérification…</Typography> : null}
    </View>
  )
}
