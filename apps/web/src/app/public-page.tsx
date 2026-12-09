import { ArrowLeft, Smartphone } from 'lucide-react'
import type { ReactNode } from 'react'
import { appUrl } from '@/lib/public-api'
import s from './public-page.module.css'
import { Footer } from './site-footer'

/** Page publique du site (LKO-64) : retour, contenu, bandeau « Ouvrir dans l'app », pied de page. */
export function PublicPage({
  back,
  appPath,
  children,
}: {
  back: { href: string; label: string }
  /** Écran équivalent de l'app ; sur téléphone avec l'app installée, le lien court l'ouvre déjà. */
  appPath: string
  children: ReactNode
}) {
  return (
    <div className={s.page}>
      <main className={s.main}>
        <a className={`lk-small ${s.back}`} href={back.href}>
          <ArrowLeft size={14} strokeWidth={2.5} aria-hidden />
          {back.label}
        </a>
        {children}
        <div className={`lk-card ${s.appBanner}`}>
          <span>
            <strong>Lucko, où jouer ce soir.</strong> Inscris-toi, discute avec les joueurs et
            retrouve tes parties dans l’app.
          </span>
          <a className="lk-btn lk-btn--ink lk-btn--sm" href={appUrl + appPath}>
            <Smartphone size={16} aria-hidden />
            Ouvrir dans l’app
          </a>
        </div>
      </main>
      <Footer />
    </div>
  )
}

/** Petite carte « libellé / valeur » (date, lieu, places…). */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={`lk-card ${s.fact}`}>
      <span className="lk-label">{label}</span>
      <strong>{children}</strong>
    </div>
  )
}

export { s as publicStyles }
