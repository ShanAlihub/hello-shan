export interface DictationDraftState {
  active: boolean;
  stage: 'awaiting_dictation' | 'awaiting_send_confirm';
  rawText?: string;
  cleanedText?: string;
  politeReply?: string;
  shortReply?: string;
  selectedDraft?: string;
}

const QUESTION_START_RE =
  /^(?:what|when|where|why|how|who|whom|which|can|could|would|should|will|do|does|did|is|are|am|kya|kab|kaise|kahan|kyun|kaun|kitna|kitne|kitni)\b/i;

const ROMAN_URDU_TIDY_MAP: Array<[RegExp, string]> = [
  [/\b(?:assalam[\s-]*o[\s-]*alaikum|asalam[\s-]*o[\s-]*alaikum|salam\s*alaikum)\b/gi, 'Assalam-o-Alaikum'],
  [/\b(?:insha\s*allah|inshallah|inshaallah)\b/gi, 'InshaAllah'],
  [/\b(?:masha\s*allah|mashallah)\b/gi, 'MashaAllah'],
  [/\b(?:jazak\s*allah|jazakallah)\b/gi, 'JazakAllah'],
  [/\b(?:shukrya|shukriyaa|shukriya)\b/gi, 'shukriya'],
  [/\b(?:meharbani|meherbani|mehrbani)\b/gi, 'meherbani'],
  [/\b(?:thik|theek)\b/gi, 'theek'],
  [/\b(?:plz|pls)\b/gi, 'please'],
  [/\b(?:msg)\b/gi, 'message'],
  [/\b(?:thx|tnx)\b/gi, 'thanks'],
];

/**
 * Cleans dictated speech locally without any LLM:
 * removes hesitation fillers, collapses repeated words, fixes spacing/punctuation,
 * and tidies common Roman Urdu / everyday texting phrases.
 */
export function cleanDictatedText(raw: string): string {
  let text = raw.trim();
  if (!text) return '';

  // Remove spoken hesitation fillers
  text = text.replace(
    /\b(?:u+m+h*|u+h+m*|e+r+m+|h+m+m+|you know|i mean|matlab ke|yaani ke|acha toh|haan toh|basically)\b/gi,
    ' '
  );

  // Remove standalone hesitation words at the very start
  text = text.replace(/^(?:matlab|yaani|acha|achha|umm|uh|like)[,\s]+/i, '');

  // Tidy common Roman Urdu & shorthand words
  for (const [pattern, replacement] of ROMAN_URDU_TIDY_MAP) {
    text = text.replace(pattern, replacement);
  }

  // Collapse immediate repeated words ("call call" -> "call")
  text = text.replace(/\b([a-zA-Z\u0600-\u06ff]+)\s+\1\b/gi, '$1');

  // Fix spacing around punctuation and multiple spaces
  text = text
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/([,.;!?])([^\s])/g, '$1 $2')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!text) return '';

  // Capitalize first letter and letters after sentence-ending punctuation
  text = text.charAt(0).toUpperCase() + text.slice(1);
  text = text.replace(/([.!?]\s+)([a-z])/g, (_, sep: string, ch: string) => {
    return `${sep}${ch.toUpperCase()}`;
  });

  // Add ending punctuation if missing
  if (!/[.!?۔]$/.test(text)) {
    const isQuestion =
      QUESTION_START_RE.test(text) ||
      /\b(?:kya haal hai|kaise ho|kaisi ho|how are you|kya|hai na|theek hai na|right)\s*$/i.test(
        text
      ) ||
      /\b(?:kya haal|kaise ho|how are you)\b/i.test(text);
    text = `${text}${isQuestion ? '?' : '.'}`;
  }

  return text;
}

/**
 * Generates two local, sendable reply drafts (one polite, one short)
 * based on the cleaned message text. Nothing is sent automatically.
 */
export function buildSmartReplyDrafts(
  cleanedText: string,
  lang: string
): { polite: string; short: string } {
  const lower = cleanedText.toLowerCase();
  const useUrdu =
    lang === 'ur' ||
    lang.startsWith('ur-') ||
    /\b(?:ammi|ji|haan|nahi|theek|shukriya|aaj|kal|baje|mein|hoon|karo|salam|assalam)\b/i.test(
      lower
    );

  if (/assalam|salam|hello|hi|hey/i.test(lower)) {
    return useUrdu
      ? {
          polite: 'Walaikum Assalam, ji bilkul — main abhi dekh kar batata hoon, shukriya.',
          short: 'Walaikum Assalam, ji theek hai.',
        }
      : {
          polite: 'Hello! Thank you for reaching out — I will check and reply shortly.',
          short: 'Hi, got it — thanks!',
        };
  }

  if (/\b(?:bill|payment|paise|rs|rupay|amount|hisab)\b/i.test(lower)) {
    return useUrdu
      ? {
          polite: 'Ji shukriya, maine note kar liya hai. Tasdeeq ke baad aap ko bata dunga.',
          short: 'Ji note kar liya, shukriya.',
        }
      : {
          polite: 'Thank you for the update. I have noted the details and will confirm shortly.',
          short: 'Noted, thank you.',
        };
  }

  if (/\b(?:time|baje|meeting|call|aaj|kal|schedule|aa raha|aa rahi|coming)\b/i.test(lower)) {
    return useUrdu
      ? {
          polite: 'Ji bilkul, yeh waqt mere liye munasib hai. InshaAllah waqt par baat hogi.',
          short: 'Ji theek hai, done.',
        }
      : {
          polite: 'That timing works well for me. Thank you for letting me know!',
          short: 'Sounds good, see you then.',
        };
  }

  if (/\?$/.test(cleanedText)) {
    return useUrdu
      ? {
          polite: 'Ji main aap ko abhi check kar ke tafseel se batata hoon, meherbani.',
          short: 'Ji, abhi batata hoon.',
        }
      : {
          polite: 'Good question — let me check on that and get back to you right away.',
          short: 'Let me check and reply.',
        };
  }

  return useUrdu
    ? {
        polite: 'Ji bohot shukriya batane ka, maine aap ka paigham parh liya hai.',
        short: 'Ji theek hai, shukriya.',
      }
    : {
        polite: 'Thank you so much for sharing this. I appreciate the update!',
        short: 'Got it, thanks!',
      };
}
