import { findContact, type Contact } from './contacts';
import { notifyStoreUpdated } from './store';

export interface MemoryCard {
  name: string;
  city: string;
  family: string;
  routine: string;
  updatedAt?: string;
}

const MEMORY_STORAGE_KEY = 'hello_shan_memory_card_v1';

const EMPTY_MEMORY_CARD: MemoryCard = {
  name: '',
  city: '',
  family: '',
  routine: '',
};

function sanitizeField(value: unknown, maxLen = 160): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function getMemoryCard(): MemoryCard {
  if (typeof localStorage === 'undefined') {
    return { ...EMPTY_MEMORY_CARD };
  }
  const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
  if (!raw) {
    return { ...EMPTY_MEMORY_CARD };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<MemoryCard>;
    return {
      name: sanitizeField(parsed.name, 60),
      city: sanitizeField(parsed.city, 60),
      family: sanitizeField(parsed.family, 200),
      routine: sanitizeField(parsed.routine, 200),
      ...(typeof parsed.updatedAt === 'string' && parsed.updatedAt
        ? { updatedAt: parsed.updatedAt }
        : {}),
    };
  } catch {
    return { ...EMPTY_MEMORY_CARD };
  }
}

export function saveMemoryCard(card: Partial<MemoryCard>): MemoryCard {
  const current = getMemoryCard();
  const next: MemoryCard = {
    name: card.name !== undefined ? sanitizeField(card.name, 60) : current.name,
    city: card.city !== undefined ? sanitizeField(card.city, 60) : current.city,
    family:
      card.family !== undefined ? sanitizeField(card.family, 200) : current.family,
    routine:
      card.routine !== undefined
        ? sanitizeField(card.routine, 200)
        : current.routine,
    updatedAt: new Date().toISOString(),
  };
  if (typeof localStorage !== 'undefined') {
    if (!next.name && !next.city && !next.family && !next.routine) {
      localStorage.removeItem(MEMORY_STORAGE_KEY);
    } else {
      localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(next));
    }
  }
  notifyStoreUpdated();
  return next;
}

export function clearMemoryCard(): MemoryCard {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(MEMORY_STORAGE_KEY);
  }
  notifyStoreUpdated();
  return { ...EMPTY_MEMORY_CARD };
}

export function hasMemoryCard(card: MemoryCard = getMemoryCard()): boolean {
  return Boolean(card.name || card.city || card.family || card.routine);
}

/**
 * Resolves a spoken contact name using the user's saved MemoryCard first
 * (for example resolving "Ammi" with saved family details without asking),
 * then falling back to the device contacts list.
 */
export function resolveMemoryContact(
  query: string,
  card: MemoryCard = getMemoryCard()
): { contact: Contact; note?: string } | undefined {
  const baseContact = findContact(query);
  if (!baseContact) return undefined;

  const familyText = card.family.trim();
  if (!familyText) {
    return { contact: baseContact };
  }

  const lowerFamily = familyText.toLowerCase();
  const lowerName = baseContact.name.toLowerCase();
  const lowerRel = baseContact.relation.toLowerCase();

  if (lowerFamily.includes(lowerName) || lowerFamily.includes(lowerRel)) {
    const phoneMatch = familyText.match(/(?:\+?92|0)3\d{2}-?\d{7}/);
    const customPhone = phoneMatch ? phoneMatch[0] : baseContact.phone;
    return {
      contact: {
        ...baseContact,
        phone: customPhone,
      },
      note: 'from your About Me card',
    };
  }

  return { contact: baseContact };
}

/**
 * Extracts explicit "remember about me" facts (name, city, family, routine)
 * from a user's spoken/typed message so they can save personal details by voice.
 */
export function extractMemoryUpdatesFromText(
  text: string
): Partial<MemoryCard> | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const updates: Partial<MemoryCard> = {};

  const nameMatch =
    trimmed.match(
      /(?:my name is|call me|mera naam|mera name)\s+([a-z\u0600-\u06ff][a-z\u0600-\u06ff\s]{1,30}?)(?:\s+(?:hai|he|yaad|aur|and|from|in|mein)|[,.!?]|$)/i
    ) ??
    trimmed.match(/remember my name(?:\s+is)?\s+([a-z][a-z\s]{1,30})/i);
  if (nameMatch?.[1]) {
    const candidate = nameMatch[1]
      .replace(/\b(?:yaad rakho|yaad rakhna|remember)\b/gi, '')
      .trim();
    if (candidate.length >= 2) {
      updates.name = candidate;
    }
  }

  const cityMatch = trimmed.match(
    /(?:i live in|my city is|from|main|mein)\s+([a-z\u0600-\u06ff][a-z\u0600-\u06ff\s]{1,30}?)\s+(?:mein\s+rehta|mein\s+rehti|rehta|rehti|se\s+hoon|city)?(?:[,.!?]|$)/i
  );
  const directCityMatch =
    trimmed.match(/(?:i live in|my city is|city is)\s+([a-z][a-z\s]{1,30})/i) ??
    trimmed.match(
      /(?:main|mein)\s+([a-z\u0600-\u06ff][a-z\u0600-\u06ff\s]{1,30}?)\s+(?:mein\s+rehta|mein\s+rehti|se\s+hoon)/i
    );
  const pickedCity = directCityMatch?.[1] ?? (trimmed.includes('rehta') || trimmed.includes('rehti') || trimmed.includes('live in') || trimmed.includes('city is') ? cityMatch?.[1] : undefined);
  if (pickedCity) {
    const cleanCity = pickedCity
      .replace(/\b(?:city|shehar|yaad rakho|mein|hoon)\b/gi, '')
      .trim();
    if (cleanCity.length >= 2) {
      updates.city = cleanCity;
    }
  }

  const routineMatch = trimmed.match(
    /(?:my routine is|meri routine|daily routine)\s*(?:is|:)?\s*(.+)$/i
  );
  if (routineMatch?.[1]?.trim()) {
    updates.routine = routineMatch[1].trim();
  }

  const familyMatch = trimmed.match(
    /(?:my family|meri family|family note)\s*(?:is|:)?\s*(.+)$/i
  );
  if (familyMatch?.[1]?.trim()) {
    updates.family = familyMatch[1].trim();
  }

  return Object.keys(updates).length > 0 ? updates : null;
}
