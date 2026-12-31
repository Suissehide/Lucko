// Clés TanStack Query : un objet par entité, un fichier par entité dans src/queries/.
// Une requête paramétrée ajoute ses paramètres après la clé : [AGENDA.GET, 'past'].
export const ME = {
  GET: 'me',
  UPDATE: 'update_me',
  SET_BIRTH_DATE: 'set_me_birth_date',
  SET_AVATAR: 'set_me_avatar',
  DELETE: 'delete_me',
  RESEND_VERIFICATION: 'resend_verification',
  ACCEPT_HOME_SAFETY: 'accept_home_safety',
} as const

export const PARENTAL_CONSENT = {
  MINE: 'my_parental_consent',
  REQUEST: 'request_parental_consent',
  GET: 'parental_consent',
  GRANT: 'grant_parental_consent',
  CHILDREN: 'my_children',
  WITHDRAW: 'withdraw_parental_consent',
} as const

export const BLOCKS = {
  GET: 'blocks',
  UNBLOCK: 'unblock_player',
} as const

export const AGENDA = {
  GET: 'agenda',
} as const

export const EXPLORE = {
  TONIGHT: 'explore_tonight',
  VENUES: 'explore_venues',
  CITY_AGENDA: 'explore_city_agenda',
  NEARBY_COUNT: 'explore_nearby_count',
  MAP_VENUES: 'explore_map_venues',
} as const

export const EVENT = {
  GET: 'event',
  REGISTER: 'register_event',
  UNREGISTER: 'unregister_event',
  REPORT: 'report_event',
} as const

/** Espace gérant (LKO-61) : événements publiés par le lieu. */
export const VENUE_EVENTS = {
  LIST: 'venue_events',
  CREATE: 'create_venue_event',
  UPDATE: 'update_venue_event',
  CANCEL: 'cancel_venue_event',
} as const

export const VENUE = {
  GET: 'venue',
} as const

/** Lieux suivis (LKO-63) et « Remplir ce soir » (LKO-93). */
export const VENUE_FOLLOW = {
  MINE: 'followed_venues',
  FOLLOW: 'follow_venue',
  NOTIFY: 'follow_venue_notify',
} as const

export const FILL_TONIGHT = {
  GET: 'fill_tonight',
  PREVIEW: 'fill_tonight_preview',
  SEND: 'fill_tonight_send',
} as const

/** Équipe du lieu (LKO-169) et « C'est mon lieu » (LKO-172). */
export const VENUE_STAFF = {
  LIST: 'venue_staff',
  ADD: 'add_venue_staff',
  SET_ROLE: 'set_venue_staff_role',
  REMOVE: 'remove_venue_staff',
  LEAVE: 'leave_venue_staff',
  MY_CLAIM: 'my_venue_claim',
  CLAIM: 'claim_venue',
  PROPOSE: 'propose_venue',
} as const

/** Espace lieu : fiche tenue par le gérant (LKO-175 à 178) et accueil « Ce soir » (LKO-180). */
export const VENUE_MANAGE = {
  GET: 'venue_manage',
  UPDATE: 'update_venue_manage',
  SET_HOURS: 'set_venue_hours',
  ADD_CLOSURE: 'add_venue_closure',
  REMOVE_CLOSURE: 'remove_venue_closure',
  ADD_PHOTO: 'add_venue_photo',
  REMOVE_PHOTO: 'remove_venue_photo',
  ORDER_PHOTOS: 'order_venue_photos',
  SET_GAMES: 'set_venue_games',
  TONIGHT: 'venue_tonight',
} as const

/** Tournois (LKO-65 à 68) : pilotage par le lieu, vue joueur, écran TV. */
export const TOURNAMENT = {
  ORGA: 'tournament_orga',
  PLAYER: 'tournament_player',
  TV: 'tournament_tv',
  SETTINGS: 'tournament_settings',
  PLAYER_UPDATE: 'tournament_player_update',
  START: 'tournament_start',
  TIMER: 'tournament_timer',
  RESULT: 'tournament_result',
  NEXT: 'tournament_next_round',
  DROP: 'tournament_drop',
  CLOSE: 'tournament_close',
  TV_TOKEN: 'tournament_tv_token',
  DECKLIST: 'tournament_decklist',
  MY_DROP: 'tournament_my_drop',
  POD_RESULT: 'tournament_pod_result',
  PENALTY: 'tournament_penalty',
  QR_CHECK_IN: 'tournament_qr_check_in',
  REPORT: 'tournament_report',
  CONFIRM: 'tournament_confirm',
} as const

/** Ligues maison d'un lieu (LKO-70). */
export const LEAGUE = {
  LIST: 'league_list',
  VENUE_LIST: 'league_venue_list',
  GET: 'league_get',
  SAVE: 'league_save',
  CLOSE: 'league_close',
} as const

/** Back-office : équipe d'un lieu (LKO-168) et revendications (LKO-173). */
export const ADMIN_VENUE_STAFF = {
  LIST: 'admin_venue_staff',
  SET: 'admin_set_venue_staff',
  REMOVE: 'admin_remove_venue_staff',
  CLAIMS: 'admin_venue_claims',
  DECIDE: 'admin_decide_venue_claim',
} as const

export const GEOCODE = {
  SEARCH: 'geocode_search',
  SUGGEST: 'geocode_suggest',
  REVERSE: 'geocode_reverse',
  ADDRESS: 'geocode_address',
  PLACES: 'geocode_places',
} as const

export const GAMES = {
  LIST: 'games',
} as const

export const ROOM = {
  CREATE: 'create_room',
  QUOTA: 'room_quota',
  GET: 'room',
  ADDRESS: 'room_address',
  JOIN: 'join_room',
  LEAVE: 'leave_room',
  DECIDE: 'decide_room_candidate',
  HOST_ACTION: 'room_host_action',
} as const

export const PLAY_INTENTS = {
  GET: 'play_intents',
  SET: 'set_play_intents',
  DEMAND: 'games_demand',
} as const

export const MY_GAMES = {
  GET: 'my_games',
  SET: 'set_my_games',
} as const

export const ADMIN = {
  OSM_VENUE: 'admin_osm_venue',
  CREATE_VENUE: 'admin_create_venue',
  DASHBOARD: 'admin_dashboard',
  ACTIONS: 'admin_actions',
  REPORTS: 'admin_reports',
  RESOLVE_REPORT: 'admin_resolve_report',
  HIDE_EVENT: 'admin_hide_event',
  USERS: 'admin_users',
  USER: 'admin_user',
  SUSPEND: 'admin_suspend',
  UNSUSPEND: 'admin_unsuspend',
  AVATARS: 'admin_avatars',
  REVIEW_AVATAR: 'admin_review_avatar',
  VENUE_PHOTOS: 'admin_venue_photos',
  REVIEW_VENUE_PHOTO: 'admin_review_venue_photo',
  VENUES: 'admin_venues',
  UPDATE_VENUE: 'admin_update_venue',
  EVENTS: 'admin_events',
  SAVE_EVENT: 'admin_save_event',
  CANCEL_EVENT: 'admin_cancel_event',
  GAMES: 'admin_games',
  MERGE_GAMES: 'admin_merge_games',
  SAVE_GAME: 'admin_save_game',
  DELETE_GAME: 'admin_delete_game',
  WAITLIST: 'admin_waitlist',
  FEEDBACK: 'admin_feedback',
  UPDATE_FEEDBACK: 'admin_update_feedback',
} as const

export const CHAT = {
  LIST: 'chats',
  MESSAGES: 'chat_messages',
  SEND: 'send_chat_message',
  DELETE: 'delete_chat_message',
  REPORT: 'report_chat_message',
  READ: 'read_chat',
  MUTE: 'mute_chat',
} as const

export const CHECKIN = {
  QR_TOKEN: 'qr_token',
  SCAN: 'scan_qr',
  PERK: 'venue_perk',
  SET_PERK: 'set_venue_perk',
} as const

/** Pointage des présents (LKO-78) : par l'hôte d'une room ou le staff du lieu. */
export const ATTENDANCE = {
  ROOM: 'room_attendance',
  VENUE: 'venue_attendance',
  MARK: 'mark_attendance',
} as const

/** Venues facturables d'un lieu partenaire (LKO-79). */
export const BILLING = {
  VISITS: 'venue_visits',
  DISPUTE: 'dispute_visit',
  ADMIN_DISPUTES: 'admin_visit_disputes',
  DECIDE: 'decide_visit',
} as const

/** XP de participation et niveaux (LKO-89). */
export const XP = {
  GET: 'my_xp',
} as const

/** Résultats des rooms classées (LKO-83) : saisie, vote des présents, arbitrage. */
export const RESULTS = {
  ROOM: 'room_result',
  SUBMIT: 'submit_result',
  CONFIRM: 'confirm_result',
  DISPUTE: 'dispute_result',
  VENUE_DISPUTES: 'venue_result_disputes',
  ADMIN_DISPUTES: 'admin_result_disputes',
  DECIDE: 'decide_result',
} as const

/** Retours utilisateurs envoyés depuis l'app (LKO-166). */
export const FEEDBACK = {
  SEND: 'send_feedback',
} as const
