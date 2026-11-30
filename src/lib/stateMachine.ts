// Machine d'état des réservations (LOT 2)
// Définit les transitions autorisées côté client (miroir du trigger SQL)

import type { BookingStatus, StatusTransition } from '../types/booking';

export const BOOKING_TRANSITIONS: StatusTransition[] = [
  { from: 'draft',              to: ['pending', 'cancelled'],                         actorAllowed: ['client'] },
  { from: 'pending',            to: ['accepted', 'rejected', 'quote_pending', 'cancelled'],
                                                                                      actorAllowed: ['artisan', 'client'] },
  { from: 'accepted',           to: ['scheduled', 'quote_pending', 'cancelled', 'in_progress'],
                                                                                      actorAllowed: ['artisan'] },
  { from: 'rejected',           to: ['pending', 'closed'],                            actorAllowed: ['artisan', 'admin'] },
  { from: 'quote_pending',      to: ['quote_sent', 'cancelled'],                      actorAllowed: ['artisan'] },
  { from: 'quote_sent',         to: ['quote_accepted', 'rejected', 'quote_pending', 'cancelled'],
                                                                                      actorAllowed: ['client', 'artisan'] },
  { from: 'quote_accepted',     to: ['scheduled', 'cancelled'],                       actorAllowed: ['artisan', 'client'] },
  { from: 'scheduled',          to: ['on_the_way', 'cancelled'],                      actorAllowed: ['artisan', 'client'] },
  { from: 'on_the_way',         to: ['arrived', 'cancelled'],                         actorAllowed: ['artisan'] },
  { from: 'arrived',            to: ['in_progress', 'cancelled'],                     actorAllowed: ['artisan'] },
  { from: 'in_progress',        to: ['completion_pending', 'disputed'],               actorAllowed: ['artisan'] },
  { from: 'completion_pending', to: ['completed', 'disputed', 'in_progress'],         actorAllowed: ['client', 'admin'] },
  { from: 'completed',          to: ['closed', 'disputed'],                           actorAllowed: ['client', 'artisan', 'admin'] },
  { from: 'cancelled',          to: ['closed'],                                        actorAllowed: ['admin'] },
  { from: 'disputed',           to: ['completed', 'cancelled', 'closed'],             actorAllowed: ['admin'] },
];

const TERMINAL_STATES: BookingStatus[] = ['closed'];

const TRANSITIONS_MAP = new Map<BookingStatus, StatusTransition>(
  BOOKING_TRANSITIONS.map(t => [t.from, t])
);

export function canTransition(
  from: BookingStatus,
  to: BookingStatus,
  actor: 'client' | 'artisan' | 'admin'
): boolean {
  if (TERMINAL_STATES.includes(from)) return false;
  const transition = TRANSITIONS_MAP.get(from);
  if (!transition) return false;
  return transition.to.includes(to) && transition.actorAllowed.includes(actor);
}

export function getAllowedTransitions(
  from: BookingStatus,
  actor: 'client' | 'artisan' | 'admin'
): BookingStatus[] {
  if (TERMINAL_STATES.includes(from)) return [];
  const transition = TRANSITIONS_MAP.get(from);
  if (!transition || !transition.actorAllowed.includes(actor)) return [];
  return transition.to;
}

export function isTerminalStatus(status: BookingStatus): boolean {
  return TERMINAL_STATES.includes(status);
}

export function isActiveBooking(status: BookingStatus): boolean {
  return !['cancelled', 'closed', 'rejected', 'disputed'].includes(status);
}

export function requiresReason(from: BookingStatus, to: BookingStatus): boolean {
  if (to === 'cancelled' || to === 'rejected' || to === 'disputed') return true;
  return false;
}

// Libellés des actions (affichage boutons)
export const TRANSITION_LABELS: Partial<Record<BookingStatus, string>> = {
  accepted:           'Accepter',
  rejected:           'Refuser',
  cancelled:          'Annuler',
  quote_pending:      'Demander un devis',
  quote_sent:         'Envoyer le devis',
  quote_accepted:     'Accepter le devis',
  scheduled:          'Planifier',
  on_the_way:         'Je suis en route',
  arrived:            'Je suis arrivé',
  in_progress:        'Démarrer l\'intervention',
  completion_pending: 'Terminer l\'intervention',
  completed:          'Confirmer la fin',
  closed:             'Clôturer',
};
