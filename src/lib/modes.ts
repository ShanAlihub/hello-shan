import { notifyStoreUpdated, type AssistantMode } from './store';

export interface ModePack {
  id: AssistantMode;
  label: string;
  shortLabel: string;
  description: string;
  tone: string;
  vocabulary: string[];
  defaultChores: string[];
  speed: 'normal' | 'slow';
  confirmTwice: boolean;
  bigButtons: boolean;
}

const MODES_STORAGE_KEY = 'hello_shan_mode_packs_v1';

export const MODE_PACKS: Record<AssistantMode, ModePack> = {
  default: {
    id: 'default',
    label: 'Standard',
    shortLabel: 'Standard',
    description: 'Balanced Urdu, Roman Urdu & English everyday helper.',
    tone: 'warm-balanced',
    vocabulary: ['Assalam o Alaikum', 'routine', 'reminders'],
    defaultChores: [
      'Try: Ammi ko call karo',
      'Try: Kal subah 7 baje yaad dilao',
      'Try: Aaj ki briefing sunao',
      'Try: Paise bhejo',
    ],
    speed: 'normal',
    confirmTwice: false,
    bigButtons: false,
  },
  shopkeeper: {
    id: 'shopkeeper',
    label: 'Shopkeeper',
    shortLabel: 'Shopkeeper',
    description:
      'Dukaan-friendly phrasing: customer messages, hisab reminders & quick totals.',
    tone: 'business-practical',
    vocabulary: ['dukaan', 'customer', 'hisab', 'udhar', 'bill'],
    defaultChores: [
      'Try: Customer ko bill yaad dilao',
      'Try: Mere words saaf karo',
      'Try: Office ko call karo',
      'Try: Paise bhejo',
    ],
    speed: 'normal',
    confirmTwice: false,
    bigButtons: false,
  },
  student: {
    id: 'student',
    label: 'Student',
    shortLabel: 'Student',
    description:
      'Study-focused helper: exam reminders, short clear answers & English practice.',
    tone: 'study-focused',
    vocabulary: ['class', 'exam', 'notes', 'schedule', 'practice'],
    defaultChores: [
      'Try: Kal subah 7 baje exam yaad dilao',
      'Try: Aaj ka schedule sunao',
      'Try: Aaj ki briefing sunao',
      'Try: Clean up my words',
    ],
    speed: 'normal',
    confirmTwice: false,
    bigButtons: false,
  },
  driver: {
    id: 'driver',
    label: 'Driver',
    shortLabel: 'Driver',
    description:
      'Hands-free ultra-short replies so you keep your eyes on the road.',
    tone: 'hands-free-short',
    vocabulary: ['call', 'rasta', 'alarm', 'mausam'],
    defaultChores: [
      'Try: Ammi ko call karo',
      'Try: Mausam kaisa hai',
      'Try: Aaj ki briefing sunao',
      'Try: Do not disturb on karo',
    ],
    speed: 'normal',
    confirmTwice: false,
    bigButtons: false,
  },
  simple: {
    id: 'simple',
    label: 'Simple',
    shortLabel: 'Simple',
    description:
      'Slow speech (0.75x), big buttons, and confirms every action twice.',
    tone: 'gentle-clear',
    vocabulary: ['ahista', 'asaan', 'dobara confirm'],
    defaultChores: [
      'Try: Ammi ko call karo',
      'Try: Subah 7 baje alarm lagao',
      'Try: Aaj ki briefing sunao',
      'Try: Yaad dilao dawai leni hai',
    ],
    speed: 'slow',
    confirmTwice: true,
    bigButtons: true,
  },
};

function loadOverrides(): Partial<Record<AssistantMode, Partial<ModePack>>> {
  if (typeof localStorage === 'undefined') return {};
  const raw = localStorage.getItem(MODES_STORAGE_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Partial<Record<AssistantMode, Partial<ModePack>>>;
  } catch {
    return {};
  }
}

export function getModePack(mode: AssistantMode = 'default'): ModePack {
  const base = MODE_PACKS[mode] ?? MODE_PACKS.default;
  const overrides = loadOverrides()[base.id];
  if (!overrides) return base;
  return {
    ...base,
    ...overrides,
    id: base.id,
    defaultChores: Array.isArray(overrides.defaultChores)
      ? overrides.defaultChores
      : base.defaultChores,
    vocabulary: Array.isArray(overrides.vocabulary)
      ? overrides.vocabulary
      : base.vocabulary,
  };
}

export function getAllModePacks(): ModePack[] {
  return (Object.keys(MODE_PACKS) as AssistantMode[]).map((id) =>
    getModePack(id)
  );
}

export function saveCustomModePack(
  mode: AssistantMode,
  updates: Partial<Omit<ModePack, 'id'>>
): ModePack {
  const currentOverrides = loadOverrides();
  currentOverrides[mode] = {
    ...(currentOverrides[mode] ?? {}),
    ...updates,
  };
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(MODES_STORAGE_KEY, JSON.stringify(currentOverrides));
  }
  notifyStoreUpdated();
  return getModePack(mode);
}

/**
 * Adjusts reply phrasing according to the active custom mode without needing an LLM.
 * Default mode returns the reply untouched so existing behavior stays identical.
 */
export function applyModeTone(
  reply: string,
  mode: AssistantMode,
  lang: string
): string {
  if (!reply || mode === 'default') return reply;
  const isEn = lang === 'en' || lang.startsWith('en-');

  switch (mode) {
    case 'driver': {
      // Keep replies concise and hands-free for drivers
      const firstSentence = reply.split(/(?<=[.!?।۔])\s+/)[0] ?? reply;
      return firstSentence.length <= 95
        ? firstSentence
        : `${firstSentence.slice(0, 92).trim()}...`;
    }
    case 'shopkeeper':
      return isEn
        ? `[Shop mode] ${reply}`
        : `[Dukaan mode] ${reply}`;
    case 'student':
      return isEn
        ? `[Study mode] ${reply}`
        : `[Student mode] ${reply}`;
    case 'simple':
      return isEn
        ? `${reply} (Slow & simple mode)`
        : `${reply} (Asaan mode)`;
    default:
      return reply;
  }
}
