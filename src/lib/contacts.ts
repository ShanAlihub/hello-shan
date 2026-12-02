export interface Contact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  wallet: 'JazzCash' | 'EasyPaisa';
}

export const CONTACTS: Contact[] = [
  {
    id: 'c-ammi',
    name: 'Ammi',
    relation: 'mother',
    phone: '0300-1110001',
    wallet: 'JazzCash',
  },
  {
    id: 'c-ahmad',
    name: 'Ahmad',
    relation: 'brother',
    phone: '0321-2220002',
    wallet: 'EasyPaisa',
  },
  {
    id: 'c-farhan',
    name: 'Farhan',
    relation: 'friend',
    phone: '0333-3330003',
    wallet: 'JazzCash',
  },
  {
    id: 'c-bilal',
    name: 'Bilal',
    relation: 'friend',
    phone: '0345-4440004',
    wallet: 'EasyPaisa',
  },
  {
    id: 'c-sara',
    name: 'Sara',
    relation: 'sister',
    phone: '0301-5550005',
    wallet: 'JazzCash',
  },
  {
    id: 'c-office',
    name: 'Office',
    relation: 'work',
    phone: '0312-6660006',
    wallet: 'EasyPaisa',
  },
];

const ALIASES: Record<string, string[]> = {
  'c-ammi': [
    'ammi',
    'ami',
    'ummi',
    'mother',
    'mom',
    'mama',
    'maa',
    'امی',
    'أمي',
    'ماں',
    'माँ',
    'मां',
    'ਮਾਂ',
    'ਅੰਮੀ',
    'maman',
    'mère',
    'mere',
    'mamá',
    'madre',
  ],
  'c-ahmad': [
    'ahmad',
    'ahmed',
    'brother',
    'bhai',
    'احمد',
    'بھائی',
    'أحمد',
    'अहमद',
    'ਅਹਿਮਦ',
    'frère',
    'frere',
    'hermano',
  ],
  'c-farhan': ['farhan', 'ferhan', 'فرحان', 'फरहान', 'ਫ਼ਰਹਾਨ'],
  'c-bilal': ['bilal', 'bilaal', 'بلال', 'बिलाल', 'ਬਿਲਾਲ'],
  'c-sara': [
    'sara',
    'sarah',
    'sister',
    'behen',
    'behna',
    'سارہ',
    'سارة',
    'सारा',
    'ਸਾਰਾ',
    'soeur',
    'sœur',
    'hermana',
  ],
  'c-office': [
    'office',
    'work',
    'daftar',
    'boss',
    'دفتر',
    'مكتب',
    'العمل',
    'ऑफिस',
    'दफ्तर',
    'ਦਫ਼ਤਰ',
    'bureau',
    'travail',
    'oficina',
    'trabajo',
  ],
};

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

export function findMatchingContacts(nameOrNumber: string): Contact[] {
  const raw = nameOrNumber.trim();
  if (!raw) return [];

  const queryDigits = digitsOnly(raw);
  if (queryDigits.length >= 4) {
    const byDigits = CONTACTS.filter((c) => {
      const cDigits = digitsOnly(c.phone);
      const normalizedQuery = queryDigits.startsWith('92')
        ? `0${queryDigits.slice(2)}`
        : queryDigits;
      return (
        cDigits.includes(normalizedQuery) ||
        normalizedQuery.includes(cDigits) ||
        cDigits.endsWith(queryDigits.slice(-4))
      );
    });
    if (byDigits.length > 0) return byDigits;
  }

  const lower = raw.toLowerCase();
  const tokens = lower
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const scored: Array<{ contact: Contact; score: number }> = [];

  for (const contact of CONTACTS) {
    const nameLower = contact.name.toLowerCase();
    const relLower = contact.relation.toLowerCase();
    const aliases = ALIASES[contact.id] ?? [];

    let bestScore = 0;

    if (lower === nameLower) {
      bestScore = 100;
    } else if (tokens.includes(nameLower) || lower.includes(nameLower)) {
      bestScore = 90;
    } else if (aliases.some((alias) => tokens.includes(alias))) {
      bestScore = 85;
    } else if (aliases.some((alias) => lower.includes(alias))) {
      bestScore = 75;
    } else if (tokens.includes(relLower) || lower.includes(relLower)) {
      bestScore = 70;
    } else {
      for (const token of tokens) {
        if (token.length < 3) continue;
        if (nameLower.startsWith(token) || token.startsWith(nameLower)) {
          bestScore = Math.max(bestScore, 65);
        } else {
          const dist = editDistance(token, nameLower);
          const maxAllowed = nameLower.length <= 4 ? 1 : 2;
          if (dist <= maxAllowed) {
            bestScore = Math.max(bestScore, 60 - dist * 10);
          }
        }
      }
    }

    if (bestScore > 0) {
      scored.push({ contact, score: bestScore });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.contact);
}

export function findContact(nameOrNumber: string): Contact | undefined {
  return findMatchingContacts(nameOrNumber)[0];
}

export function getAlternateContact(current: Contact): Contact {
  const sameRelation = CONTACTS.find(
    (c) => c.relation === current.relation && c.id !== current.id
  );
  if (sameRelation) return sameRelation;

  const idx = CONTACTS.findIndex((c) => c.id === current.id);
  if (idx === -1) return CONTACTS[0];
  return CONTACTS[(idx + 1) % CONTACTS.length];
}
