import type { IntentKind } from './intents';

/**
 * Offline capability classification for every IntentKind in src/lib/intents.ts.
 *
 * | IntentKind           | Offline-safe | Reasoning                                                        |
 * | -------------------- | ------------ | ---------------------------------------------------------------- |
 * | alarm                | YES (true)   | Local alarm / timer saved & triggered on device                  |
 * | reminder             | YES (true)   | Local reminder persisted in browser storage                      |
 * | open_app             | YES (true)   | Opens an installed local app on the device                       |
 * | call                 | YES (true)   | Places a cellular call via local contact lookup / tel: link      |
 * | settings_toggle      | YES (true)   | Toggles local device settings (Wi-Fi, Bluetooth, Torch, DND)     |
 * | calendar_read        | YES (true)   | Reads locally stored reminders / schedule                        |
 * | read_notifications   | YES (true)   | Reads local activity updates                                     |
 * | delete               | YES (true)   | Cancels local alarm or removes local reminder                    |
 * | correction           | YES (true)   | Updates local conversation memory / active confirmation state    |
 * | greeting             | YES (true)   | Local conversational greeting                                    |
 * | capabilities         | YES (true)   | Lists assistant capabilities locally                             |
 * | stop                 | YES (true)   | Stops the local voice loop                                       |
 * | pay                  | NO (false)   | Payments / gateways / verification sync require network access   |
 * | send_message         | NO (false)   | Sending WhatsApp / SMS messages requires network / relay         |
 * | weather              | NO (false)   | Live weather forecasts and web search require internet           |
 * | music                | NO (false)   | Streaming music playback requires internet connection            |
 * | form_fill            | NO (false)   | Filling / submitting external web forms requires internet        |
 * | class_update         | NO (false)   | Submitting class / attendance updates requires internet          |
 * | unknown              | NO (false)   | Open-ended / unrecognized queries route to Gemini/cloud AI       |
 */
const OFFLINE_INTENT_AVAILABILITY: Record<IntentKind, boolean> = {
  alarm: true,
  reminder: true,
  open_app: true,
  call: true,
  settings_toggle: true,
  calendar_read: true,
  read_notifications: true,
  delete: true,
  correction: true,
  greeting: true,
  capabilities: true,
  stop: true,
  daily_brief: true,
  clean_words: true,
  memory_save: true,
  pay: false,
  send_message: false,
  weather: false,
  music: false,
  form_fill: false,
  class_update: false,
  unknown: false,
};

const ROMAN_URDU_OFFLINE_NOTICE = 'internet nahi hai';

export function isOnline(override?: boolean): boolean {
  if (typeof override === 'boolean') {
    return override;
  }
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

export function isIntentAvailableOffline(kind: string): boolean {
  return Boolean(OFFLINE_INTENT_AVAILABILITY[kind as IntentKind]);
}

export function getOfflineNotice(lang: string): string {
  const normalized = (lang || '').trim().toLowerCase();

  if (
    normalized === 'ur-pk-roman' ||
    normalized === 'ur-roman' ||
    normalized === 'roman urdu' ||
    normalized === 'roman-urdu'
  ) {
    return ROMAN_URDU_OFFLINE_NOTICE;
  }
  if (normalized === 'ur' || normalized.startsWith('ur-') || normalized === 'urdu') {
    return 'internet nahi hai';
  }
  if (normalized === 'en' || normalized.startsWith('en-') || normalized === 'english') {
    return 'There is no internet connection.';
  }
  if (normalized === 'ar' || normalized.startsWith('ar-') || normalized === 'arabic') {
    return 'لا يوجد اتصال بالإنترنت.';
  }
  if (normalized === 'fr' || normalized.startsWith('fr-') || normalized === 'french') {
    return "Il n'y a pas de connexion Internet.";
  }
  if (normalized === 'es' || normalized.startsWith('es-') || normalized === 'spanish') {
    return 'No hay conexión a Internet.';
  }
  if (normalized === 'hi' || normalized.startsWith('hi-') || normalized === 'hindi') {
    return 'इंटरनेट कनेक्शन नहीं है।';
  }
  if (normalized === 'pa' || normalized.startsWith('pa-') || normalized === 'punjabi') {
    return 'ਇੰਟਰਨੈੱਟ ਕਨੈਕਸ਼ਨ ਨਹੀਂ ਹੈ।';
  }

  return ROMAN_URDU_OFFLINE_NOTICE;
}

export function getOfflineBadgeText(lang: string): string {
  const normalized = (lang || '').trim().toLowerCase();

  if (
    normalized === 'ur' ||
    normalized.startsWith('ur-') ||
    normalized === 'urdu' ||
    normalized === 'roman urdu' ||
    normalized === 'roman-urdu'
  ) {
    return 'Offline — internet nahi hai';
  }
  if (normalized === 'ar' || normalized.startsWith('ar-') || normalized === 'arabic') {
    return 'غير متصل — المهام المحلية فقط';
  }
  if (normalized === 'fr' || normalized.startsWith('fr-') || normalized === 'french') {
    return 'Hors ligne — tâches locales uniquement';
  }
  if (normalized === 'es' || normalized.startsWith('es-') || normalized === 'spanish') {
    return 'Sin conexión — solo tareas locales';
  }
  if (normalized === 'hi' || normalized.startsWith('hi-') || normalized === 'hindi') {
    return 'ऑफ़लाइन — केवल ऑफ़लाइन कार्य काम करेंगे';
  }
  if (normalized === 'pa' || normalized.startsWith('pa-') || normalized === 'punjabi') {
    return 'ਆਫ਼ਲਾਈਨ — ਸਿਰਫ਼ ਆਫ਼ਲਾਈਨ ਕੰਮ ਚੱਲਣਗੇ';
  }

  return 'Offline — only offline tasks work';
}
