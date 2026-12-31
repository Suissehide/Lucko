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

/**
 * E-mail aux admins à chaque nouvelle revendication : sans lui, seule la pastille du back-office
 * la signale et la demande attend qu'un admin y passe.
 */
export function claimReceivedMail(
  claim: {
    venueName: string
    city: string
    pseudo: string | null
    email: string
    message: string
    phone: string
  },
  pending: number,
  appUrl: string,
) {
  const who = claim.pseudo ? `${claim.pseudo} (${claim.email})` : claim.email
  return {
    subject: `Nouvelle demande : ${claim.venueName} (${claim.city})`,
    html: mailHtml({
      preheader: `${who} demande à gérer ${claim.venueName}.`,
      tone: 'warning',
      verdict: 'Revendication à vérifier',
      headline: claim.venueName,
      greeting: 'Bonjour,',
      paragraphs: [
        `${who} demande à gérer la fiche de ${claim.venueName}, à ${claim.city}.`,
        claim.phone ? `Téléphone indiqué : ${claim.phone}.` : 'Aucun téléphone indiqué.',
        pending > 1
          ? `${pending} demandes attendent une réponse.`
          : 'C’est la seule demande en attente.',
      ],
      quote: { label: 'Son message', text: claim.message },
      action: { label: 'Ouvrir les demandes', href: `${appUrl}/admin/claims` },
      footer: 'Tu reçois cet e-mail parce que tu es admin de Lucko.',
    }),
  }
}

/** Lieux proposés par des joueurs sur 24 h, tous joueurs confondus : au-delà, c'est un abus ou un robot. */
export const PROPOSALS_PER_DAY = 50

/** E-mail aux admins quand un joueur propose un lieu absent de Lucko : la fiche attend dans « À valider ». */
export function venueProposedMail(
  proposal: {
    venueName: string
    address: string
    city: string
    pseudo: string | null
    email: string
    manages: boolean
    message: string
    phone: string
  },
  appUrl: string,
) {
  const who = proposal.pseudo ? `${proposal.pseudo} (${proposal.email})` : proposal.email
  return {
    subject: `Nouveau lieu proposé : ${proposal.venueName} (${proposal.city})`,
    html: mailHtml({
      preheader: `${who} propose d’ajouter ${proposal.venueName}.`,
      tone: 'warning',
      verdict: 'Lieu à valider',
      headline: proposal.venueName,
      greeting: 'Bonjour,',
      paragraphs: [
        `${who} propose d’ajouter ${proposal.venueName}, ${proposal.address}, ${proposal.city}.`,
        proposal.manages
          ? `Il dit gérer ce lieu : sa demande attend dans Revendications. ${
              proposal.phone ? `Téléphone indiqué : ${proposal.phone}.` : 'Aucun téléphone indiqué.'
            }`
          : 'Il ne demande pas à gérer ce lieu.',
        'La fiche n’est pas visible des joueurs tant que tu ne l’as pas publiée.',
      ],
      quote: proposal.manages ? { label: 'Son message', text: proposal.message } : undefined,
      action: { label: 'Ouvrir les lieux à valider', href: `${appUrl}/admin/venues` },
      footer: 'Tu reçois cet e-mail parce que tu es admin de Lucko.',
    }),
  }
}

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
