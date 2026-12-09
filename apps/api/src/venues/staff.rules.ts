import type { VenueStaffRole } from '@lucko/shared'
import { isSuspended } from '../admin/admin.rules'
import { isMinor } from '../common/minors.rules'
import { mailHtml } from '../mail/mail.layout'

// Accès à l'espace lieu (LKO-168 à 173) : qui peut entrer dans l'équipe d'un lieu, qui peut en sortir.

type Member = { userId: string; role: VenueStaffRole }

type Candidate = {
  birthDate: Date | null
  parentId: string | null
  suspendedAt: Date | null
  suspendedUntil: Date | null
}

/** Raison pour laquelle ce compte ne peut pas rejoindre l'équipe d'un lieu, ou null s'il le peut. */
export function staffCandidateError(user: Candidate, now = new Date()) {
  if (isSuspended(user, now)) return 'Ce compte est suspendu'
  // Régime mineurs : un mineur ne scanne pas, ne pointe pas, ne voit pas la liste des joueurs du soir
  if (isMinor({ id: '', ...user }, now))
    return 'Un mineur ne peut pas faire partie de l’équipe d’un lieu'
  return null
}

/**
 * Raison pour laquelle on ne peut pas passer `userId` au rôle `role` (null = le retirer de l'équipe),
 * ou null si c'est possible. Un lieu qui a un gérant le garde : le dernier gérant ne peut ni partir,
 * ni passer staff ; seul un admin le peut (fiche abandonnée, compte usurpé).
 */
export function staffChangeError(
  staff: Member[],
  userId: string,
  role: VenueStaffRole | null,
  byAdmin: boolean,
) {
  const member = staff.find((m) => m.userId === userId)
  if (!member) return 'Ce joueur ne fait pas partie de l’équipe'
  if (byAdmin || member.role !== 'MANAGER' || role === 'MANAGER') return null
  const managers = staff.filter((m) => m.role === 'MANAGER').length
  return managers <= 1 ? 'Le lieu doit garder au moins un gérant' : null
}

/** Raison pour laquelle le joueur ne peut pas revendiquer ce lieu (LKO-172), ou null. */
export function claimError(venue: { status: string }, alreadyStaff: boolean, pending: boolean) {
  if (venue.status !== 'PUBLISHED') return 'Ce lieu n’est pas encore publié'
  if (alreadyStaff) return 'Tu fais déjà partie de l’équipe de ce lieu'
  if (pending) return 'Ta demande est déjà en cours de vérification'
  return null
}

const greeting = (pseudo: string | null) => (pseudo ? `Bonjour ${pseudo},` : 'Bonjour,')

/** E-mail au joueur dont la revendication est tranchée (LKO-173). */
export function claimDecisionMail(
  pseudo: string | null,
  venueName: string,
  approved: boolean,
  reason: string,
) {
  if (approved)
    return {
      subject: `Tu gères maintenant ${venueName} sur Lucko`,
      html: mailHtml({
        preheader: `Ta demande pour ${venueName} est acceptée.`,
        tone: 'warning',
        verdict: 'Demande acceptée',
        headline: venueName,
        greeting: greeting(pseudo),
        paragraphs: [
          'L’équipe Lucko a vérifié ta demande : tu es maintenant gérant de ce lieu.',
          'Dans l’app, ouvre ton profil, rubrique « Mon lieu » : tu peux publier tes soirées et tournois, et inviter ton équipe.',
        ],
      }),
    }
  return {
    subject: `Ta demande pour ${venueName} sur Lucko`,
    html: mailHtml({
      preheader: reason,
      tone: 'danger',
      verdict: 'Demande refusée',
      headline: venueName,
      greeting: greeting(pseudo),
      paragraphs: ['L’équipe Lucko n’a pas pu confirmer que tu gères ce lieu.'],
      quote: { label: 'Le message de l’équipe', text: reason },
      closing:
        'Tu peux refaire une demande avec plus de détails, ou nous écrire à contact@lucko.fr.',
    }),
  }
}
