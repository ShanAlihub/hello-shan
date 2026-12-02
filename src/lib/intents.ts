import { findContact } from './contacts';
import type { AppSettings } from './store';

export const SECURITY_ACTIONS = [
  'pay',
  'send_message',
  'delete',
  'form_fill',
  'class_update',
] as const;

export const ROUTINE_ACTIONS = [
  'reminder',
  'alarm',
  'weather',
  'calendar_read',
  'settings_toggle',
  'read_notifications',
] as const;

export type SecurityAction = (typeof SECURITY_ACTIONS)[number];
export type RoutineAction = (typeof ROUTINE_ACTIONS)[number];

export type IntentKind =
  | SecurityAction
  | RoutineAction
  | 'call'
  | 'open_app'
  | 'music'
  | 'correction'
  | 'greeting'
  | 'capabilities'
  | 'stop'
  | 'unknown';

export type SlotValue = string | number | boolean | undefined;

export interface Intent {
  kind: IntentKind;
  slots: Record<string, SlotValue>;
  confidence: number;
  requiresConfirm: boolean;
}

export interface ActionResult {
  spoken: string;
  done: boolean;
  needsConfirm?: boolean;
  confirmQuestion?: string;
}

export interface MemoryHint {
  shortTerm?: {
    lastContact?: string;
    lastAmount?: number;
    lastMethod?: string;
  };
  lastAgentReply?: string;
}

export function isSecurityAction(kind: IntentKind): kind is SecurityAction {
  return (SECURITY_ACTIONS as readonly string[]).includes(kind);
}

export function isRoutineAction(kind: IntentKind): kind is RoutineAction {
  return (ROUTINE_ACTIONS as readonly string[]).includes(kind);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function stripWakePrefix(text: string, wakeName = 'Hello Shan'): {
  cleaned: string;
  hadWake: boolean;
} {
  const trimmed = text.trim();
  const wake = wakeName.trim() || 'Hello Shan';
  const parts = wake.split(/\s+/).filter(Boolean);
  const shortName = parts[parts.length - 1] ?? wake;

  const fullPattern = new RegExp(`^(?:${escapeRegex(wake)})[,:.!?\\s]*`, 'i');
  if (fullPattern.test(trimmed)) {
    return {
      cleaned: trimmed.replace(fullPattern, '').trim(),
      hadWake: true,
    };
  }

  if (shortName.length >= 2) {
    const shortPattern = new RegExp(
      `^(?:hey\\s+|hi\\s+|ok\\s+)?(?:${escapeRegex(shortName)})[,:.!?\\s]*`,
      'i'
    );
    if (shortPattern.test(trimmed)) {
      return {
        cleaned: trimmed.replace(shortPattern, '').trim(),
        hadWake: true,
      };
    }
  }

  return { cleaned: trimmed, hadWake: false };
}

function extractAmount(text: string): number | undefined {
  const match = text.match(/(?:rs\.?|pkr|rupees|rupay)?\s*(\d[\d,]*(?:\.\d+)?)/i);
  if (!match) return undefined;
  const parsed = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function extractTimeLabel(text: string): string | undefined {
  const romanUrduMatch = text.match(
    /((?:kal|aaj|subah|shaam|raat)?\s*(?:subah|shaam|raat)?\s*\d{1,2}(?::\d{2})?\s*(?:baje|am|pm)?)/i
  );
  if (romanUrduMatch && /\d/.test(romanUrduMatch[1])) {
    return romanUrduMatch[1].trim();
  }
  const clockMatch = text.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
  if (clockMatch) return clockMatch[1].trim();
  if (/\bkal\b|tomorrow|کل/i.test(text)) return 'Tomorrow';
  if (/\baaj\b|today|آج/i.test(text)) return 'Today';
  return undefined;
}

function extractContactSlot(text: string): string | undefined {
  const contact = findContact(text);
  return contact ? contact.name : undefined;
}

function extractMethodSlot(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (lower.includes('jazzcash') || lower.includes('jazz cash')) return 'JazzCash';
  if (lower.includes('easypaisa') || lower.includes('easy paisa')) return 'EasyPaisa';
  if (lower.includes('nayapay') || lower.includes('naya pay')) return 'Nayapay';
  if (lower.includes('stripe')) return 'Stripe';
  if (lower.includes('paypal')) return 'PayPal';
  if (lower.includes('safepay')) return 'Safepay';
  if (lower.includes('paddle')) return 'Paddle';
  return undefined;
}

function extractToggleSetting(text: string): {
  setting: string;
  state: 'on' | 'off';
} {
  const lower = text.toLowerCase();
  const isOff = /\b(off|band|disable|mute|rok)\b|بند/i.test(lower);
  const state: 'on' | 'off' = isOff ? 'off' : 'on';

  if (/wifi|wi-fi|وائی فائی/i.test(lower)) return { setting: 'Wi-Fi', state };
  if (/flash\s*light|torch|ٹارچ/i.test(lower)) return { setting: 'Flashlight', state };
  if (/do not disturb|dnd|silent|خاموش/i.test(lower)) {
    return { setting: 'Do Not Disturb', state };
  }
  if (/bluetooth|بلیوٹوتھ/i.test(lower)) return { setting: 'Bluetooth', state };
  return { setting: 'Device setting', state };
}

function buildIntent(
  kind: IntentKind,
  slots: Record<string, SlotValue> = {},
  confidence = 0.88
): Intent {
  return {
    kind,
    slots,
    confidence,
    requiresConfirm: isSecurityAction(kind),
  };
}

export function matchIntent(
  text: string,
  settings?: Partial<AppSettings>,
  memory?: MemoryHint
): Intent {
  const { cleaned, hadWake } = stripWakePrefix(text, settings?.wakeName);

  if (!cleaned) {
    if (hadWake) {
      return buildIntent('greeting', { wakeOnly: true }, 0.98);
    }
    return buildIntent('unknown', {}, 0);
  }

  const lower = cleaned.toLowerCase();

  // 1. Correction intents
  if (
    /no[,\s]+the other one|the other one|other one|not that one|nahi[,\s]+doosra wala|doosra wala|dusra wala|nahi doosra|دوسرا والا/i.test(
      lower
    )
  ) {
    return buildIntent('correction', { correctionType: 'other_one' }, 0.95);
  }

  if (
    /\brepeat\b|say that again|say again|dobara bolo|dubara bolo|phir se bolo|phir bolo|دوبارہ بولو/i.test(
      lower
    )
  ) {
    return buildIntent('correction', { correctionType: 'repeat' }, 0.95);
  }

  if (/\bgo back\b|\bwapas\b|peeche jao|\bundo\b|واپس/i.test(lower)) {
    return buildIntent('correction', { correctionType: 'go_back' }, 0.93);
  }

  // Explicit replacement: "Ammi, not Ahmad" / "I meant Ammi" / "nahi Ammi ko"
  const notMatch = cleaned.match(
    /(.+?)\s*,?\s*\b(?:not|nahi|instead of)\b\s+(.+)/i
  );
  if (notMatch) {
    const firstContact = findContact(notMatch[1]);
    const secondContact = findContact(notMatch[2]);
    if (firstContact && secondContact) {
      return buildIntent(
        'correction',
        {
          correctionType: 'replace',
          correctedContact: firstContact.name,
          wrongContact: secondContact.name,
        },
        0.94
      );
    }
    // Also handle "Not Ahmad, Ammi"
    if (/^(?:no|nahi)\s+/i.test(cleaned)) {
      const replacement = findContact(notMatch[2]) ?? findContact(cleaned);
      if (replacement) {
        return buildIntent(
          'correction',
          {
            correctionType: 'replace',
            correctedContact: replacement.name,
            wrongContact: findContact(notMatch[1])?.name,
          },
          0.9
        );
      }
    }
  }

  if (/\b(?:i meant|mera matlab|actually)\b/i.test(lower)) {
    const contact = findContact(cleaned);
    const method = extractMethodSlot(cleaned);
    const amount = extractAmount(cleaned);
    if (contact || method || amount) {
      return buildIntent(
        'correction',
        {
          correctionType: 'replace',
          correctedContact: contact?.name,
          correctedMethod: method,
          correctedAmount: amount,
        },
        0.9
      );
    }
  }

  // 2. Payment intent (Security Action - never pays directly)
  if (
    /\b(?:pay for me|paise bhejo|paise bhej do|payment karo|send money|transfer|pay|bhejo paise)\b|پیسے بھیجو|ادائیگی/i.test(
      lower
    )
  ) {
    return buildIntent(
      'pay',
      {
        contact: extractContactSlot(cleaned) ?? memory?.shortTerm?.lastContact,
        method: extractMethodSlot(cleaned),
        amount: extractAmount(cleaned),
      },
      0.95
    );
  }

  // 3. Delete / Cancel (Security Action)
  if (
    /\b(?:delete|remove|cancel|hatao|mitao|khatam)\b|ڈیلیٹ|مٹاؤ|ہٹاؤ|منسوخ/i.test(
      lower
    )
  ) {
    const cleanedTarget = cleaned
      .replace(/\b(?:delete|remove|cancel|hatao|mitao|karo|kar do|the|my)\b/gi, '')
      .trim();
    return buildIntent(
      'delete',
      { target: cleanedTarget || '7 AM alarm' },
      0.9
    );
  }

  // 4. Message (Security Action)
  if (
    /\b(?:message bhejo|message send karo|send message|send a message|msg karo|text karo|sms|whatsapp)\b|پیغام|میسج/i.test(
      lower
    )
  ) {
    const contact = extractContactSlot(cleaned) ?? memory?.shortTerm?.lastContact;
    const msgMatch = cleaned.match(/(?:saying|that|k|ke)\s+(.+)$/i);
    return buildIntent(
      'send_message',
      {
        contact,
        message: msgMatch ? msgMatch[1].trim() : undefined,
      },
      0.92
    );
  }

  // 5. Form fill & Class update (Security Actions)
  if (/\b(?:form fill|fill form|form bharo|fill out)\b|فارم/i.test(lower)) {
    return buildIntent('form_fill', { formName: 'profile form' }, 0.88);
  }

  if (/\b(?:class update|update class|attendance)\b|حاضری/i.test(lower)) {
    return buildIntent('class_update', { topic: 'class status' }, 0.88);
  }

  // 6. Capabilities ("what can you do" / "tum kya kar sakte ho")
  if (
    /\b(?:what can you do|tum kya kar sakte ho|kya kar sakte ho|capabilities|help me|madad)\b|کیا کر سکتے ہو|مدد/i.test(
      lower
    )
  ) {
    return buildIntent('capabilities', {}, 0.95);
  }

  // 7. Stop / Bye
  if (
    /^(?:stop|bas|bye|goodbye|khuda hafiz|allah hafiz|band karo|chup|بند کرو|بس)$/i.test(
      lower
    ) ||
    /\b(?:stop listening|band kar do)\b/i.test(lower)
  ) {
    return buildIntent('stop', {}, 0.94);
  }

  // 8. Greeting
  if (
    /\b(?:hello|hi|hey|salam|assalam|assalamu|alaikum)\b|السلام علیکم|سلام|ہیلو/i.test(
      lower
    )
  ) {
    return buildIntent('greeting', {}, 0.92);
  }

  // 9. Call
  if (
    /\b(?:call karo|call kar do|call|phone lagao|phone karo|dial)\b|کال|فون/i.test(
      lower
    )
  ) {
    const contact = extractContactSlot(cleaned) ?? memory?.shortTerm?.lastContact;
    return buildIntent('call', { contact }, 0.93);
  }

  // 10. Reminder (Routine)
  if (
    /\b(?:yaad dilao|yaad dila do|yaad rakhna|remind|reminder)\b|یاد دلاؤ|یاد/i.test(
      lower
    )
  ) {
    const timeLabel = extractTimeLabel(cleaned) ?? 'Today';
    const stripped = cleaned
      .replace(
        /\b(?:yaad dilao|yaad dila do|remind me to|remind me|reminder|set a reminder|ka|ki|ke)\b/gi,
        ''
      )
      .trim();
    return buildIntent(
      'reminder',
      {
        text: stripped || cleaned,
        timeLabel,
      },
      0.93
    );
  }

  // 11. Alarm / Timer (Routine)
  if (/\b(?:alarm lagao|set alarm|alarm|timer lagao|timer)\b|الارم|ٹائمر/i.test(lower)) {
    const isTimer = /\btimer\b|ٹائمر/i.test(lower);
    const time = extractTimeLabel(cleaned) ?? (isTimer ? '5 minutes' : '7:00 AM');
    return buildIntent(
      'alarm',
      {
        mode: isTimer ? 'timer' : 'alarm',
        time,
      },
      0.92
    );
  }

  // 12. Settings toggles (Routine)
  if (
    /\b(?:wifi|wi-fi|flashlight|torch|do not disturb|dnd|bluetooth|silent)\b|وائی فائی|ٹارچ/i.test(
      lower
    )
  ) {
    const { setting, state } = extractToggleSetting(cleaned);
    return buildIntent('settings_toggle', { setting, state }, 0.91);
  }

  // 13. Calendar (Routine)
  if (
    /\b(?:aaj ka schedule|kal kya hai|schedule|calendar|meeting|aaj kya hai)\b|شیڈول|کیلنڈر/i.test(
      lower
    )
  ) {
    const day = /\bkal\b|tomorrow|کل/i.test(lower) ? 'tomorrow' : 'today';
    return buildIntent('calendar_read', { day }, 0.92);
  }

  // 14. Read notifications (Routine)
  if (
    /\b(?:read notifications|notifications|notification sunao|notification|unread)\b|نوٹیفکیشن/i.test(
      lower
    )
  ) {
    return buildIntent('read_notifications', {}, 0.91);
  }

  // 15. Weather / Search (Routine)
  if (
    /\b(?:mausam|weather|forecast|barish|temperature|search karo|search|google karo)\b|موسم|تلاش/i.test(
      lower
    )
  ) {
    const isSearch = /\b(?:search karo|search|google karo)\b|تلاش/i.test(lower);
    return buildIntent(
      'weather',
      {
        mode: isSearch ? 'search' : 'weather',
        query: cleaned,
      },
      0.89
    );
  }

  // 16. Open app
  if (/\b(?:open app|open|kholo)\b|کھولو|ایپ/i.test(lower)) {
    const appMatch = cleaned.match(/\b(?:open|kholo)\s+([a-z0-9\s]+)$/i);
    const appName = appMatch?.[1]?.trim() || 'App';
    return buildIntent('open_app', { app: appName }, 0.87);
  }

  // 17. Music
  if (
    /\b(?:gaana chalao|gaana|play music|play song|music|song|naat)\b|گانا/i.test(
      lower
    )
  ) {
    return buildIntent('music', { query: cleaned }, 0.88);
  }

  return buildIntent('unknown', { raw: cleaned }, 0.2);
}
