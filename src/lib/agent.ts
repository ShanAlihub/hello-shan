import { buildDailyBrief, fetchWeatherWithCache } from './briefing';
import {
  findContact,
  getAlternateContact,
  type Contact,
} from './contacts';
import {
  buildSmartReplyDrafts,
  cleanDictatedText,
  type DictationDraftState,
} from './dictation';
import {
  isSecurityAction,
  matchIntent,
  stripWakePrefix,
  type Intent,
  type SlotValue,
} from './intents';
import {
  extractMemoryUpdatesFromText,
  getMemoryCard,
  resolveMemoryContact,
  saveMemoryCard,
} from './memory';
import { applyModeTone } from './modes';
import { getOfflineNotice, isIntentAvailableOffline } from './offline';
import {
  addActivity,
  addPaymentVerification,
  addReminder,
  getActivities,
  getPaymentMethods,
  getReminders,
  getSettings,
  getTrialStatus,
  recordCompletedVoiceTask,
  recordFreeCommand,
  removeReminderByQuery,
  type AppSettings,
  type PaymentMethod,
} from './store';

export interface ConversationTurn {
  id: string;
  userText: string;
  agentReply: string;
  intent: Intent['kind'];
  slots: Record<string, SlotValue>;
  actionLabel: string;
  timestamp: string;
}

export interface ShortTermMemory {
  lastContact?: string;
  lastAmount?: number;
  lastMethod?: string;
  wrongContact?: string;
}

export interface ConversationMemory {
  turns: ConversationTurn[];
  shortTerm: ShortTermMemory;
  lastIntent?: Intent;
}

export interface PaymentFlowState {
  active: boolean;
  step: 1 | 2 | 3 | 4;
  method?: PaymentMethod;
  walletName?: string;
  contact?: Contact;
  contactVerified?: boolean;
  amount?: number;
  negatedContact?: string;
}

export interface PaymentFlowResult {
  state: PaymentFlowState;
  spoken: string;
  done: boolean;
  awaitingConfirm: boolean;
  actionLabel: string;
}

export interface TurnResult {
  spoken: string;
  done: boolean;
  awaitingConfirm: boolean;
  actionLabel: string;
  intent: Intent;
  memory: ConversationMemory;
}

export interface HandleTurnOptions {
  onHolding?: (line: string) => void;
  online?: boolean;
}

interface PendingSecurityAction {
  intent: Intent;
  confirmQuestion: string;
  confirmationsLeft?: number;
}

export type ReplyLang =
  | 'en'
  | 'ur'
  | 'pa'
  | 'hi'
  | 'ar'
  | 'fr'
  | 'es'
  | 'bn'
  | 'ta'
  | 'tr'
  | 'id'
  | 'sw';

type ReplyMap = {
  en: string;
  ur: string;
  pa?: string;
  hi?: string;
  ar?: string;
  fr?: string;
  es?: string;
  bn?: string;
  ta?: string;
  tr?: string;
  id?: string;
  sw?: string;
};

const MAX_TURNS = 10;
const MAX_COMPOUND_STEPS = 3;

const memory: ConversationMemory = {
  turns: [],
  shortTerm: {},
};

let paymentState: PaymentFlowState = {
  active: false,
  step: 1,
};

let pendingAction: PendingSecurityAction | null = null;

let dictationState: DictationDraftState = {
  active: false,
  stage: 'awaiting_dictation',
};

function resolveReplyLang(settings: AppSettings): ReplyLang {
  const code = (settings.language || '').trim().toLowerCase();
  if (code === 'en' || code.startsWith('en-')) return 'en';
  if (code === 'pa' || code.startsWith('pa-')) return 'pa';
  if (code === 'hi' || code.startsWith('hi-')) return 'hi';
  if (code === 'ar' || code.startsWith('ar-')) return 'ar';
  if (code === 'fr' || code.startsWith('fr-')) return 'fr';
  if (code === 'es' || code.startsWith('es-')) return 'es';
  if (code === 'bn' || code.startsWith('bn-')) return 'bn';
  if (code === 'ta' || code.startsWith('ta-')) return 'ta';
  if (code === 'tr' || code.startsWith('tr-')) return 'tr';
  if (code === 'id' || code.startsWith('id-')) return 'id';
  if (code === 'sw' || code.startsWith('sw-')) return 'sw';
  // Urdu (ur-PK, ur-PK-roman) and any other language without dedicated templates fall back to Roman Urdu
  return 'ur';
}

function pickReply(lang: ReplyLang, map: ReplyMap): string {
  const candidate = map[lang];
  if (candidate && candidate.trim()) return candidate;
  return map.ur;
}

export function getListeningPrompt(language: string): string {
  const lang = resolveReplyLang({ language } as AppSettings);
  return pickReply(lang, {
    en: 'Hello! I am listening.',
    ur: 'Ji, main sun raha hoon.',
    pa: 'ਹਾਂ ਜੀ, ਮੈਂ ਸੁਣ ਰਿਹਾ ਹਾਂ।',
    hi: 'जी, मैं सुन रहा हूँ।',
    ar: 'نعم، أنا أستمع.',
    fr: 'Oui, je vous écoute.',
    es: 'Sí, te escucho.',
    bn: 'হ্যালো! আমি শুনছি।',
    ta: 'வணக்கம்! நான் கேட்கிறேன்.',
    tr: 'Merhaba! Dinliyorum.',
    id: 'Halo! Saya mendengarkan.',
    sw: 'Hujambo! Ninasikiliza.',
  });
}

function isYes(text: string): boolean {
  return /\b(?:yes|yeah|yep|yup|ok|okay|sure|confirm|correct|right|haan|han|ji|theek|bilkul|karo|kar do|bhejo|oui|ouais|d'accord|confirmer|confirme|exact|si|claro|vale|confirmar|confirmo|correcto)\b|sí|ہاں|جی|ٹھیک|हाँ|हां|जी|ठीक|ਹਾਂ|ਜੀ|ਠੀਕ|نعم|أجل|موافق|تمام|حسنا|حسناً|أيوه|صح/i.test(
    text
  );
}

function isNo(text: string): boolean {
  return /\b(?:no|nope|nah|cancel|stop|wrong|dont|don't|nahi|na|mat|galat|band|non|annuler|annule|arrete|faux|cancelar|cancela|para|incorrecto|mal)\b|arrête|نہیں|منسوخ|नहीं|ना|रद्द|ਨਹੀਂ|ਨਾ|ਰੱਦ|لا|كلا|إلغاء|الغاء|ألغ|الغ|توقف|غلط/i.test(
    text
  );
}

function parsePositiveAmount(text: string): number | undefined {
  const match = text.match(/-?\d[\d,]*(?:\.\d+)?/);
  if (!match) return undefined;
  const num = Number(match[0].replace(/,/g, ''));
  if (!Number.isFinite(num) || num <= 0) return undefined;
  return num;
}

function findPaymentMethodInText(
  text: string,
  methods: PaymentMethod[]
): PaymentMethod | undefined {
  const normalized = text.toLowerCase().replace(/\s+/g, '');
  const exact = methods.find(
    (m) =>
      normalized.includes(m.name.toLowerCase().replace(/\s+/g, '')) ||
      normalized.includes(m.displayName.toLowerCase().replace(/\s+/g, ''))
  );
  if (exact) return exact;

  // Map local manual wallet names (JazzCash / EasyPaisa / NayaPay) to the enabled manual method
  if (/(?:jazzcash|easypaisa|nayapay|manual)/i.test(normalized)) {
    return methods.find((m) => m.type === 'manual' && m.enabled);
  }
  return undefined;
}

function detectManualWalletName(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (lower.includes('jazzcash') || lower.includes('jazz cash')) return 'JazzCash';
  if (lower.includes('easypaisa') || lower.includes('easy paisa')) return 'EasyPaisa';
  if (lower.includes('nayapay') || lower.includes('naya pay')) return 'NayaPay';
  return undefined;
}

function recordTurn(
  userText: string,
  agentReply: string,
  intent: Intent,
  actionLabel: string,
  updateLastIntent = true
): void {
  const entry: ConversationTurn = {
    id: `turn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userText,
    agentReply,
    intent: intent.kind,
    slots: intent.slots,
    actionLabel,
    timestamp: new Date().toISOString(),
  };
  memory.turns = [...memory.turns.slice(-(MAX_TURNS - 1)), entry];
  if (updateLastIntent && intent.kind !== 'correction') {
    memory.lastIntent = intent;
  }
}

export function getMemory(): ConversationMemory {
  return {
    turns: [...memory.turns],
    shortTerm: { ...memory.shortTerm },
    lastIntent: memory.lastIntent,
  };
}

export function getPaymentFlowState(): PaymentFlowState {
  return { ...paymentState };
}

export function getDictationState(): DictationDraftState {
  return { ...dictationState };
}

export function resetAgentState(): void {
  memory.turns = [];
  memory.shortTerm = {};
  memory.lastIntent = undefined;
  paymentState = { active: false, step: 1 };
  pendingAction = null;
  dictationState = { active: false, stage: 'awaiting_dictation' };
}

export function getShortTermSummary(): string[] {
  const items: string[] = [];
  if (memory.shortTerm.lastContact) items.push(memory.shortTerm.lastContact);
  if (memory.shortTerm.lastMethod) items.push(memory.shortTerm.lastMethod);
  if (memory.shortTerm.lastAmount) {
    items.push(`Rs ${memory.shortTerm.lastAmount}`);
  }
  return items;
}

function buildPaymentReadback(state: PaymentFlowState, lang: ReplyLang): string {
  const amount = state.amount ?? 0;
  const contactName = state.contact?.name ?? 'recipient';
  const contactPhone = state.contact?.phone ?? '';
  const methodName = state.walletName ?? state.method?.name ?? 'wallet';

  const neg = state.negatedContact;
  const negation = neg
    ? pickReply(lang, {
        en: `Not ${neg} — `,
        ur: `${neg} nahi — `,
        pa: `${neg} ਨਹੀਂ — `,
        hi: `${neg} नहीं — `,
        ar: `ليس ${neg} — `,
        fr: `Pas ${neg} — `,
        es: `No ${neg} — `,
      })
    : '';

  return pickReply(lang, {
    en: `${negation}Send Rs ${amount} to ${contactName} (${contactPhone}) on ${methodName} — correct?`,
    ur: `${negation}${methodName} se ${contactName} (${contactPhone}) ko Rs ${amount} bhejne hain — theek hai?`,
    pa: `${negation}${methodName} ਰਾਹੀਂ ${contactName} (${contactPhone}) ਨੂੰ Rs ${amount} ਭੇਜਣੇ ਹਨ — ਠੀਕ ਹੈ?`,
    hi: `${negation}${methodName} से ${contactName} (${contactPhone}) को Rs ${amount} भेजने हैं — ठीक है?`,
    ar: `${negation}إرسال Rs ${amount} إلى ${contactName} (${contactPhone}) عبر ${methodName} — هل هذا صحيح؟`,
    fr: `${negation}Envoyer Rs ${amount} à ${contactName} (${contactPhone}) via ${methodName} — c'est correct ?`,
    es: `${negation}Enviar Rs ${amount} a ${contactName} (${contactPhone}) por ${methodName} — ¿correcto?`,
  });
}

export function runPaymentFlow(
  state: PaymentFlowState,
  userText: string,
  settings: AppSettings = getSettings()
): PaymentFlowResult {
  const lang = resolveReplyLang(settings);
  const allMethods = getPaymentMethods();
  const enabledMethods = allMethods.filter((m) => m.enabled);
  const enabledNames =
    enabledMethods.map((m) => m.displayName || m.name).join(', ') ||
    'Manual (JazzCash / EasyPaisa / NayaPay)';
  const next: PaymentFlowState = { ...state, active: true };

  // Global cancel inside payment flow
  if (
    isNo(userText) &&
    !/other one|doosra|not\s+\w+/i.test(userText) &&
    next.step !== 2
  ) {
    return {
      state: { active: false, step: 1 },
      spoken: pickReply(lang, {
        en: 'Payment cancelled. Nothing was sent.',
        ur: 'Payment cancel kar di gayi hai. Koi paise nahi bheje gaye.',
        pa: 'ਭੁਗਤਾਨ ਰੱਦ ਕਰ ਦਿੱਤਾ ਗਿਆ ਹੈ। ਕੋਈ ਪੈਸੇ ਨਹੀਂ ਭੇਜੇ ਗਏ।',
        hi: 'भुगतान रद्द कर दिया गया है। कोई पैसे नहीं भेजे गए।',
        ar: 'تم إلغاء الدفع. لم يتم إرسال أي أموال.',
        fr: "Paiement annulé. Rien n'a été envoyé.",
        es: 'Pago cancelado. No se envió nada.',
      }),
      done: true,
      awaitingConfirm: false,
      actionLabel: 'Payment cancelled',
    };
  }

  // Handle "go back" inside payment flow
  if (/\b(?:go back|wapas|undo|retour|volver|atras)\b|atrás|واپس|वापस|ਵਾਪਸ|رجوع|تراجع/i.test(userText)) {
    if (next.step > 1) {
      const prevStep = (next.step - 1) as 1 | 2 | 3;
      next.step = prevStep;
      if (prevStep === 2) next.contactVerified = false;
      const spoken =
        prevStep === 1
          ? pickReply(lang, {
              en: `Going back. Which payment method? (${enabledNames})`,
              ur: `Wapas aa gaye. Kaunsa payment method use karein? (${enabledNames})`,
              pa: `ਵਾਪਸ ਆ ਗਏ। ਕਿਹੜਾ ਭੁਗਤਾਨ ਤਰੀਕਾ ਵਰਤਣਾ ਹੈ? (${enabledNames})`,
              hi: `वापस आ गए। कौन-सा भुगतान तरीका उपयोग करें? (${enabledNames})`,
              ar: `عودة للخلف. أي طريقة دفع تريد؟ (${enabledNames})`,
              fr: `Retour. Quelle méthode de paiement ? (${enabledNames})`,
              es: `Volviendo. ¿Qué método de pago? (${enabledNames})`,
            })
          : prevStep === 2
            ? pickReply(lang, {
                en: 'Going back. Who should receive the payment?',
                ur: 'Wapas aa gaye. Kis ko paise bhejne hain?',
                pa: 'ਵਾਪਸ ਆ ਗਏ। ਪੈਸੇ ਕਿਸ ਨੂੰ ਭੇਜਣੇ ਹਨ?',
                hi: 'वापस आ गए। पैसे किसे भेजने हैं?',
                ar: 'عودة للخلف. من سيستلم الدفعة؟',
                fr: 'Retour. Qui doit recevoir le paiement ?',
                es: 'Volviendo. ¿Quién debe recibir el pago?',
              })
            : pickReply(lang, {
                en: 'Going back. How much in PKR would you like to send?',
                ur: 'Wapas aa gaye. Kitne rupay bhejne hain?',
                pa: 'ਵਾਪਸ ਆ ਗਏ। ਕਿੰਨੇ ਰੁਪਏ ਭੇਜਣੇ ਹਨ?',
                hi: 'वापस आ गए। कितने रुपये भेजने हैं?',
                ar: 'عودة للخلف. كم المبلغ بالروبية الباكستانية؟',
                fr: 'Retour. Combien en PKR souhaitez-vous envoyer ?',
                es: 'Volviendo. ¿Cuánto en PKR deseas enviar?',
              });
      return {
        state: next,
        spoken,
        done: false,
        awaitingConfirm: true,
        actionLabel: `Payment step ${prevStep}`,
      };
    }
  }

  // Step 1: WHICH payment method (only enabled methods in store)
  if (next.step === 1) {
    const mentioned = findPaymentMethodInText(userText, allMethods);
    if (mentioned && !mentioned.enabled) {
      return {
        state: next,
        spoken: pickReply(lang, {
          en: `${mentioned.name} is not connected yet. Available methods are: ${enabledNames}. Which one would you like to use?`,
          ur: `${mentioned.name} abhi connected nahi hai. Sirf ${enabledNames} chal rahe hain — in mein se kaunsa use karein?`,
          pa: `${mentioned.name} ਹਾਲੇ ਜੁੜਿਆ ਨਹੀਂ ਹੈ। ਮੌਜੂਦਾ ਤਰੀਕੇ: ${enabledNames}। ਕਿਹੜਾ ਵਰਤਣਾ ਹੈ?`,
          hi: `${mentioned.name} अभी जुड़ा नहीं है। उपलब्ध तरीके हैं: ${enabledNames}। कौन-सा उपयोग करें?`,
          ar: `${mentioned.name} غير متصل بعد. الطرق المتاحة هي: ${enabledNames}. أيهما تريد استخدامه؟`,
          fr: `${mentioned.name} n'est pas encore connecté. Méthodes disponibles : ${enabledNames}. Laquelle voulez-vous utiliser ?`,
          es: `${mentioned.name} aún no está conectado. Métodos disponibles: ${enabledNames}. ¿Cuál deseas usar?`,
        }),
        done: false,
        awaitingConfirm: true,
        actionLabel: 'Payment • choose enabled method',
      };
    }

    if (mentioned && mentioned.enabled) {
      next.method = mentioned;
      next.walletName =
        mentioned.type === 'manual'
          ? detectManualWalletName(userText)
          : undefined;
      memory.shortTerm.lastMethod = mentioned.name;
      next.step = 2;
      const inlineContact = findContact(userText);
      if (inlineContact) {
        next.contact = inlineContact;
        next.contactVerified = false;
        memory.shortTerm.lastContact = inlineContact.name;
        return {
          state: next,
          spoken: pickReply(lang, {
            en: `Using ${mentioned.name}. I found ${inlineContact.name} (${inlineContact.relation}) at ${inlineContact.phone}. Verify this recipient?`,
            ur: `${mentioned.name} select ho gaya. Kya aap ${inlineContact.name} (${inlineContact.relation}, ${inlineContact.phone}) ko bhejna chahte hain?`,
            pa: `${mentioned.name} ਚੁਣ ਲਿਆ ਹੈ। ਕੀ ਤੁਸੀਂ ${inlineContact.name} (${inlineContact.relation}, ${inlineContact.phone}) ਨੂੰ ਭੇਜਣਾ ਚਾਹੁੰਦੇ ਹੋ?`,
            hi: `${mentioned.name} चुन लिया गया। क्या आप ${inlineContact.name} (${inlineContact.relation}, ${inlineContact.phone}) को भेजना चाहते हैं?`,
            ar: `تم اختيار ${mentioned.name}. وجدت ${inlineContact.name} (${inlineContact.relation}) على ${inlineContact.phone}. هل أؤكد هذا المستلم؟`,
            fr: `Avec ${mentioned.name}. J'ai trouvé ${inlineContact.name} (${inlineContact.relation}) au ${inlineContact.phone}. Confirmer ce destinataire ?`,
            es: `Usando ${mentioned.name}. Encontré a ${inlineContact.name} (${inlineContact.relation}) en ${inlineContact.phone}. ¿Confirmar este destinatario?`,
          }),
          done: false,
          awaitingConfirm: true,
          actionLabel: 'Payment step 2 • verify contact',
        };
      }

      return {
        state: next,
        spoken: pickReply(lang, {
          en: `Got it, ${mentioned.name}. Who would you like to send money to?`,
          ur: `${mentioned.name} select ho gaya. Kis ko paise bhejne hain? Naam ya number batayein.`,
          pa: `ਠੀਕ ਹੈ, ${mentioned.name}। ਪੈਸੇ ਕਿਸ ਨੂੰ ਭੇਜਣੇ ਹਨ? ਨਾਮ ਜਾਂ ਨੰਬਰ ਦੱਸੋ।`,
          hi: `ठीक है, ${mentioned.name}। पैसे किसे भेजने हैं? नाम या नंबर बताएं।`,
          ar: `حسناً، ${mentioned.name}. لمن تريد إرسال المال؟`,
          fr: `Compris, ${mentioned.name}. À qui souhaitez-vous envoyer l'argent ?`,
          es: `Entendido, ${mentioned.name}. ¿A quién deseas enviar dinero?`,
        }),
        done: false,
        awaitingConfirm: true,
        actionLabel: 'Payment step 2 • ask recipient',
      };
    }

    return {
      state: next,
      spoken: pickReply(lang, {
        en: `Which payment method would you like to use? Available now: ${enabledNames}.`,
        ur: `Kaunsa payment method use karein? Maujooda options: ${enabledNames}.`,
        pa: `ਕਿਹੜਾ ਭੁਗਤਾਨ ਤਰੀਕਾ ਵਰਤਣਾ ਹੈ? ਮੌਜੂਦਾ ਵਿਕਲਪ: ${enabledNames}।`,
        hi: `कौन-सा भुगतान तरीका उपयोग करें? उपलब्ध विकल्प: ${enabledNames}।`,
        ar: `أي طريقة دفع تريد استخدامها؟ الخيارات المتاحة: ${enabledNames}.`,
        fr: `Quelle méthode de paiement souhaitez-vous utiliser ? Disponible : ${enabledNames}.`,
        es: `¿Qué método de pago deseas usar? Disponible ahora: ${enabledNames}.`,
      }),
      done: false,
      awaitingConfirm: true,
      actionLabel: 'Payment step 1 • ask method',
    };
  }

  // Step 2: WHO (lookup findContact, show name + number, require verify)
  if (next.step === 2) {
    if (
      next.contact &&
      /no[,\s]+the other one|other one|nahi[,\s]+doosra wala|doosra wala/i.test(
        userText
      )
    ) {
      const wrongName = next.contact.name;
      const alt = getAlternateContact(next.contact);
      next.contact = alt;
      next.contactVerified = false;
      next.negatedContact = wrongName;
      memory.shortTerm.wrongContact = wrongName;
      memory.shortTerm.lastContact = alt.name;
      return {
        state: next,
        spoken: pickReply(lang, {
          en: `Okay, switched from ${wrongName} to ${alt.name} (${alt.relation}) at ${alt.phone}. Verify this contact?`,
          ur: `${wrongName} nahi, ${alt.name} (${alt.relation}, ${alt.phone}) — kya yeh theek hai?`,
          pa: `${wrongName} ਨਹੀਂ, ${alt.name} (${alt.relation}, ${alt.phone}) — ਕੀ ਇਹ ਠੀਕ ਹੈ?`,
          hi: `${wrongName} नहीं, ${alt.name} (${alt.relation}, ${alt.phone}) — क्या यह ठीक है?`,
          ar: `حسناً، تم التبديل من ${wrongName} إلى ${alt.name} (${alt.relation}) على ${alt.phone}. هل تؤكد هذا الاتصال؟`,
          fr: `D'accord, remplacé ${wrongName} par ${alt.name} (${alt.relation}) au ${alt.phone}. Confirmer ce contact ?`,
          es: `Vale, cambiado de ${wrongName} a ${alt.name} (${alt.relation}) en ${alt.phone}. ¿Confirmar este contacto?`,
        }),
        done: false,
        awaitingConfirm: true,
        actionLabel: 'Payment step 2 • verify alternate',
      };
    }

    if (next.contact && !next.contactVerified) {
      if (isYes(userText)) {
        next.contactVerified = true;
        next.step = 3;
        const inlineAmount = parsePositiveAmount(userText);
        if (inlineAmount) {
          next.amount = inlineAmount;
          next.step = 4;
          memory.shortTerm.lastAmount = inlineAmount;
          return {
            state: next,
            spoken: buildPaymentReadback(next, lang),
            done: false,
            awaitingConfirm: true,
            actionLabel: 'Payment step 4 • read-back confirm',
          };
        }
        return {
          state: next,
          spoken: pickReply(lang, {
            en: `Verified ${next.contact.name}. How much in PKR would you like to send?`,
            ur: `${next.contact.name} verify ho gaya. Kitne rupay bhejne hain?`,
            pa: `${next.contact.name} ਦੀ ਪੁਸ਼ਟੀ ਹੋ ਗਈ। ਕਿੰਨੇ ਰੁਪਏ ਭੇਜਣੇ ਹਨ?`,
            hi: `${next.contact.name} सत्यापित हो गया। कितने रुपये भेजने हैं?`,
            ar: `تم تأكيد ${next.contact.name}. كم المبلغ الذي تريد إرساله بالروبية؟`,
            fr: `${next.contact.name} vérifié. Combien en PKR souhaitez-vous envoyer ?`,
            es: `${next.contact.name} verificado. ¿Cuánto en PKR deseas enviar?`,
          }),
          done: false,
          awaitingConfirm: true,
          actionLabel: 'Payment step 3 • ask amount',
        };
      }

      if (isNo(userText)) {
        const another = findContact(
          userText.replace(/^(?:no|nahi|non)[,\s]*/i, '')
        );
        if (another && another.id !== next.contact.id) {
          next.negatedContact = next.contact.name;
          next.contact = another;
          memory.shortTerm.lastContact = another.name;
          return {
            state: next,
            spoken: pickReply(lang, {
              en: `Found ${another.name} (${another.relation}) • ${another.phone}. Verify this recipient?`,
              ur: `Found ${another.name} (${another.relation}) • ${another.phone}. Kya yeh theek hai?`,
              pa: `ਮਿਲਿਆ: ${another.name} (${another.relation}) • ${another.phone}। ਕੀ ਇਹ ਠੀਕ ਹੈ?`,
              hi: `मिला: ${another.name} (${another.relation}) • ${another.phone}। क्या यह ठीक है?`,
              ar: `تم العثور على ${another.name} (${another.relation}) • ${another.phone}. هل هذا صحيح؟`,
              fr: `Trouvé ${another.name} (${another.relation}) • ${another.phone}. Confirmer ce destinataire ?`,
              es: `Encontrado ${another.name} (${another.relation}) • ${another.phone}. ¿Confirmar este destinatario?`,
            }),
            done: false,
            awaitingConfirm: true,
            actionLabel: 'Payment step 2 • verify contact',
          };
        }
        next.contact = undefined;
        return {
          state: next,
          spoken: pickReply(lang, {
            en: 'Okay, who would you like to send money to? Say a contact name or phone number.',
            ur: 'Theek hai, dobara batayein kis ko paise bhejne hain?',
            pa: 'ਠੀਕ ਹੈ, ਦੁਬਾਰਾ ਦੱਸੋ ਪੈਸੇ ਕਿਸ ਨੂੰ ਭੇਜਣੇ ਹਨ?',
            hi: 'ठीक है, दोबारा बताएं किसे पैसे भेजने हैं?',
            ar: 'حسناً، لمن تريد إرسال المال؟ اذكر الاسم أو رقم الهاتف.',
            fr: "D'accord, à qui souhaitez-vous envoyer l'argent ? Dites un nom ou un numéro.",
            es: 'Vale, ¿a quién deseas enviar dinero? Di un nombre o número de teléfono.',
          }),
          done: false,
          awaitingConfirm: true,
          actionLabel: 'Payment step 2 • ask recipient',
        };
      }
    }

    const found = findContact(userText);
    if (!found) {
      return {
        state: next,
        spoken: pickReply(lang, {
          en: 'I could not find that contact. Try Ammi, Ahmad, Farhan, Bilal, Sara, Office, or a phone number.',
          ur: 'Yeh contact nahi mila. Ammi, Ahmad, Farhan, Bilal, Sara, Office ya phone number batayein.',
          pa: 'ਇਹ ਸੰਪਰਕ ਨਹੀਂ ਮਿਲਿਆ। Ammi, Ahmad, Farhan, Bilal, Sara, Office ਜਾਂ ਫ਼ੋਨ ਨੰਬਰ ਦੱਸੋ।',
          hi: 'यह संपर्क नहीं मिला। Ammi, Ahmad, Farhan, Bilal, Sara, Office या फोन नंबर बताएं।',
          ar: 'لم أجد جهة الاتصال هذه. جرب Ammi أو Ahmad أو Farhan أو Bilal أو Sara أو Office أو رقم هاتف.',
          fr: 'Contact introuvable. Essayez Ammi, Ahmad, Farhan, Bilal, Sara, Office ou un numéro.',
          es: 'No encontré ese contacto. Prueba Ammi, Ahmad, Farhan, Bilal, Sara, Office o un número.',
        }),
        done: false,
        awaitingConfirm: true,
        actionLabel: 'Payment step 2 • contact not found',
      };
    }

    next.contact = found;
    next.contactVerified = false;
    memory.shortTerm.lastContact = found.name;
    return {
      state: next,
      spoken: pickReply(lang, {
        en: `Found ${found.name} (${found.relation}) • ${found.phone}. Is this the right recipient?`,
        ur: `Mil gaya: ${found.name} (${found.relation}) • ${found.phone}. Kya inhein bhejne hain? Haan ya nahi bolein.`,
        pa: `ਮਿਲ ਗਿਆ: ${found.name} (${found.relation}) • ${found.phone}। ਕੀ ਇਹ ਸਹੀ ਪ੍ਰਾਪਤਕਰਤਾ ਹੈ?`,
        hi: `मिल गया: ${found.name} (${found.relation}) • ${found.phone}। क्या इन्हें भेजना है? हाँ या नहीं बोलें।`,
        ar: `تم العثور على ${found.name} (${found.relation}) • ${found.phone}. هل هذا هو المستلم الصحيح؟`,
        fr: `Trouvé ${found.name} (${found.relation}) • ${found.phone}. Est-ce le bon destinataire ?`,
        es: `Encontrado ${found.name} (${found.relation}) • ${found.phone}. ¿Es el destinatario correcto?`,
      }),
      done: false,
      awaitingConfirm: true,
      actionLabel: 'Payment step 2 • verify contact',
    };
  }

  // Step 3: HOW MUCH
  if (next.step === 3) {
    const amount = parsePositiveAmount(userText);
    if (!amount) {
      return {
        state: next,
        spoken: pickReply(lang, {
          en: 'Please say a positive amount in PKR, for example 500.',
          ur: 'Meherbani karke sahi raqam batayein, jaise 500 rupay.',
          pa: 'ਕਿਰਪਾ ਕਰਕੇ ਸਹੀ ਰਕਮ ਦੱਸੋ, ਜਿਵੇਂ 500 ਰੁਪਏ।',
          hi: 'कृपया सही राशि बताएं, जैसे 500 रुपये।',
          ar: 'يرجى ذكر مبلغ صحيح بالروبية، مثلاً 500.',
          fr: 'Veuillez indiquer un montant positif en PKR, par exemple 500.',
          es: 'Por favor di una cantidad positiva en PKR, por ejemplo 500.',
        }),
        done: false,
        awaitingConfirm: true,
        actionLabel: 'Payment step 3 • ask valid amount',
      };
    }

    next.amount = amount;
    next.step = 4;
    memory.shortTerm.lastAmount = amount;
    return {
      state: next,
      spoken: buildPaymentReadback(next, lang),
      done: false,
      awaitingConfirm: true,
      actionLabel: 'Payment step 4 • read-back confirm',
    };
  }

  // Step 4: READ BACK & FINAL YES/NO
  if (isYes(userText)) {
    if (!next.method || !next.contact || !next.amount || next.amount <= 0) {
      return {
        state: { active: true, step: 1 },
        spoken: pickReply(lang, {
          en: 'Some payment details were missing. Let us verify from step 1.',
          ur: 'Payment ki kuch details missing thein. Dobara step 1 se shuru karte hain.',
          pa: 'ਭੁਗਤਾਨ ਦੇ ਕੁਝ ਵੇਰਵੇ ਗੁੰਮ ਸਨ। ਚਲੋ ਕਦਮ 1 ਤੋਂ ਸ਼ੁਰੂ ਕਰੀਏ।',
          hi: 'भुगतान का कुछ विवरण अधूरा था। चलिए चरण 1 से शुरू करते हैं।',
          ar: 'كانت بعض تفاصيل الدفع مفقودة. لنبدأ التحقق من الخطوة 1.',
          fr: 'Des détails du paiement manquaient. Recommençons à l’étape 1.',
          es: 'Faltaban algunos detalles del pago. Verifiquemos desde el paso 1.',
        }),
        done: false,
        awaitingConfirm: true,
        actionLabel: 'Payment • incomplete reset',
      };
    }

    addPaymentVerification({
      method: next.method.displayName || next.method.name,
      methodId: next.method.id,
      contact: `${next.contact.name} (${next.contact.phone})`,
      amount: next.amount,
    });
    recordCompletedVoiceTask();

    const methodDisplay = next.method.displayName || next.method.name;
    return {
      state: { active: false, step: 1 },
      spoken: pickReply(lang, {
        en: `Recorded for manual verification: Rs ${next.amount} to ${next.contact.name} via ${methodDisplay} (status: pending verification).`,
        ur: `Record ho gaya! ${methodDisplay} ke zariye ${next.contact.name} ko Rs ${next.amount} manual verification ke liye queue mein daal diye gaye hain.`,
        pa: `ਦਰਜ ਹੋ ਗਿਆ! ${methodDisplay} ਰਾਹੀਂ ${next.contact.name} ਨੂੰ Rs ${next.amount} ਤਸਦੀਕ ਲਈ ਭੇਜੇ ਗਏ ਹਨ।`,
        hi: `रिकॉर्ड हो गया! ${methodDisplay} से ${next.contact.name} को Rs ${next.amount} सत्यापन के लिए जोड़ दिया गया है।`,
        ar: `تم التسجيل للتحقق اليدوي: Rs ${next.amount} إلى ${next.contact.name} عبر ${methodDisplay}.`,
        fr: `Enregistré pour vérification manuelle : Rs ${next.amount} à ${next.contact.name} via ${methodDisplay}.`,
        es: `Registrado para verificación manual: Rs ${next.amount} a ${next.contact.name} vía ${methodDisplay}.`,
      }),
      done: true,
      awaitingConfirm: false,
      actionLabel: 'Payment queued for verification',
    };
  }

  if (isNo(userText)) {
    return {
      state: { active: false, step: 1 },
      spoken: pickReply(lang, {
        en: 'Payment cancelled. Nothing was recorded.',
        ur: 'Payment cancel kar di gayi hai.',
        pa: 'ਭੁਗਤਾਨ ਰੱਦ ਕਰ ਦਿੱਤਾ ਗਿਆ ਹੈ।',
        hi: 'भुगतान रद्द कर दिया गया है।',
        ar: 'تم إلغاء الدفع. لم يتم تسجيل شيء.',
        fr: 'Paiement annulé. Rien n’a été enregistré.',
        es: 'Pago cancelado. No se registró nada.',
      }),
      done: true,
      awaitingConfirm: false,
      actionLabel: 'Payment cancelled',
    };
  }

  return {
    state: next,
    spoken: buildPaymentReadback(next, lang),
    done: false,
    awaitingConfirm: true,
    actionLabel: 'Payment step 4 • awaiting yes/no',
  };
}

function buildSecurityReadback(intent: Intent, lang: ReplyLang): string {
  switch (intent.kind) {
    case 'delete': {
      const target = String(intent.slots.target || '7 AM alarm');
      return pickReply(lang, {
        en: `Cancel the ${target} — correct?`,
        ur: `${target} delete kar dein — theek hai?`,
        pa: `${target} ਮਿਟਾ ਦੇਈਏ — ਠੀਕ ਹੈ?`,
        hi: `${target} हटा दें — ठीक है?`,
        ar: `حذف ${target} — هل هذا صحيح؟`,
        fr: `Supprimer ${target} — c'est correct ?`,
        es: `Cancelar ${target} — ¿correcto?`,
      });
    }
    case 'send_message': {
      const contact = String(intent.slots.contact || 'Ammi');
      const msg = intent.slots.message
        ? `: "${String(intent.slots.message)}"`
        : '';
      return pickReply(lang, {
        en: `Send message to ${contact}${msg} — correct?`,
        ur: `${contact} ko message bhejein${msg} — theek hai?`,
        pa: `${contact} ਨੂੰ ਸੁਨੇਹਾ ਭੇਜੀਏ${msg} — ਠੀਕ ਹੈ?`,
        hi: `${contact} को संदेश भेजें${msg} — ठीक है?`,
        ar: `إرسال رسالة إلى ${contact}${msg} — هل هذا صحيح؟`,
        fr: `Envoyer un message à ${contact}${msg} — c'est correct ?`,
        es: `Enviar mensaje a ${contact}${msg} — ¿correcto?`,
      });
    }
    case 'form_fill':
      return pickReply(lang, {
        en: 'Fill out the form with your saved details — correct?',
        ur: 'Saved profile details se form fill karein — theek hai?',
        pa: 'ਸੁਰੱਖਿਅਤ ਵੇਰਵਿਆਂ ਨਾਲ ਫਾਰਮ ਭਰੀਏ — ਠੀਕ ਹੈ?',
        hi: 'सहेजे गए विवरण से फॉर्म भरें — ठीक है?',
        ar: 'ملء النموذج ببياناتك المحفوظة — هل هذا صحيح؟',
        fr: 'Remplir le formulaire avec vos informations enregistrées — c’est correct ?',
        es: 'Rellenar el formulario con tus datos guardados — ¿correcto?',
      });
    case 'class_update':
      return pickReply(lang, {
        en: 'Submit the class update — correct?',
        ur: 'Class status update submit karein — theek hai?',
        pa: 'ਕਲਾਸ ਅੱਪਡੇਟ ਦਰਜ ਕਰੀਏ — ਠੀਕ ਹੈ?',
        hi: 'क्लास अपडेट सबमिट करें — ठीक है?',
        ar: 'إرسال تحديث الصف — هل هذا صحيح؟`,',
        fr: 'Envoyer la mise à jour du cours — c’est correct ?',
        es: 'Enviar la actualización de clase — ¿correcto?',
      }).replace('؟`,', '؟');
    default:
      return pickReply(lang, {
        en: 'Do you want me to proceed with this action — correct?',
        ur: 'Kya aap is action ko confirm karte hain?',
        pa: 'ਕੀ ਤੁਸੀਂ ਇਸ ਕਾਰਵਾਈ ਦੀ ਪੁਸ਼ਟੀ ਕਰਦੇ ਹੋ?',
        hi: 'क्या आप इस कार्रवाई की पुष्टि करते हैं?',
        ar: 'هل تريد متابعة هذا الإجراء؟',
        fr: 'Voulez-vous confirmer cette action ?',
        es: '¿Confirmas esta acción?',
      });
  }
}

function executeConfirmedSecurityAction(
  intent: Intent,
  lang: ReplyLang
): { spoken: string; actionLabel: string } {
  switch (intent.kind) {
    case 'delete': {
      const target = String(intent.slots.target || '7 AM alarm');
      if (/reminder|yaad|rappel|recordatorio|याद|ਯਾਦ|تذكير/i.test(target)) {
        const removed = removeReminderByQuery(
          target
            .replace(/reminder|yaad|rappel|recordatorio|याद|ਯਾਦ|تذكير/gi, '')
            .trim()
        );
        if (removed) {
          return {
            spoken: pickReply(lang, {
              en: `Deleted reminder: ${removed.text}.`,
              ur: `Reminder "${removed.text}" delete kar diya gaya.`,
              pa: `ਰਿਮਾਈਂਡਰ "${removed.text}" ਮਿਟਾ ਦਿੱਤਾ ਗਿਆ ਹੈ।`,
              hi: `रिमाइंडर "${removed.text}" हटा दिया गया है।`,
              ar: `تم حذف التذكير: ${removed.text}.`,
              fr: `Rappel supprimé : ${removed.text}.`,
              es: `Recordatorio eliminado: ${removed.text}.`,
            }),
            actionLabel: 'Deleted reminder',
          };
        }
      }
      addActivity(`Cancelled ${target}`, 'check');
      return {
        spoken: pickReply(lang, {
          en: `Done — ${target} has been cancelled.`,
          ur: `${target} cancel kar diya gaya.`,
          pa: `${target} ਰੱਦ ਕਰ ਦਿੱਤਾ ਗਿਆ ਹੈ।`,
          hi: `${target} रद्द कर दिया गया है।`,
          ar: `تم إلغاء ${target}.`,
          fr: `C'est fait — ${target} a été annulé.`,
          es: `Listo — ${target} ha sido cancelado.`,
        }),
        actionLabel: `Cancelled ${target}`,
      };
    }
    case 'send_message': {
      const rawContact = String(intent.slots.contact || 'Ammi');
      const resolved = resolveMemoryContact(rawContact, getMemoryCard());
      const contactName =
        resolved?.contact.name ?? findContact(rawContact)?.name ?? rawContact;
      memory.shortTerm.lastContact = contactName;
      const msgText = String(intent.slots.message || 'Assalam o Alaikum');
      addActivity(`Message prepared for ${contactName}`, 'check');
      return {
        spoken: pickReply(lang, {
          en: `Message sent to ${contactName}: "${msgText}".`,
          ur: `${contactName} ko message "${msgText}" bhej diya gaya.`,
          pa: `${contactName} ਨੂੰ ਸੁਨੇਹਾ "${msgText}" ਭੇਜ ਦਿੱਤਾ ਗਿਆ ਹੈ।`,
          hi: `${contactName} को संदेश "${msgText}" भेज दिया गया है।`,
          ar: `تم إرسال الرسالة إلى ${contactName}: "${msgText}".`,
          fr: `Message envoyé à ${contactName} : « ${msgText} ».`,
          es: `Mensaje enviado a ${contactName}: "${msgText}".`,
        }),
        actionLabel: `Message sent to ${contactName}`,
      };
    }
    case 'form_fill':
      addActivity('Filled profile form', 'check');
      return {
        spoken: pickReply(lang, {
          en: 'Form filled with your saved profile details.',
          ur: 'Form aap ki details se bhar diya gaya.',
          pa: 'ਤੁਹਾਡੇ ਵੇਰਵਿਆਂ ਨਾਲ ਫਾਰਮ ਭਰ ਦਿੱਤਾ ਗਿਆ ਹੈ।',
          hi: 'आपके विवरण से फॉर्म भर दिया गया है।',
          ar: 'تم ملء النموذج ببياناتك المحفوظة.',
          fr: 'Formulaire rempli avec vos informations enregistrées.',
          es: 'Formulario rellenado con tus datos guardados.',
        }),
        actionLabel: 'Form filled',
      };
    case 'class_update':
      addActivity('Updated class status', 'check');
      return {
        spoken: pickReply(lang, {
          en: 'Class update submitted.',
          ur: 'Class update submit ho gaya.',
          pa: 'ਕਲਾਸ ਅੱਪਡੇਟ ਦਰਜ ਹੋ ਗਿਆ ਹੈ।',
          hi: 'क्लास अपडेट सबमिट हो गया है।',
          ar: 'تم إرسال تحديث الصف.',
          fr: 'Mise à jour du cours envoyée.',
          es: 'Actualización de clase enviada.',
        }),
        actionLabel: 'Class updated',
      };
    default:
      return {
        spoken: pickReply(lang, {
          en: 'Action completed.',
          ur: 'Action mukammal ho gaya.',
          pa: 'ਕਾਰਵਾਈ ਪੂਰੀ ਹੋ ਗਈ ਹੈ।',
          hi: 'कार्रवाई पूरी हो गई है।',
          ar: 'تم تنفيذ الإجراء.',
          fr: 'Action terminée.',
          es: 'Acción completada.',
        }),
        actionLabel: 'Action completed',
      };
  }
}

function executeRoutineOrLocalIntent(
  intent: Intent,
  settings: AppSettings
): { spoken: string; actionLabel: string } {
  const lang = resolveReplyLang(settings);

  switch (intent.kind) {
    case 'call': {
      const rawContact = String(intent.slots.contact || '');
      const memoryCard = getMemoryCard();
      const resolved = rawContact
        ? resolveMemoryContact(rawContact, memoryCard)
        : undefined;
      const contact = resolved?.contact;
      if (contact) {
        memory.shortTerm.lastContact = contact.name;
        const note = resolved?.note ? ` (${resolved.note})` : '';
        addActivity(`Called ${contact.name} (${contact.phone})`, 'mic');
        return {
          spoken:
            settings.slowMode || settings.mode === 'simple'
              ? pickReply(lang, {
                  en: `Calling ${contact.name} at ${contact.phone}${note}.`,
                  ur: `${contact.name} (${contact.phone}) ko call kar raha hoon${note}.`,
                  pa: `${contact.name} (${contact.phone}) ਨੂੰ ਕਾਲ ਕਰ ਰਿਹਾ ਹਾਂ।`,
                  hi: `${contact.name} (${contact.phone}) को कॉल कर रहा हूँ।`,
                  ar: `أتصل بـ ${contact.name} على ${contact.phone}.`,
                  fr: `J'appelle ${contact.name} au ${contact.phone}.`,
                  es: `Llamando a ${contact.name} al ${contact.phone}.`,
                  bn: `${contact.name} (${contact.phone})-এ কল করছি।`,
                  ta: `${contact.name} (${contact.phone}) அழைக்கிறேன்.`,
                  tr: `${contact.name} (${contact.phone}) aranıyor.`,
                  id: `Menelepon ${contact.name} (${contact.phone}).`,
                  sw: `Ninampigia simu ${contact.name} (${contact.phone}).`,
                })
              : pickReply(lang, {
                  en: `Calling ${contact.name} (${contact.phone}) now${note}.`,
                  ur: `${contact.name} (${contact.phone}) ko call mila raha hoon${note}.`,
                  pa: `${contact.name} (${contact.phone}) ਨੂੰ ਹੁਣੇ ਕਾਲ ਮਿਲਾ ਰਿਹਾ ਹਾਂ।`,
                  hi: `${contact.name} (${contact.phone}) को अभी कॉल मिला रहा हूँ।`,
                  ar: `أتصل بـ ${contact.name} (${contact.phone}) الآن.`,
                  fr: `J'appelle ${contact.name} (${contact.phone}) maintenant.`,
                  es: `Llamando a ${contact.name} (${contact.phone}) ahora.`,
                  bn: `${contact.name} (${contact.phone})-এ এখনই কল করছি।`,
                  ta: `${contact.name} (${contact.phone}) இப்போது அழைக்கிறேன்.`,
                  tr: `${contact.name} (${contact.phone}) şimdi aranıyor.`,
                  id: `Menelepon ${contact.name} (${contact.phone}) sekarang.`,
                  sw: `Ninampigia simu ${contact.name} (${contact.phone}) sasa.`,
                }),
          actionLabel: `Calling ${contact.name}`,
        };
      }
      return {
        spoken: pickReply(lang, {
          en: 'Who should I call? Try Ammi, Ahmad, Farhan, Bilal, Sara, or Office.',
          ur: 'Kis ko call karni hai? Ammi, Ahmad, Farhan, Bilal, Sara ya Office mein se batayein.',
          pa: 'ਕਿਸ ਨੂੰ ਕਾਲ ਕਰਨੀ ਹੈ? Ammi, Ahmad, Farhan, Bilal, Sara ਜਾਂ Office ਦੱਸੋ।',
          hi: 'किसे कॉल करनी है? Ammi, Ahmad, Farhan, Bilal, Sara या Office में से बताएं।',
          ar: 'بمن تريد أن أتصل؟ جرب Ammi أو Ahmad أو Farhan أو Bilal أو Sara أو Office.',
          fr: 'Qui dois-je appeler ? Essayez Ammi, Ahmad, Farhan, Bilal, Sara ou Office.',
          es: '¿A quién debo llamar? Prueba Ammi, Ahmad, Farhan, Bilal, Sara u Office.',
          bn: 'কাকে কল করব? Ammi, Ahmad, Farhan, Bilal, Sara বা Office বলুন।',
          ta: 'யாரை அழைக்க வேண்டும்? Ammi, Ahmad, Farhan, Bilal, Sara அல்லது Office சொல்லுங்கள்.',
          tr: 'Kimi aramamı istersiniz? Ammi, Ahmad, Farhan, Bilal, Sara veya Office deneyin.',
          id: 'Siapa yang ingin dihubungi? Coba Ammi, Ahmad, Farhan, Bilal, Sara, atau Office.',
          sw: 'Nimpigie nani? Jaribu Ammi, Ahmad, Farhan, Bilal, Sara, au Office.',
        }),
        actionLabel: 'Asked contact for call',
      };
    }

    case 'memory_save': {
      const rawText = String(intent.slots.raw || '');
      const updates = extractMemoryUpdatesFromText(rawText);
      if (!updates) {
        return {
          spoken: pickReply(lang, {
            en: 'Tell me your name, city, family, or routine and I will save it to your About Me card.',
            ur: 'Apna naam, shehar, family ya routine batayein — main aap ke About Me card mein save kar dunga.',
          }),
          actionLabel: 'Asked About Me details',
        };
      }
      const savedCard = saveMemoryCard(updates);
      const savedBits: string[] = [];
      if (updates.name) savedBits.push(`name: ${savedCard.name}`);
      if (updates.city) savedBits.push(`city: ${savedCard.city}`);
      if (updates.family) savedBits.push(`family: ${savedCard.family}`);
      if (updates.routine) savedBits.push(`routine: ${savedCard.routine}`);
      addActivity(`Updated About Me memory (${savedBits.join(', ')})`, 'check');
      return {
        spoken: pickReply(lang, {
          en: `Saved to your About Me card: ${savedBits.join(', ')}. You can view, edit, or delete this anytime on your Dashboard.`,
          ur: `Yaad rakh liya! Aap ke About Me card mein save ho gaya: ${savedBits.join(', ')}. Dashboard par jab chahein dekh ya delete kar sakte hain.`,
        }),
        actionLabel: 'Updated About Me memory',
      };
    }

    case 'reminder': {
      const text = String(intent.slots.text || 'Follow up');
      const timeLabel = String(intent.slots.timeLabel || 'Today');
      addReminder(text, timeLabel);
      return {
        spoken: pickReply(lang, {
          en: `Reminder saved: "${text}" for ${timeLabel}.`,
          ur: `Yaad-dihani add kar di: "${text}" (${timeLabel}).`,
          pa: `ਰਿਮਾਈਂਡਰ ਸੁਰੱਖਿਅਤ ਹੋ ਗਿਆ: "${text}" (${timeLabel})।`,
          hi: `रिमाइंडर सहेज लिया गया: "${text}" (${timeLabel})।`,
          ar: `تم حفظ التذكير: "${text}" (${timeLabel}).`,
          fr: `Rappel enregistré : « ${text} » pour ${timeLabel}.`,
          es: `Recordatorio guardado: "${text}" para ${timeLabel}.`,
        }),
        actionLabel: `Added reminder (${timeLabel})`,
      };
    }

    case 'alarm': {
      const mode = String(intent.slots.mode || 'alarm');
      const time = String(intent.slots.time || '7:00 AM');
      const isTimer = mode === 'timer';
      addActivity(`Set ${mode} for ${time}`, 'bell');
      return {
        spoken: pickReply(lang, {
          en: `${isTimer ? 'Timer' : 'Alarm'} set for ${time}.`,
          ur: `${time} ka ${mode} laga diya gaya hai.`,
          pa: `${time} ਲਈ ${isTimer ? 'ਟਾਈਮਰ' : 'ਅਲਾਰਮ'} ਲਗਾ ਦਿੱਤਾ ਗਿਆ ਹੈ।`,
          hi: `${time} के लिए ${isTimer ? 'टाइमर' : 'अलार्म'} सेट कर दिया गया है।`,
          ar: `تم ضبط ${isTimer ? 'المؤقت' : 'المنبه'} على ${time}.`,
          fr: `${isTimer ? 'Minuteur' : 'Alarme'} réglé pour ${time}.`,
          es: `${isTimer ? 'Temporizador' : 'Alarma'} configurado para ${time}.`,
          bn: `${time}-এর জন্য ${isTimer ? 'টাইমার' : 'অ্যালার্ম'} সেট করা হয়েছে।`,
          ta: `${time} மணிக்கு ${isTimer ? 'டைமர்' : 'அலாரம்'} அமைக்கப்பட்டது.`,
          tr: `${time} için ${isTimer ? 'zamanlayıcı' : 'alarm'} kuruldu.`,
          id: `${isTimer ? 'Pengatur waktu' : 'Alarm'} disetel untuk ${time}.`,
          sw: `${isTimer ? 'Kipima muda' : 'Kengele'} imewekwa saa ${time}.`,
        }),
        actionLabel: `Set ${mode} (${time})`,
      };
    }

    case 'settings_toggle': {
      const setting = String(intent.slots.setting || 'Wi-Fi');
      const state = String(intent.slots.state || 'on');
      const isOn = state === 'on';
      addActivity(`Turned ${setting} ${state}`, 'check');
      return {
        spoken: pickReply(lang, {
          en: `${setting} turned ${state}.`,
          ur: `${setting} ${isOn ? 'on' : 'band'} kar diya hai.`,
          pa: `${setting} ${isOn ? 'ਚਾਲੂ' : 'ਬੰਦ'} ਕਰ ਦਿੱਤਾ ਗਿਆ ਹੈ।`,
          hi: `${setting} ${isOn ? 'चालू' : 'बंद'} कर दिया गया है।`,
          ar: `تم ${isOn ? 'تشغيل' : 'إيقاف'} ${setting}.`,
          fr: `${setting} ${isOn ? 'activé' : 'désactivé'}.`,
          es: `${setting} ${isOn ? 'activado' : 'desactivado'}.`,
        }),
        actionLabel: `${setting} ${state}`,
      };
    }

    case 'calendar_read': {
      const reminders = getReminders().filter((r) => !r.done);
      const day = String(intent.slots.day || 'today');
      const isTomorrow = day === 'tomorrow';
      if (reminders.length === 0) {
        return {
          spoken: pickReply(lang, {
            en: `Your schedule for ${day} is clear.`,
            ur: `${isTomorrow ? 'Kal' : 'Aaj'} ke liye koi pending task nahi hai.`,
            pa: `${isTomorrow ? 'ਭਲਕੇ' : 'ਅੱਜ'} ਲਈ ਕੋਈ ਬਕਾਇਆ ਕੰਮ ਨਹੀਂ ਹੈ।`,
            hi: `${isTomorrow ? 'कल' : 'आज'} के लिए कोई बाकी काम नहीं है।`,
            ar: `جدولك ${isTomorrow ? 'لغد' : 'لليوم'} فارغ.`,
            fr: `Votre programme pour ${isTomorrow ? 'demain' : "aujourd'hui"} est libre.`,
            es: `Tu horario para ${isTomorrow ? 'mañana' : 'hoy'} está libre.`,
          }),
          actionLabel: 'Read schedule (clear)',
        };
      }
      const list = reminders
        .slice(0, settings.slowMode ? 1 : 3)
        .map((r) => `${r.text} (${r.timeLabel})`)
        .join('; ');
      return {
        spoken: pickReply(lang, {
          en: `You have ${reminders.length} pending items: ${list}.`,
          ur: `Aap ke ${reminders.length} tasks hain: ${list}.`,
          pa: `ਤੁਹਾਡੇ ${reminders.length} ਕੰਮ ਬਾਕੀ ਹਨ: ${list}।`,
          hi: `आपके ${reminders.length} काम बाकी हैं: ${list}।`,
          ar: `لديك ${reminders.length} مهام معلقة: ${list}.`,
          fr: `Vous avez ${reminders.length} tâches en attente : ${list}.`,
          es: `Tienes ${reminders.length} tareas pendientes: ${list}.`,
        }),
        actionLabel: `Read schedule (${reminders.length} items)`,
      };
    }

    case 'read_notifications': {
      const activities = getActivities();
      const top = activities
        .slice(0, settings.slowMode ? 1 : 2)
        .map((a) => a.title)
        .join('. ');
      return {
        spoken: top
          ? pickReply(lang, {
              en: `Latest updates: ${top}.`,
              ur: `Aakhri updates: ${top}.`,
              pa: `ਤਾਜ਼ਾ ਅੱਪਡੇਟ: ${top}।`,
              hi: `ताज़ा अपडेट: ${top}।`,
              ar: `آخر التحديثات: ${top}.`,
              fr: `Dernières mises à jour : ${top}.`,
              es: `Últimas novedades: ${top}.`,
            })
          : pickReply(lang, {
              en: 'No new notifications.',
              ur: 'Koi naya notification nahi hai.',
              pa: 'ਕੋਈ ਨਵਾਂ ਨੋਟੀਫਿਕੇਸ਼ਨ ਨਹੀਂ ਹੈ।',
              hi: 'कोई नया नोटिफिकेशन नहीं है।',
              ar: 'لا توجد إشعارات جديدة.',
              fr: 'Aucune nouvelle notification.',
              es: 'No hay notificaciones nuevas.',
            }),
        actionLabel: 'Read notifications',
      };
    }

    case 'weather': {
      const mode = String(intent.slots.mode || 'weather');
      if (mode === 'search') {
        const query = String(intent.slots.query || '');
        addActivity(`Searched: ${query}`, 'mic');
        return {
          spoken: pickReply(lang, {
            en: `Ready with quick results for "${query}".`,
            ur: `"${query}" ke liye quick summary tayyar hai.`,
            pa: `"${query}" ਲਈ ਤੁਰੰਤ ਨਤੀਜੇ ਤਿਆਰ ਹਨ।`,
            hi: `"${query}" के लिए त्वरित परिणाम तैयार हैं।`,
            ar: `النتائج السريعة لـ "${query}" جاهزة.`,
            fr: `Voici un résumé rapide pour « ${query} ».`,
            es: `Resultados rápidos listos para "${query}".`,
          }),
          actionLabel: 'Web search summary',
        };
      }
      return {
        spoken: pickReply(lang, {
          en: 'Today is pleasant and mostly sunny around 24 degrees Celsius.',
          ur: 'Aaj mausam khushgawar hai, taqreeban 24 degrees aur halki dhoop hai.',
          pa: 'ਅੱਜ ਮੌਸਮ ਸੁਹਾਵਣਾ ਹੈ, ਲਗਭਗ 24 ਡਿਗਰੀ ਅਤੇ ਹਲਕੀ ਧੁੱਪ ਹੈ।',
          hi: 'आज मौसम सुहावना है, लगभग 24 डिग्री और हल्की धूप है।',
          ar: 'الطقس اليوم لطيف ومشمس غالباً حول 24 درجة مئوية.',
          fr: 'Le temps est agréable et ensoleillé aujourd’hui, environ 24 degrés.',
          es: 'Hoy está agradable y mayormente soleado, alrededor de 24 grados.',
          bn: 'আজ আবহাওয়া মনোরম, প্রায় ২৪ ডিগ্রি সেলসিয়াস এবং হালকা রোদ আছে।',
          ta: 'இன்று வானிலை இதமாகவும், சுமார் 24 டிகிரி செல்சியஸாகவும் உள்ளது.',
          tr: 'Bugün hava güzel ve güneşli, yaklaşık 24 derece.',
          id: 'Cuaca hari ini cerah dan nyaman sekitar 24 derajat Celsius.',
          sw: 'Hali ya hewa leo ni nzuri yenye jua kiasi, takriban nyuzi 24.',
        }),
        actionLabel: 'Checked weather',
      };
    }

    case 'open_app': {
      const app = String(intent.slots.app || 'App');
      addActivity(`Opened ${app}`, 'check');
      return {
        spoken: pickReply(lang, {
          en: `Opening ${app}.`,
          ur: `${app} khol raha hoon.`,
          pa: `${app} ਖੋਲ੍ਹ ਰਿਹਾ ਹਾਂ।`,
          hi: `${app} खोल रहा हूँ।`,
          ar: `جاري فتح ${app}.`,
          fr: `Ouverture de ${app}.`,
          es: `Abriendo ${app}.`,
          bn: `${app} খোলা হচ্ছে।`,
          ta: `${app} திறக்கப்படுகிறது.`,
          tr: `${app} açılıyor.`,
          id: `Membuka ${app}.`,
          sw: `Inafungua ${app}.`,
        }),
        actionLabel: `Open ${app}`,
      };
    }

    case 'music': {
      addActivity('Started music playback', 'mic');
      return {
        spoken: pickReply(lang, {
          en: 'Playing your music mix. Say "stop" anytime.',
          ur: 'Music chalaya ja raha hai. Rokne ke liye "stop" bolein.',
          pa: 'ਸੰਗੀਤ ਚਲਾਇਆ ਜਾ ਰਿਹਾ ਹੈ। ਰੋਕਣ ਲਈ "stop" ਕਹੋ।',
          hi: 'संगीत चलाया जा रहा है। रोकने के लिए "रुको" या "stop" कहें।',
          ar: 'يتم تشغيل الموسيقى. قل "توقف" في أي وقت.',
          fr: 'Lecture de votre musique. Dites « arrête » à tout moment.',
          es: 'Reproduciendo tu música. Di "para" cuando quieras.',
        }),
        actionLabel: 'Playing music',
      };
    }

    case 'greeting': {
      const wakeOnly = Boolean(intent.slots.wakeOnly);
      const savedName = getMemoryCard().name.trim();
      const nameSuffix = savedName ? ` ${savedName}` : '';
      if (wakeOnly) {
        return {
          spoken: pickReply(lang, {
            en: `Yes${nameSuffix}, I am listening! How can I help?`,
            ur: `Ji${nameSuffix}, main sun raha hoon! Aap kya madad chahte hain?`,
            pa: `ਹਾਂ ਜੀ${nameSuffix}, ਮੈਂ ਸੁਣ ਰਿਹਾ ਹਾਂ! ਕੀ ਮਦਦ ਕਰਾਂ?`,
            hi: `जी${nameSuffix}, मैं सुन रहा हूँ! बताइए क्या मदद करूँ?`,
            ar: `نعم${nameSuffix}، أنا أستمع! كيف يمكنني مساعدتك؟`,
            fr: `Oui${nameSuffix}, je vous écoute ! Comment puis-je vous aider ?`,
            es: `Sí${nameSuffix}, ¡te escucho! ¿En qué puedo ayudarte?`,
          }),
          actionLabel: 'Wake greeting',
        };
      }
      return {
        spoken: pickReply(lang, {
          en: `Hello${nameSuffix}! I am Hello Shan. Ask me to call someone, set a reminder, read your schedule, or start a payment.`,
          ur: `Assalam o Alaikum${nameSuffix}! Main Hello Shan hoon. Aap call, reminder, schedule ya payment ke liye bol sakte hain.`,
          pa: `ਸਤ ਸ੍ਰੀ ਅਕਾਲ${nameSuffix}! ਮੈਂ Hello Shan ਹਾਂ। ਤੁਸੀਂ ਕਾਲ, ਰਿਮਾਈਂਡਰ, ਸ਼ਡਿਊਲ ਜਾਂ ਭੁਗਤਾਨ ਲਈ ਕਹਿ ਸਕਦੇ ਹੋ।`,
          hi: `नमस्ते${nameSuffix}! मैं Hello Shan हूँ। आप कॉल, रिमाइंडर, शेड्यूल या भुगतान के लिए बोल सकते हैं।`,
          ar: `مرحباً${nameSuffix}! أنا Hello Shan. اطلب مني الاتصال، أو ضبط تذكير، أو قراءة جدولك، أو بدء دفعة.`,
          fr: `Bonjour${nameSuffix} ! Je suis Hello Shan. Demandez-moi d’appeler quelqu’un, de créer un rappel, de lire votre agenda ou de lancer un paiement.`,
          es: `¡Hola${nameSuffix}! Soy Hello Shan. Pídeme llamar a alguien, guardar un recordatorio, leer tu horario o iniciar un pago.`,
        }),
        actionLabel: 'Greeting',
      };
    }

    case 'capabilities':
      return {
        spoken: settings.slowMode
          ? pickReply(lang, {
              en: 'I can make calls, save reminders, read your schedule, and safely verify payments one step at a time.',
              ur: 'Main call mila sakta hoon, reminders save kar sakta hoon, schedule suna sakta hoon, aur payment verify kar sakta hoon.',
              pa: 'ਮੈਂ ਕਾਲ ਕਰ ਸਕਦਾ ਹਾਂ, ਰਿਮਾਈਂਡਰ ਰੱਖ ਸਕਦਾ ਹਾਂ, ਸ਼ਡਿਊਲ ਸੁਣਾ ਸਕਦਾ ਹਾਂ, ਅਤੇ ਭੁਗਤਾਨ ਦੀ ਪੁਸ਼ਟੀ ਕਰ ਸਕਦਾ ਹਾਂ।',
              hi: 'मैं कॉल कर सकता हूँ, रिमाइंडर सहेज सकता हूँ, शेड्यूल पढ़ सकता हूँ, और भुगतान सत्यापित कर सकता हूँ।',
              ar: 'يمكنني إجراء المكالمات، وحفظ التذكيرات، وقراءة جدولك، والتحقق من المدفوعات خطوة بخطوة.',
              fr: 'Je peux passer des appels, enregistrer des rappels, lire votre agenda et vérifier vos paiements étape par étape.',
              es: 'Puedo hacer llamadas, guardar recordatorios, leer tu horario y verificar pagos paso a paso.',
            })
          : pickReply(lang, {
              en: 'I can place calls, save reminders and alarms, toggle Wi-Fi or Do Not Disturb, read your schedule and notifications, and safely guide payments with verification.',
              ur: 'Main Urdu aur English mein call mila sakta hoon, reminders aur alarms laga sakta hoon, schedule suna sakta hoon, aur verification ke saath payments record kar sakta hoon.',
              pa: 'ਮੈਂ ਕਾਲ ਕਰ ਸਕਦਾ ਹਾਂ, ਰਿਮਾਈਂਡਰ ਅਤੇ ਅਲਾਰਮ ਲਗਾ ਸਕਦਾ ਹਾਂ, ਵਾਈ-ਫਾਈ ਬਦਲ ਸਕਦਾ ਹਾਂ, ਸ਼ਡਿਊਲ ਸੁਣਾ ਸਕਦਾ ਹਾਂ ਅਤੇ ਭੁਗਤਾਨ ਦੀ ਤਸਦੀਕ ਕਰ ਸਕਦਾ ਹਾਂ।',
              hi: 'मैं कॉल कर सकता हूँ, रिमाइंडर और अलार्म लगा सकता हूँ, वाई-फाई बदल सकता हूँ, शेड्यूल पढ़ सकता हूँ और सत्यापन के साथ भुगतान कर सकता हूँ।',
              ar: 'يمكنني الاتصال، وضبط المنبه والتذكيرات، وتبديل الإعدادات، وقراءة جدولك وإشعاراتك، وإرشادك في المدفوعات بأمان.',
              fr: 'Je peux passer des appels, créer des rappels et alarmes, activer le Wi-Fi, lire votre agenda et vos notifications, et guider vos paiements.',
              es: 'Puedo hacer llamadas, guardar recordatorios y alarmas, activar Wi-Fi, leer tu horario y notificaciones, y guiar pagos con verificación.',
            }),
        actionLabel: 'Listed capabilities',
      };

    case 'stop':
      return {
        spoken: pickReply(lang, {
          en: 'Okay, stopping now. Goodbye!',
          ur: 'Theek hai, Khuda Hafiz!',
          pa: 'ਠੀਕ ਹੈ, ਰੁੱਕ ਰਿਹਾ ਹਾਂ। ਸਤ ਸ੍ਰੀ ਅਕਾਲ!',
          hi: 'ठीक है, अभी रुक रहा हूँ। अलविदा!',
          ar: 'حسناً، سأتوقف الآن. مع السلامة!',
          fr: 'D’accord, j’arrête maintenant. Au revoir !',
          es: 'Vale, me detengo ahora. ¡Adiós!',
        }),
        actionLabel: 'Stopped voice loop',
      };

    default:
      return {
        spoken: pickReply(lang, {
          en: 'I did not quite get that. I can set an alarm, call Ammi, or remind you — what would you like?',
          ur: 'Main samajh nahi paaya. Main alarm laga sakta hoon, Ammi ko call kar sakta hoon, ya yaad dila sakta hoon — aap kya karwana chahte hain?',
          pa: 'ਮੈਂ ਇਹ ਸਮਝ ਨਹੀਂ ਸਕਿਆ। ਮੈਂ ਅਲਾਰਮ ਲਗਾ ਸਕਦਾ ਹਾਂ, ਅੰਮੀ ਨੂੰ ਕਾਲ ਕਰ ਸਕਦਾ ਹਾਂ, ਜਾਂ ਯਾਦ ਕਰਵਾ ਸਕਦਾ ਹਾਂ — ਤੁਸੀਂ ਕੀ ਚਾਹੁੰਦੇ ਹੋ?',
          hi: 'मैं यह समझ नहीं पाया। मैं अलार्म लगा सकता हूँ, अम्मी को कॉल कर सकता हूँ, या याद दिला सकता हूँ — आप क्या करना चाहते हैं?',
          ar: 'لم أفهم ذلك تماماً. يمكنني ضبط منبه، أو الاتصال بأمي، أو تذكيرك — ماذا تريد أن أفعل؟',
          fr: 'Je n’ai pas bien compris. Je peux régler une alarme, appeler Ammi ou vous rappeler quelque chose — que voulez-vous faire ?',
          es: 'No entendí bien eso. Puedo poner una alarma, llamar a Ammi o recordarte algo — ¿qué te gustaría hacer?',
          bn: 'আমি ঠিক বুঝতে পারিনি। আমি অ্যালার্ম সেট করতে, আম্মিকে কল করতে বা মনে করিয়ে দিতে পারি — আপনি কী করতে চান?',
          ta: 'எனக்கு சரியாகப் புரியவில்லை. அலாரம் வைக்க, அம்மாவை அழைக்க அல்லது நினைவூட்ட முடியும் — நீங்கள் என்ன செய்ய விரும்புகிறீர்கள்?',
          tr: 'Tam anlayamadım. Alarm kurabilir, Ammiyi arayabilir veya hatırlatıcı ekleyebilirim — ne yapmak istersiniz?',
          id: 'Saya kurang mengerti. Saya bisa pasang alarm, menelepon Ammi, atau membuat pengingat — Anda ingin melakukan apa?',
          sw: 'Sikuelewa vizuri. Ninaweza kuweka kengele, kumpigia simu Ammi, au kukukumbusha — ungependa nifanye nini?',
        }),
        actionLabel: 'Clarified unknown command',
      };
  }
}

async function handleCorrection(
  intent: Intent,
  settings: AppSettings,
  online?: boolean
): Promise<TurnResult> {
  const lang = resolveReplyLang(settings);
  const correctionType = String(intent.slots.correctionType || 'other_one');

  if (correctionType === 'repeat') {
    const lastTurn = memory.turns[memory.turns.length - 1];
    const spoken =
      lastTurn?.agentReply ??
      pickReply(lang, {
        en: 'Nothing to repeat yet.',
        ur: 'Abhi koi pichli baat maujood nahi hai.',
        pa: 'ਹਾਲੇ ਦੁਹਰਾਉਣ ਲਈ ਕੁਝ ਨਹੀਂ ਹੈ।',
        hi: 'अभी दोहराने के लिए कुछ नहीं है।',
        ar: 'لا يوجد شيء لتكراره بعد.',
        fr: 'Rien à répéter pour le moment.',
        es: 'Nada que repetir todavía.',
      });
    return {
      spoken,
      done: true,
      awaitingConfirm: Boolean(pendingAction || paymentState.active),
      actionLabel: 'Repeated last reply',
      intent,
      memory: getMemory(),
    };
  }

  if (correctionType === 'go_back') {
    if (paymentState.active) {
      const flowRes = runPaymentFlow(paymentState, 'go back', settings);
      paymentState = flowRes.state;
      return {
        spoken: flowRes.spoken,
        done: flowRes.done,
        awaitingConfirm: flowRes.awaitingConfirm,
        actionLabel: flowRes.actionLabel,
        intent,
        memory: getMemory(),
      };
    }
    if (pendingAction) {
      pendingAction = null;
      return {
        spoken: pickReply(lang, {
          en: 'Went back and cancelled the pending confirmation.',
          ur: 'Pichla action wapas le liya gaya.',
          pa: 'ਪਿਛਲੀ ਕਾਰਵਾਈ ਵਾਪਸ ਲੈ ਲਈ ਗਈ ਹੈ।',
          hi: 'पिछली कार्रवाई वापस ले ली गई है।',
          ar: 'تم التراجع وإلغاء التأكيد المعلق.',
          fr: 'Retour effectué et confirmation en attente annulée.',
          es: 'Volví atrás y cancelé la confirmación pendiente.',
        }),
        done: true,
        awaitingConfirm: false,
        actionLabel: 'Went back',
        intent,
        memory: getMemory(),
      };
    }
    return {
      spoken: pickReply(lang, {
        en: 'Went back. What would you like to do instead?',
        ur: 'Wapas aa gaye. Agla hukam bolein.',
        pa: 'ਵਾਪਸ ਆ ਗਏ। ਅਗਲਾ ਹੁਕਮ ਬੋਲੋ।',
        hi: 'वापस आ गए। अगला आदेश बोलें।',
        ar: 'تم الرجوع. ماذا تريد أن تفعل بدلاً من ذلك؟',
        fr: 'Retour effectué. Que voulez-vous faire à la place ?',
        es: 'Volví atrás. ¿Qué te gustaría hacer en su lugar?',
      }),
      done: true,
      awaitingConfirm: false,
      actionLabel: 'Went back',
      intent,
      memory: getMemory(),
    };
  }

  if (correctionType === 'correct_amount') {
    if (paymentState.active) {
      paymentState.step = 3;
      return {
        spoken: pickReply(lang, {
          en: 'Okay, how much in PKR would you like to send?',
          ur: 'Theek hai, kitne rupay bhejne hain?',
          pa: 'ਠੀਕ ਹੈ, ਕਿੰਨੇ ਰੁਪਏ ਭੇਜਣੇ ਹਨ?',
          hi: 'ठीक है, कितने रुपये भेजने हैं?',
          ar: 'حسناً، كم المبلغ الذي تريد إرساله بالروبية؟',
          fr: 'D’accord, combien en PKR souhaitez-vous envoyer ?',
          es: 'Vale, ¿cuánto en PKR deseas enviar?',
        }),
        done: false,
        awaitingConfirm: true,
        actionLabel: 'Payment step 3 • ask amount',
        intent,
        memory: getMemory(),
      };
    }
    return {
      spoken: pickReply(lang, {
        en: 'Got it — please tell me what amount you meant.',
        ur: 'Theek hai, dobara sahi raqam batayein.',
        pa: 'ਠੀਕ ਹੈ, ਸਹੀ ਰਕਮ ਦੁਬਾਰਾ ਦੱਸੋ।',
        hi: 'ठीक है, सही राशि दोबारा बताएं।',
        ar: 'فهمت — أخبرني بالمبلغ الصحيح.',
        fr: 'Compris — dites-moi quel montant vous vouliez.',
        es: 'Entendido — dime qué cantidad querías decir.',
      }),
      done: true,
      awaitingConfirm: false,
      actionLabel: 'Correction requested',
      intent,
      memory: getMemory(),
    };
  }

  if (correctionType === 'correct_method') {
    if (paymentState.active) {
      paymentState.step = 1;
      const enabledNames =
        getPaymentMethods()
          .filter((m) => m.enabled)
          .map((m) => m.displayName || m.name)
          .join(', ') || 'Manual (JazzCash / EasyPaisa / NayaPay)';
      return {
        spoken: pickReply(lang, {
          en: `Okay, which payment method would you like to use? Available now: ${enabledNames}.`,
          ur: `Theek hai, kaunsa payment method use karein? Maujooda options: ${enabledNames}.`,
          pa: `ਠੀਕ ਹੈ, ਕਿਹੜਾ ਭੁਗਤਾਨ ਤਰੀਕਾ ਵਰਤਣਾ ਹੈ? ਮੌਜੂਦਾ: ${enabledNames}।`,
          hi: `ठीक है, कौन-सा भुगतान तरीका उपयोग करें? उपलब्ध: ${enabledNames}।`,
          ar: `حسناً، أي طريقة دفع تريد استخدامها؟ المتاح: ${enabledNames}.`,
          fr: `D’accord, quelle méthode de paiement voulez-vous utiliser ? Disponible : ${enabledNames}.`,
          es: `Vale, ¿qué método de pago deseas usar? Disponible: ${enabledNames}.`,
        }),
        done: false,
        awaitingConfirm: true,
        actionLabel: 'Payment step 1 • ask method',
        intent,
        memory: getMemory(),
      };
    }
    return {
      spoken: pickReply(lang, {
        en: 'Got it — please tell me which payment method you meant.',
        ur: 'Theek hai, dobara sahi payment method batayein.',
        pa: 'ਠੀਕ ਹੈ, ਸਹੀ ਭੁਗਤਾਨ ਤਰੀਕਾ ਦੁਬਾਰਾ ਦੱਸੋ।',
        hi: 'ठीक है, सही भुगतान तरीका दोबारा बताएं।',
        ar: 'فهمت — أخبرني بطريقة الدفع التي تقصدها.',
        fr: 'Compris — dites-moi quelle méthode vous vouliez.',
        es: 'Entendido — dime qué método de pago querías decir.',
      }),
      done: true,
      awaitingConfirm: false,
      actionLabel: 'Correction requested',
      intent,
      memory: getMemory(),
    };
  }

  // "no, the other one" or explicit replacement
  let wrongName =
    (intent.slots.wrongContact as string | undefined) ??
    memory.shortTerm.lastContact;
  let newContactName = intent.slots.correctedContact as string | undefined;

  if (correctionType === 'other_one' && memory.shortTerm.lastContact) {
    const current = findContact(memory.shortTerm.lastContact);
    if (current) {
      wrongName = current.name;
      const alt = getAlternateContact(current);
      newContactName = alt.name;
    }
  }

  const rawCorrectedMethod = intent.slots.correctedMethod as string | undefined;
  const rawCorrectedAmount = intent.slots.correctedAmount;
  const hasCorrectedAmount =
    rawCorrectedAmount !== undefined &&
    rawCorrectedAmount !== null &&
    rawCorrectedAmount !== '';

  if (newContactName || rawCorrectedMethod || hasCorrectedAmount) {
    const allMethods = getPaymentMethods();
    const enabledNames =
      allMethods
        .filter((m) => m.enabled)
        .map((m) => m.displayName || m.name)
        .join(', ') || 'Manual (JazzCash / EasyPaisa / NayaPay)';

    const ackParts: string[] = [];
    const errorParts: string[] = [];
    const changedLabels: string[] = [];

    let resolvedContact: Contact | undefined;
    let fixedContactName: string | undefined;
    let prevContactName: string | undefined;
    if (newContactName) {
      resolvedContact = findContact(newContactName);
      fixedContactName = resolvedContact?.name ?? newContactName;
      prevContactName =
        wrongName && wrongName !== fixedContactName ? wrongName : 'that';
      memory.shortTerm.wrongContact = prevContactName;
      memory.shortTerm.lastContact = fixedContactName;
      ackParts.push(
        pickReply(lang, {
          en: `You said ${fixedContactName}, not ${prevContactName} — fixed.`,
          ur: `Aap ne ${fixedContactName} kaha, ${prevContactName} nahi — theek kar diya.`,
          pa: `ਤੁਸੀਂ ${fixedContactName} ਕਿਹਾ, ${prevContactName} ਨਹੀਂ — ਠੀਕ ਕਰ ਦਿੱਤਾ।`,
          hi: `आपने ${fixedContactName} कहा, ${prevContactName} नहीं — ठीक कर दिया।`,
          ar: `قلت ${fixedContactName} وليس ${prevContactName} — تم التعديل.`,
          fr: `Vous avez dit ${fixedContactName}, pas ${prevContactName} — corrigé.`,
          es: `Dijiste ${fixedContactName}, no ${prevContactName} — corregido.`,
        })
      );
      changedLabels.push(`contact to ${fixedContactName}`);
    }

    let validMethod: PaymentMethod | undefined;
    let validWalletName: string | undefined;
    if (rawCorrectedMethod) {
      const mentioned = findPaymentMethodInText(rawCorrectedMethod, allMethods);
      if (mentioned && !mentioned.enabled) {
        const reasonPart = mentioned.disabledReason
          ? ` (${mentioned.disabledReason})`
          : '';
        errorParts.push(
          pickReply(lang, {
            en: `${mentioned.name} is not connected yet${reasonPart}. Available methods are: ${enabledNames}.`,
            ur: `${mentioned.name} abhi connected nahi hai${reasonPart}. Sirf ${enabledNames} chal rahe hain — purana method hi rakha hai.`,
            pa: `${mentioned.name} ਹਾਲੇ ਜੁੜਿਆ ਨਹੀਂ ਹੈ${reasonPart}। ਮੌਜੂਦਾ ਤਰੀਕੇ: ${enabledNames}।`,
            hi: `${mentioned.name} अभी जुड़ा नहीं है${reasonPart}। उपलब्ध तरीके: ${enabledNames}।`,
            ar: `${mentioned.name} غير متصل بعد${reasonPart}. الطرق المتاحة: ${enabledNames}.`,
            fr: `${mentioned.name} n'est pas encore connecté${reasonPart}. Disponibles : ${enabledNames}.`,
            es: `${mentioned.name} aún no está conectado${reasonPart}. Disponibles: ${enabledNames}.`,
          })
        );
      } else if (mentioned && mentioned.enabled) {
        validMethod = mentioned;
        validWalletName =
          mentioned.type === 'manual' ? rawCorrectedMethod : mentioned.name;
        memory.shortTerm.lastMethod = validWalletName;
        ackParts.push(
          pickReply(lang, {
            en: `Switched method to ${validWalletName}.`,
            ur: `Payment method ${validWalletName} kar diya.`,
            pa: `ਭੁਗਤਾਨ ਤਰੀਕਾ ${validWalletName} ਕਰ ਦਿੱਤਾ ਗਿਆ।`,
            hi: `भुगतान तरीका ${validWalletName} कर दिया गया।`,
            ar: `تم تغيير الطريقة إلى ${validWalletName}.`,
            fr: `Méthode changée pour ${validWalletName}.`,
            es: `Método cambiado a ${validWalletName}.`,
          })
        );
        changedLabels.push(`method to ${validWalletName}`);
      } else {
        errorParts.push(
          pickReply(lang, {
            en: `${rawCorrectedMethod} is not available. Available methods are: ${enabledNames}.`,
            ur: `${rawCorrectedMethod} abhi available nahi hai. Sirf ${enabledNames} chal rahe hain.`,
            pa: `${rawCorrectedMethod} ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਮੌਜੂਦਾ: ${enabledNames}।`,
            hi: `${rawCorrectedMethod} उपलब्ध नहीं है। उपलब्ध: ${enabledNames}।`,
            ar: `${rawCorrectedMethod} غير متاح. المتاح: ${enabledNames}.`,
            fr: `${rawCorrectedMethod} n'est pas disponible. Disponibles : ${enabledNames}.`,
            es: `${rawCorrectedMethod} no está disponible. Disponibles: ${enabledNames}.`,
          })
        );
      }
    }

    let validAmount: number | undefined;
    if (hasCorrectedAmount) {
      validAmount = parsePositiveAmount(String(rawCorrectedAmount));
      if (!validAmount) {
        errorParts.push(
          pickReply(lang, {
            en: 'Please say a positive amount in PKR, for example 500.',
            ur: 'Meherbani karke sahi raqam batayein, jaise 500 rupay.',
            pa: 'ਕਿਰਪਾ ਕਰਕੇ ਸਹੀ ਰਕਮ ਦੱਸੋ, ਜਿਵੇਂ 500 ਰੁਪਏ।',
            hi: 'कृपया सही राशि बताएं, जैसे 500 रुपये।',
            ar: 'يرجى ذكر مبلغ صحيح بالروبية، مثلاً 500.',
            fr: 'Veuillez indiquer un montant positif en PKR, par exemple 500.',
            es: 'Por favor di una cantidad positiva en PKR, por ejemplo 500.',
          })
        );
      } else {
        memory.shortTerm.lastAmount = validAmount;
        ackParts.push(
          pickReply(lang, {
            en: `Updated amount to Rs ${validAmount}.`,
            ur: `Raqam Rs ${validAmount} kar di.`,
            pa: `ਰਕਮ Rs ${validAmount} ਕਰ ਦਿੱਤੀ।`,
            hi: `राशि Rs ${validAmount} कर दी।`,
            ar: `تم تحديث المبلغ إلى Rs ${validAmount}.`,
            fr: `Montant mis à jour à Rs ${validAmount}.`,
            es: `Cantidad actualizada a Rs ${validAmount}.`,
          })
        );
        changedLabels.push(`amount to Rs ${validAmount}`);
      }
    }

    if (paymentState.active) {
      if (resolvedContact) {
        paymentState.contact = resolvedContact;
        paymentState.negatedContact = prevContactName;
        paymentState.contactVerified = paymentState.step >= 3;
      }
      if (validMethod) {
        paymentState.method = validMethod;
        paymentState.walletName = validWalletName;
      }
      if (validAmount !== undefined) {
        paymentState.amount = validAmount;
      }

      if (
        paymentState.step < 4 &&
        paymentState.method &&
        paymentState.contact &&
        paymentState.amount &&
        paymentState.amount > 0 &&
        validAmount !== undefined
      ) {
        paymentState.contactVerified = true;
        paymentState.step = 4;
      } else if (paymentState.step === 1 && validMethod) {
        paymentState.step = 2;
      }

      let followUp = '';
      if (paymentState.step === 4) {
        followUp = buildPaymentReadback(paymentState, lang);
      } else if (paymentState.step === 2) {
        if (paymentState.contact) {
          followUp = pickReply(lang, {
            en: `Found ${paymentState.contact.name} (${paymentState.contact.phone}). Is this right?`,
            ur: `Found ${paymentState.contact.name} (${paymentState.contact.phone}). Kya yeh theek hai?`,
            pa: `ਮਿਲਿਆ ${paymentState.contact.name} (${paymentState.contact.phone})। ਕੀ ਇਹ ਠੀਕ ਹੈ?`,
            hi: `मिला ${paymentState.contact.name} (${paymentState.contact.phone})। क्या यह ठीक है?`,
            ar: `تم العثور على ${paymentState.contact.name} (${paymentState.contact.phone}). هل هذا صحيح؟`,
            fr: `Trouvé ${paymentState.contact.name} (${paymentState.contact.phone}). C'est correct ?`,
            es: `Encontrado ${paymentState.contact.name} (${paymentState.contact.phone}). ¿Es correcto?`,
          });
        } else {
          followUp = pickReply(lang, {
            en: 'Who would you like to send money to?',
            ur: 'Kis ko paise bhejne hain? Naam ya number batayein.',
            pa: 'ਪੈਸੇ ਕਿਸ ਨੂੰ ਭੇਜਣੇ ਹਨ? ਨਾਮ ਜਾਂ ਨੰਬਰ ਦੱਸੋ।',
            hi: 'पैसे किसे भेजने हैं? नाम या नंबर बताएं।',
            ar: 'لمن تريد إرسال المال؟',
            fr: 'À qui souhaitez-vous envoyer l’argent ?',
            es: '¿A quién deseas enviar dinero?',
          });
        }
      } else if (paymentState.step === 3) {
        followUp = pickReply(lang, {
          en: 'How much in PKR would you like to send?',
          ur: 'Kitne rupay bhejne hain?',
          pa: 'ਕਿੰਨੇ ਰੁਪਏ ਭੇਜਣੇ ਹਨ?',
          hi: 'कितने रुपये भेजने हैं?',
          ar: 'كم المبلغ بالروبية؟',
          fr: 'Combien en PKR souhaitez-vous envoyer ?',
          es: '¿Cuánto en PKR deseas enviar?',
        });
      } else {
        followUp = pickReply(lang, {
          en: `Which payment method would you like to use? Available now: ${enabledNames}.`,
          ur: `Kaunsa payment method use karein? Maujooda options: ${enabledNames}.`,
          pa: `ਕਿਹੜਾ ਭੁਗਤਾਨ ਤਰੀਕਾ ਵਰਤਣਾ ਹੈ? ਮੌਜੂਦਾ: ${enabledNames}।`,
          hi: `कौन-सा भुगतान तरीका उपयोग करें? उपलब्ध: ${enabledNames}।`,
          ar: `أي طريقة دفع تريد؟ المتاح: ${enabledNames}.`,
          fr: `Quelle méthode de paiement voulez-vous utiliser ? Disponible : ${enabledNames}.`,
          es: `¿Qué método de pago deseas usar? Disponible: ${enabledNames}.`,
        });
      }

      const prefix = [...ackParts, ...errorParts].join(' ');
      return {
        spoken: prefix ? `${prefix} ${followUp}` : followUp,
        done: false,
        awaitingConfirm: true,
        actionLabel:
          changedLabels.length > 0
            ? `Corrected ${changedLabels.join(', ')}`
            : 'Correction rejected',
        intent,
        memory: getMemory(),
      };
    }

    if (pendingAction) {
      if (fixedContactName) {
        pendingAction.intent.slots.contact = fixedContactName;
      }
      if (validWalletName) {
        pendingAction.intent.slots.method = validWalletName;
      }
      if (validAmount !== undefined) {
        pendingAction.intent.slots.amount = validAmount;
      }
      const readback = buildSecurityReadback(pendingAction.intent, lang);
      pendingAction.confirmQuestion = readback;
      const prefix = [...ackParts, ...errorParts].join(' ');
      return {
        spoken: prefix ? `${prefix} ${readback}` : readback,
        done: false,
        awaitingConfirm: true,
        actionLabel:
          changedLabels.length > 0
            ? `Corrected ${changedLabels.join(', ')}`
            : 'Correction rejected',
        intent,
        memory: getMemory(),
      };
    }

    if (memory.lastIntent && memory.lastIntent.kind !== 'correction') {
      const updatedSlots: Record<string, SlotValue> = {
        ...memory.lastIntent.slots,
      };
      if (fixedContactName) updatedSlots.contact = fixedContactName;
      if (validWalletName) updatedSlots.method = validWalletName;
      if (validAmount !== undefined) updatedSlots.amount = validAmount;

      if (changedLabels.length === 0 && errorParts.length > 0) {
        return {
          spoken: errorParts.join(' '),
          done: true,
          awaitingConfirm: false,
          actionLabel: 'Correction rejected',
          intent,
          memory: getMemory(),
        };
      }

      const updatedIntent: Intent = {
        ...memory.lastIntent,
        slots: updatedSlots,
      };
      if (online === false && !isIntentAvailableOffline(updatedIntent.kind)) {
        return {
          spoken: getOfflineNotice(settings.language),
          done: false,
          awaitingConfirm: false,
          actionLabel: 'Offline — internet required',
          intent: updatedIntent,
          memory: getMemory(),
        };
      }
      const prefix = [...ackParts, ...errorParts].join(' ');
      if (isSecurityAction(updatedIntent.kind)) {
        const confirmQuestion = buildSecurityReadback(updatedIntent, lang);
        pendingAction = { intent: updatedIntent, confirmQuestion };
        return {
          spoken: prefix ? `${prefix} ${confirmQuestion}` : confirmQuestion,
          done: false,
          awaitingConfirm: true,
          actionLabel: `Corrected & confirming ${updatedIntent.kind}`,
          intent: updatedIntent,
          memory: getMemory(),
        };
      }
      const rerun = executeRoutineOrLocalIntent(updatedIntent, settings);
      return {
        spoken: prefix ? `${prefix} ${rerun.spoken}` : rerun.spoken,
        done: true,
        awaitingConfirm: false,
        actionLabel: `Corrected: ${rerun.actionLabel}`,
        intent: updatedIntent,
        memory: getMemory(),
      };
    }

    const summary = [...ackParts, ...errorParts].join(' ');
    return {
      spoken: summary,
      done: true,
      awaitingConfirm: false,
      actionLabel:
        changedLabels.length > 0
          ? `Corrected ${changedLabels.join(', ')}`
          : 'Correction rejected',
      intent,
      memory: getMemory(),
    };
  }

  return {
    spoken: pickReply(lang, {
      en: 'Got it — please tell me which one you meant.',
      ur: 'Theek hai, dobara sahi naam ya detail batayein.',
      pa: 'ਠੀਕ ਹੈ, ਕਿਰਪਾ ਕਰਕੇ ਸਹੀ ਨਾਮ ਜਾਂ ਵੇਰਵਾ ਦੱਸੋ।',
      hi: 'ठीक है, कृपया सही नाम या विवरण बताएं।',
      ar: 'فهمت — أخبرني أي واحد تقصد.',
      fr: 'Compris — dites-moi lequel vous vouliez.',
      es: 'Entendido — dime cuál querías decir.',
    }),
    done: true,
    awaitingConfirm: false,
    actionLabel: 'Correction requested',
    intent,
    memory: getMemory(),
  };
}

async function queryGeminiIfConfigured(
  userText: string,
  settings: AppSettings
): Promise<string | null> {
  const apiKey = settings.geminiApiKey.trim();
  if (!apiKey) return null;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: `You are Hello Shan, a helpful voice agent. Answer briefly in the user's language (configured language: ${settings.language || 'ur-PK'}).`,
            },
          ],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userText }],
          },
        ],
      }),
    });

    if (!response.ok) return null;
    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return reply || null;
  } catch {
    return null;
  }
}

async function executeRoutineAsync(
  intent: Intent,
  settings: AppSettings,
  online?: boolean
): Promise<{ spoken: string; actionLabel: string }> {
  const lang = resolveReplyLang(settings);

  if (intent.kind === 'daily_brief') {
    const brief = await buildDailyBrief({ settings, online });
    addActivity('Played spoken daily brief', 'mic');
    return {
      spoken: applyModeTone(brief.spoken, settings.mode, settings.language),
      actionLabel: brief.isWeatherCached
        ? 'Daily brief (cached weather)'
        : 'Daily brief (live weather)',
    };
  }

  if (
    intent.kind === 'weather' &&
    String(intent.slots.mode || 'weather') !== 'search'
  ) {
    const memoryCard = getMemoryCard();
    const { weather, isCached } = await fetchWeatherWithCache(
      memoryCard.city || 'Lahore',
      online
    );
    if (weather) {
      const spokenWeather = isCached
        ? pickReply(lang, {
            en: `Cached weather for ${weather.city}: ${weather.temperatureC}°C, ${weather.description} (saved earlier, not live).`,
            ur: `${weather.city} ka mausam ${weather.temperatureC}°C (${weather.description}) hai — yeh kal ki forecast hai (cached, live nahi).`,
          })
        : pickReply(lang, {
            en: `Live weather in ${weather.city}: ${weather.temperatureC}°C and ${weather.description}.`,
            ur: `${weather.city} ka live mausam ${weather.temperatureC}°C aur ${weather.description} hai.`,
          });
      return {
        spoken: applyModeTone(spokenWeather, settings.mode, settings.language),
        actionLabel: isCached ? 'Checked weather (cached)' : 'Checked live weather',
      };
    }
  }

  const local = executeRoutineOrLocalIntent(intent, settings);
  return {
    spoken: applyModeTone(local.spoken, settings.mode, settings.language),
    actionLabel: local.actionLabel,
  };
}

function describeCompoundStep(intent: Intent, rawText: string, lang: ReplyLang): string {
  const isEn = lang === 'en';
  switch (intent.kind) {
    case 'alarm': {
      const time = String(intent.slots.time || '7:00 AM');
      const mode = String(intent.slots.mode || 'alarm');
      return isEn ? `set ${mode} for ${time}` : `${time} ka ${mode}`;
    }
    case 'reminder': {
      const text = String(intent.slots.text || 'reminder');
      return isEn ? `save reminder "${text}"` : `"${text}" yaad-dihani`;
    }
    case 'call': {
      const contact = String(intent.slots.contact || 'contact');
      return isEn ? `call ${contact}` : `${contact} ko call`;
    }
    case 'send_message': {
      const contact = String(intent.slots.contact || 'Ammi');
      return isEn ? `message ${contact}` : `${contact} ko message`;
    }
    case 'pay':
      return isEn ? 'start payment check' : 'payment check';
    case 'delete': {
      const target = String(intent.slots.target || 'item');
      return isEn ? `cancel ${target}` : `${target} delete`;
    }
    case 'open_app': {
      const app = String(intent.slots.app || 'app');
      return isEn ? `open ${app}` : `${app} kholna`;
    }
    case 'settings_toggle': {
      const setting = String(intent.slots.setting || 'setting');
      const state = String(intent.slots.state || 'on');
      return isEn ? `turn ${setting} ${state}` : `${setting} ${state}`;
    }
    case 'calendar_read':
      return isEn ? 'read schedule' : 'schedule sunana';
    case 'read_notifications':
      return isEn ? 'read notifications' : 'notifications sunana';
    case 'daily_brief':
      return isEn ? 'play daily brief' : 'daily briefing';
    case 'weather':
      return isEn ? 'check weather' : 'mausam check';
    default:
      return `"${rawText}"`;
  }
}

function buildDictationSummary(
  state: DictationDraftState,
  lang: ReplyLang
): string {
  const isEn = lang === 'en';
  if (isEn) {
    return `Cleaned message: "${state.cleanedText}". Draft replies — Polite: "${state.politeReply}" | Short: "${state.shortReply}". Nothing sent yet. Say "send it" to send, "polite" or "short" to pick a draft, or "cancel".`;
  }
  return `Saaf message: "${state.cleanedText}". Reply options — Polite: "${state.politeReply}" | Short: "${state.shortReply}". Abhi kuch nahi bheja gaya. Bhejne ke liye "bhej do" bolein, ya "polite" / "short" / "cancel" kahein.`;
}

function startDictationDraft(
  rawDraft: string,
  settings: AppSettings,
  lang: ReplyLang
): { spoken: string; actionLabel: string } {
  const cleaned = cleanDictatedText(rawDraft);
  if (!cleaned) {
    dictationState = { active: true, stage: 'awaiting_dictation' };
    return {
      spoken: pickReply(lang, {
        en: 'Go ahead and dictate your message. I will clean up your words and show reply drafts — nothing is sent until you say "send it".',
        ur: 'Bolna shuru karein — jo message likhna hai bolein. Main aap ke words saaf kar ke dikhaunga, aur "bhej do" bolne tak kuch nahi bheja jayega.',
      }),
      actionLabel: 'Dictation started',
    };
  }
  const drafts = buildSmartReplyDrafts(cleaned, settings.language);
  dictationState = {
    active: true,
    stage: 'awaiting_send_confirm',
    rawText: rawDraft,
    cleanedText: cleaned,
    politeReply: drafts.polite,
    shortReply: drafts.short,
    selectedDraft: cleaned,
  };
  return {
    spoken: buildDictationSummary(dictationState, lang),
    actionLabel: 'Cleaned dictation & drafted replies',
  };
}

function isSimpleConfirmTarget(kind: Intent['kind']): boolean {
  return (
    kind === 'reminder' ||
    kind === 'alarm' ||
    kind === 'settings_toggle' ||
    kind === 'call' ||
    kind === 'open_app'
  );
}

function buildSimpleRoutineReadback(intent: Intent, lang: ReplyLang): string {
  const stepDesc = describeCompoundStep(intent, '', lang);
  return pickReply(lang, {
    en: `Simple mode: do you want me to ${stepDesc} — confirm?`,
    ur: `Asaan mode: kya main ${stepDesc} kar doon — confirm karein?`,
  });
}

const COMPOUND_SPLIT_RE = /(?:\s+and\s+|\s+aur\s+|\s+اور\s+)/i;

function splitCompoundSegments(
  cleanedText: string,
  settings: AppSettings
): Array<{ text: string; intent: Intent }> | null {
  if (!COMPOUND_SPLIT_RE.test(cleanedText)) return null;
  const parts = cleanedText
    .split(COMPOUND_SPLIT_RE)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;

  const parsed = parts.map((part) => ({
    text: part,
    intent: matchIntent(part, settings, {
      shortTerm: memory.shortTerm,
      lastAgentReply: memory.turns[memory.turns.length - 1]?.agentReply,
    }),
  }));

  const hasKnownIntent = parsed.some(
    (item) => item.intent.kind !== 'unknown'
  );
  if (!hasKnownIntent) return null;

  return parsed;
}

export async function handleTurn(
  text: string,
  settings: AppSettings = getSettings(),
  options?: HandleTurnOptions
): Promise<TurnResult> {
  const trimmed = text.trim();
  const lang = resolveReplyLang(settings);
  const { cleaned: wakeCleaned } = stripWakePrefix(trimmed, settings.wakeName);
  const intent = matchIntent(trimmed, settings, {
    shortTerm: memory.shortTerm,
    lastAgentReply: memory.turns[memory.turns.length - 1]?.agentReply,
  });

  const trialStatus = getTrialStatus();
  const consumeGuestTryIfNeeded = () => {
    if (trialStatus.state === 'guest' && trimmed.length > 0) {
      recordFreeCommand();
    }
  };

  // 1. Handle corrections first regardless of flow
  if (intent.kind === 'correction') {
    const result = await handleCorrection(intent, settings, options?.online);
    recordTurn(trimmed, result.spoken, intent, result.actionLabel);
    result.memory = getMemory();
    return result;
  }

  // 2. If a payment flow is already active, route to runPaymentFlow
  if (paymentState.active) {
    const flowRes = runPaymentFlow(paymentState, trimmed, settings);
    paymentState = flowRes.state;
    if (flowRes.done === true) {
      consumeGuestTryIfNeeded();
    }
    recordTurn(trimmed, flowRes.spoken, intent, flowRes.actionLabel);
    return {
      spoken: flowRes.spoken,
      done: flowRes.done,
      awaitingConfirm: flowRes.awaitingConfirm,
      actionLabel: flowRes.actionLabel,
      intent,
      memory: getMemory(),
    };
  }

  // 2b. If a "clean up my words" dictation flow is active (never auto-sends)
  if (dictationState.active) {
    if (isNo(trimmed) || intent.kind === 'stop') {
      dictationState = { active: false, stage: 'awaiting_dictation' };
      const cancelled = pickReply(lang, {
        en: 'Dictation cancelled. Nothing was sent.',
        ur: 'Dictation cancel kar di gayi. Kuch nahi bheja gaya.',
      });
      recordTurn(trimmed, cancelled, intent, 'Dictation cancelled');
      return {
        spoken: cancelled,
        done: true,
        awaitingConfirm: false,
        actionLabel: 'Dictation cancelled',
        intent,
        memory: getMemory(),
      };
    }

    if (dictationState.stage === 'awaiting_dictation') {
      const started = startDictationDraft(trimmed, settings, lang);
      recordTurn(trimmed, started.spoken, intent, started.actionLabel);
      return {
        spoken: started.spoken,
        done: false,
        awaitingConfirm: true,
        actionLabel: started.actionLabel,
        intent,
        memory: getMemory(),
      };
    }

    // stage === 'awaiting_send_confirm'
    if (/\b(?:polite|option\s*1|pehla)\b/i.test(trimmed) && dictationState.politeReply) {
      dictationState = {
        ...dictationState,
        selectedDraft: dictationState.politeReply,
      };
      const reply = pickReply(lang, {
        en: `Selected polite draft: "${dictationState.selectedDraft}". Say "send it" to send, or "cancel". Nothing has been sent.`,
        ur: `Polite draft select ho gaya: "${dictationState.selectedDraft}". Bhejne ke liye "bhej do" bolein ya "cancel" kahein.`,
      });
      recordTurn(trimmed, reply, intent, 'Selected polite draft');
      return {
        spoken: reply,
        done: false,
        awaitingConfirm: true,
        actionLabel: 'Selected polite draft',
        intent,
        memory: getMemory(),
      };
    }

    if (/\b(?:short|option\s*2|doosra|dusra)\b/i.test(trimmed) && dictationState.shortReply) {
      dictationState = {
        ...dictationState,
        selectedDraft: dictationState.shortReply,
      };
      const reply = pickReply(lang, {
        en: `Selected short draft: "${dictationState.selectedDraft}". Say "send it" to send, or "cancel". Nothing has been sent.`,
        ur: `Short draft select ho gaya: "${dictationState.selectedDraft}". Bhejne ke liye "bhej do" bolein ya "cancel" kahein.`,
      });
      recordTurn(trimmed, reply, intent, 'Selected short draft');
      return {
        spoken: reply,
        done: false,
        awaitingConfirm: true,
        actionLabel: 'Selected short draft',
        intent,
        memory: getMemory(),
      };
    }

    if (/\b(?:bhej\s*do|bhej\s*dein|send\s*it|send\s*this)\b|بھیج دو/i.test(trimmed)) {
      if (options?.online === false) {
        const offlineNotice = getOfflineNotice(settings.language);
        recordTurn(trimmed, offlineNotice, intent, 'Offline — internet required', false);
        return {
          spoken: offlineNotice,
          done: false,
          awaitingConfirm: true,
          actionLabel: 'Offline — internet required',
          intent,
          memory: getMemory(),
        };
      }
      const finalText =
        dictationState.selectedDraft || dictationState.cleanedText || '';
      dictationState = { active: false, stage: 'awaiting_dictation' };
      addActivity(`Sent cleaned message: "${finalText}"`, 'check');
      recordCompletedVoiceTask();
      consumeGuestTryIfNeeded();
      const sentReply = pickReply(lang, {
        en: `Message sent: "${finalText}".`,
        ur: `Message bhej diya gaya: "${finalText}".`,
      });
      recordTurn(trimmed, sentReply, intent, 'Sent cleaned message');
      return {
        spoken: sentReply,
        done: true,
        awaitingConfirm: false,
        actionLabel: 'Sent cleaned message',
        intent,
        memory: getMemory(),
      };
    }

    const promptAgain = pickReply(lang, {
      en: `Nothing has been sent yet. Draft: "${dictationState.selectedDraft || dictationState.cleanedText}". Say "send it" to send, "polite" or "short", or "cancel".`,
      ur: `Abhi kuch nahi bheja gaya. Draft: "${dictationState.selectedDraft || dictationState.cleanedText}". Bhejne ke liye "bhej do" bolein, ya "polite", "short", ya "cancel" kahein.`,
    });
    recordTurn(trimmed, promptAgain, intent, 'Awaiting send confirmation');
    return {
      spoken: promptAgain,
      done: false,
      awaitingConfirm: true,
      actionLabel: 'Awaiting send confirmation',
      intent,
      memory: getMemory(),
    };
  }

  // 3. If a non-payment security (or simple-mode) confirmation is pending
  if (pendingAction) {
    const pending = pendingAction;
    if (isYes(trimmed)) {
      const remaining = (pending.confirmationsLeft ?? 1) - 1;
      if (remaining > 0) {
        pendingAction = {
          ...pending,
          confirmationsLeft: remaining,
        };
        const secondAsk = pickReply(lang, {
          en: `Simple mode second check — confirm one more time: ${pending.confirmQuestion}`,
          ur: `Asaan mode doosri tasdeeq — ek baar phir confirm karein: ${pending.confirmQuestion}`,
        });
        recordTurn(trimmed, secondAsk, pending.intent, 'Second confirmation (Simple mode)');
        return {
          spoken: secondAsk,
          done: false,
          awaitingConfirm: true,
          actionLabel: 'Second confirmation (Simple mode)',
          intent: pending.intent,
          memory: getMemory(),
        };
      }

      pendingAction = null;
      const executed = isSecurityAction(pending.intent.kind)
        ? executeConfirmedSecurityAction(pending.intent, lang)
        : await executeRoutineAsync(pending.intent, settings, options?.online);
      recordCompletedVoiceTask();
      consumeGuestTryIfNeeded();
      recordTurn(trimmed, executed.spoken, pending.intent, executed.actionLabel);
      return {
        spoken: executed.spoken,
        done: true,
        awaitingConfirm: false,
        actionLabel: executed.actionLabel,
        intent: pending.intent,
        memory: getMemory(),
      };
    }

    if (isNo(trimmed)) {
      pendingAction = null;
      const cancelled = pickReply(lang, {
        en: 'Cancelled. Nothing was changed.',
        ur: 'Action cancel kar diya gaya.',
        pa: 'ਕਾਰਵਾਈ ਰੱਦ ਕਰ ਦਿੱਤੀ ਗਈ ਹੈ।',
        hi: 'कार्रवाई रद्द कर दी गई है।',
        ar: 'تم الإلغاء. لم يتغير شيء.',
        fr: 'Annulé. Rien n’a été modifié.',
        es: 'Cancelado. No se cambió nada.',
      });
      recordTurn(trimmed, cancelled, pending.intent, 'Cancelled security action');
      return {
        spoken: cancelled,
        done: true,
        awaitingConfirm: false,
        actionLabel: 'Cancelled security action',
        intent: pending.intent,
        memory: getMemory(),
      };
    }

    // Still waiting for yes/no — re-read back
    recordTurn(trimmed, pending.confirmQuestion, pending.intent, 'Awaiting confirmation');
    return {
      spoken: pending.confirmQuestion,
      done: false,
      awaitingConfirm: true,
      actionLabel: 'Awaiting confirmation',
      intent: pending.intent,
      memory: getMemory(),
    };
  }

  // 3a. One-shot compound tasks with spoken plan + checkpoint (max 3 steps in v1)
  if (
    intent.kind !== 'clean_words' &&
    intent.kind !== 'memory_save'
  ) {
    const compoundSegments = splitCompoundSegments(wakeCleaned, settings);
    if (compoundSegments) {
      const steps = compoundSegments.slice(0, MAX_COMPOUND_STEPS);
      const overflowCount = compoundSegments.length - steps.length;
      const planItems = steps.map((s, idx) =>
        `${idx + 1}) ${describeCompoundStep(s.intent, s.text, lang)}`
      );
      const planLine = pickReply(lang, {
        en: `Plan: ${planItems.join(', ')}.`,
        ur: `Plan: ${planItems.join(', ')}.`,
      });

      const securityStep = steps.find((s) => isSecurityAction(s.intent.kind));
      if (securityStep) {
        if (
          options?.online === false &&
          !isIntentAvailableOffline(securityStep.intent.kind)
        ) {
          const offlineNotice = getOfflineNotice(settings.language);
          recordTurn(
            trimmed,
            offlineNotice,
            securityStep.intent,
            'Offline — internet required',
            false
          );
          return {
            spoken: offlineNotice,
            done: false,
            awaitingConfirm: false,
            actionLabel: 'Offline — internet required',
            intent: securityStep.intent,
            memory: getMemory(),
          };
        }

        if (trialStatus.state === 'guest' && trialStatus.freeCommandsLeft <= 0) {
          const gatedReply = pickReply(lang, {
            en: 'Your 5 free tries are finished. Please log in to continue — you get 14 days free.',
            ur: 'Aap ki 5 free tries khatam ho gayi hain. Aage badhne ke liye log in karein — aap ko 14 din free milenge.',
          });
          recordTurn(trimmed, gatedReply, securityStep.intent, 'Login required', false);
          return {
            spoken: gatedReply,
            done: false,
            awaitingConfirm: false,
            actionLabel: 'Login required',
            intent: securityStep.intent,
            memory: getMemory(),
          };
        }
        if (trialStatus.state === 'expired') {
          const expiredReply = pickReply(lang, {
            en: 'Your 14-day free trial has ended. Please buy a plan or share the APK to get 2 extra days.',
            ur: 'Aap ka 14 din ka free trial khatam ho gaya hai. Plan kharidein ya APK share kar ke 2 extra din hasil karein.',
          });
          recordTurn(trimmed, expiredReply, securityStep.intent, 'Trial expired', false);
          return {
            spoken: expiredReply,
            done: false,
            awaitingConfirm: false,
            actionLabel: 'Trial expired',
            intent: securityStep.intent,
            memory: getMemory(),
          };
        }

        if (securityStep.intent.kind === 'pay') {
          const initialState: PaymentFlowState = { active: true, step: 1 };
          const flowRes = runPaymentFlow(initialState, securityStep.text, settings);
          paymentState = flowRes.state;
          const combinedAsk = `${planLine} ${flowRes.spoken}`;
          recordTurn(trimmed, combinedAsk, securityStep.intent, 'Compound plan • payment ask-first');
          return {
            spoken: combinedAsk,
            done: flowRes.done,
            awaitingConfirm: flowRes.awaitingConfirm,
            actionLabel: 'Compound plan • payment ask-first',
            intent: securityStep.intent,
            memory: getMemory(),
          };
        }

        if (securityStep.intent.slots.contact) {
          memory.shortTerm.lastContact = String(securityStep.intent.slots.contact);
        }
        const confirmQuestion = buildSecurityReadback(securityStep.intent, lang);
        pendingAction = {
          intent: securityStep.intent,
          confirmQuestion,
          confirmationsLeft: settings.mode === 'simple' ? 2 : 1,
        };
        const checkpointPrompt = `${planLine} ${confirmQuestion}`;
        recordTurn(
          trimmed,
          checkpointPrompt,
          securityStep.intent,
          `Confirm ${securityStep.intent.kind}`
        );
        return {
          spoken: checkpointPrompt,
          done: false,
          awaitingConfirm: true,
          actionLabel: `Confirm ${securityStep.intent.kind}`,
          intent: securityStep.intent,
          memory: getMemory(),
        };
      }

      // All matched parts are routine chores
      if (trialStatus.state === 'guest' && trialStatus.freeCommandsLeft <= 0) {
        const gatedReply = pickReply(lang, {
          en: 'Your 5 free tries are finished. Please log in to continue — you get 14 days free.',
          ur: 'Aap ki 5 free tries khatam ho gayi hain. Aage badhne ke liye log in karein — aap ko 14 din free milenge.',
        });
        recordTurn(trimmed, gatedReply, steps[0].intent, 'Login required', false);
        return {
          spoken: gatedReply,
          done: false,
          awaitingConfirm: false,
          actionLabel: 'Login required',
          intent: steps[0].intent,
          memory: getMemory(),
        };
      }
      if (trialStatus.state === 'expired') {
        const expiredReply = pickReply(lang, {
          en: 'Your 14-day free trial has ended. Please buy a plan or share the APK to get 2 extra days.',
          ur: 'Aap ka 14 din ka free trial khatam ho gaya hai. Plan kharidein ya APK share kar ke 2 extra din hasil karein.',
        });
        recordTurn(trimmed, expiredReply, steps[0].intent, 'Trial expired', false);
        return {
          spoken: expiredReply,
          done: false,
          awaitingConfirm: false,
          actionLabel: 'Trial expired',
          intent: steps[0].intent,
          memory: getMemory(),
        };
      }

      const stepOutputs: string[] = [];
      let executedCount = 0;
      let primaryIntent = steps[0].intent;

      for (let idx = 0; idx < steps.length; idx += 1) {
        const step = steps[idx];
        if (step.intent.kind === 'unknown') {
          stepOutputs.push(
            pickReply(lang, {
              en: `Step ${idx + 1} not understood: "${step.text}".`,
              ur: `Step ${idx + 1} samajh nahi aaya: "${step.text}".`,
            })
          );
          continue;
        }
        if (
          options?.online === false &&
          !isIntentAvailableOffline(step.intent.kind)
        ) {
          stepOutputs.push(
            `Step ${idx + 1}: ${getOfflineNotice(settings.language)}`
          );
          continue;
        }
        if (primaryIntent.kind === 'unknown') {
          primaryIntent = step.intent;
        }
        const res = await executeRoutineAsync(step.intent, settings, options?.online);
        executedCount += 1;
        stepOutputs.push(
          pickReply(lang, {
            en: `Step ${idx + 1} done: ${res.spoken}`,
            ur: `Step ${idx + 1} mukammal: ${res.spoken}`,
          })
        );
      }

      if (executedCount > 0) {
        consumeGuestTryIfNeeded();
        recordCompletedVoiceTask();
      }
      const overflowNote =
        overflowCount > 0
          ? pickReply(lang, {
              en: ` (Ran first ${MAX_COMPOUND_STEPS} steps — max ${MAX_COMPOUND_STEPS} at a time in v1.)`,
              ur: ` (Pehle ${MAX_COMPOUND_STEPS} steps chalaye — v1 mein ek baar mein max ${MAX_COMPOUND_STEPS} steps.)`,
            })
          : '';
      const combinedSpoken = `${planLine} ${stepOutputs.join(' ')}${overflowNote}`;
      const label = `Completed ${executedCount} routine step${executedCount === 1 ? '' : 's'}`;
      recordTurn(trimmed, combinedSpoken, primaryIntent, label);
      return {
        spoken: combinedSpoken,
        done: true,
        awaitingConfirm: false,
        actionLabel: label,
        intent: primaryIntent,
        memory: getMemory(),
      };
    }
  }

  // 3b. Offline guard: internet-required intents do not execute, queue payments, or record tasks
  if (options?.online === false && !isIntentAvailableOffline(intent.kind)) {
    const offlineNotice = getOfflineNotice(settings.language);
    recordTurn(
      trimmed,
      offlineNotice,
      intent,
      'Offline — internet required',
      false
    );
    return {
      spoken: offlineNotice,
      done: false,
      awaitingConfirm: false,
      actionLabel: 'Offline — internet required',
      intent,
      memory: getMemory(),
    };
  }

  // 3c. Trial & guest command gating (enforced for new tasks, after corrections/in-progress flows/confirmations/offline guard)
  if (trialStatus.state === 'guest' && trialStatus.freeCommandsLeft <= 0) {
    const gatedReply = pickReply(lang, {
      en: 'Your 5 free tries are finished. Please log in to continue — you get 14 days free.',
      ur: 'Aap ki 5 free tries khatam ho gayi hain. Aage badhne ke liye log in karein — aap ko 14 din free milenge.',
      pa: 'ਤੁਹਾਡੀਆਂ 5 ਮੁਫ਼ਤ ਕੋਸ਼ਿਸ਼ਾਂ ਪੂਰੀਆਂ ਹੋ ਗਈਆਂ ਹਨ। ਜਾਰੀ ਰੱਖਣ ਲਈ ਲੌਗ ਇਨ ਕਰੋ — ਤੁਹਾਨੂੰ 14 ਦਿਨ ਮੁਫ਼ਤ ਮਿਲਣਗੇ।',
      hi: 'आपकी 5 मुफ़्त कोशिशें पूरी हो गई हैं। जारी रखने के लिए लॉग इन करें — आपको 14 दिन मुफ़्त मिलेंगे।',
      ar: 'انتهت محاولاتك الـ 5 المجانية. يرجى تسجيل الدخول للمتابعة — ستحصل على 14 يوماً مجاناً.',
      fr: 'Vos 5 essais gratuits sont terminés. Connectez-vous pour continuer — vous aurez 14 jours gratuits.',
      es: 'Tus 5 intentos gratuitos terminaron. Inicia sesión para continuar — tendrás 14 días gratis.',
    });
    recordTurn(trimmed, gatedReply, intent, 'Login required', false);
    return {
      spoken: gatedReply,
      done: false,
      awaitingConfirm: false,
      actionLabel: 'Login required',
      intent,
      memory: getMemory(),
    };
  }

  if (trialStatus.state === 'expired') {
    const expiredReply = pickReply(lang, {
      en: 'Your 14-day free trial has ended. Please buy a plan or share the APK to get 2 extra days.',
      ur: 'Aap ka 14 din ka free trial khatam ho gaya hai. Plan kharidein ya APK share kar ke 2 extra din hasil karein.',
      pa: 'ਤੁਹਾਡਾ 14 ਦਿਨਾਂ ਦਾ ਮੁਫ਼ਤ ਟ੍ਰਾਇਲ ਖਤਮ ਹੋ ਗਿਆ ਹੈ। ਪਲਾਨ ਖਰੀਦੋ ਜਾਂ 2 ਵਾਧੂ ਦਿਨਾਂ ਲਈ APK ਸਾਂਝਾ ਕਰੋ।',
      hi: 'आपका 14 दिन का मुफ़्त ट्रायल समाप्त हो गया है। प्लान खरीदें या 2 अतिरिक्त दिन पाने के लिए APK शेयर करें।',
      ar: 'انتهت فترتك التجريبية المجانية لمدة 14 يوماً. يرجى شراء خطة أو مشاركة التطبيق للحصول على يومين إضافيين.',
      fr: 'Votre essai gratuit de 14 jours est terminé. Achetez un forfait ou partagez l’APK pour obtenir 2 jours supplémentaires.',
      es: 'Tu prueba gratuita de 14 días ha terminado. Compra un plan o comparte el APK para obtener 2 días extra.',
    });
    recordTurn(trimmed, expiredReply, intent, 'Trial expired', false);
    return {
      spoken: expiredReply,
      done: false,
      awaitingConfirm: false,
      actionLabel: 'Trial expired',
      intent,
      memory: getMemory(),
    };
  }

  // 4. Start payment flow (never pays on first turn without 4-step verification)
  if (intent.kind === 'pay') {
    const initialState: PaymentFlowState = { active: true, step: 1 };
    const flowRes = runPaymentFlow(initialState, trimmed, settings);
    paymentState = flowRes.state;
    recordTurn(trimmed, flowRes.spoken, intent, flowRes.actionLabel);
    return {
      spoken: flowRes.spoken,
      done: flowRes.done,
      awaitingConfirm: flowRes.awaitingConfirm,
      actionLabel: flowRes.actionLabel,
      intent,
      memory: getMemory(),
    };
  }

  // 4b. "Clean up my words" dictation flow (never auto-sends)
  if (intent.kind === 'clean_words') {
    const draftRes = startDictationDraft(
      String(intent.slots.draft || ''),
      settings,
      lang
    );
    recordTurn(trimmed, draftRes.spoken, intent, draftRes.actionLabel);
    return {
      spoken: draftRes.spoken,
      done: false,
      awaitingConfirm: true,
      actionLabel: draftRes.actionLabel,
      intent,
      memory: getMemory(),
    };
  }

  // 5. Two-tier rule: Security actions ALWAYS require ask + verify
  // (In Simple mode, all actions confirm twice)
  if (
    intent.requiresConfirm ||
    isSecurityAction(intent.kind) ||
    (settings.mode === 'simple' && isSimpleConfirmTarget(intent.kind))
  ) {
    if (intent.slots.contact) {
      memory.shortTerm.lastContact = String(intent.slots.contact);
    }
    const confirmQuestion = isSecurityAction(intent.kind)
      ? buildSecurityReadback(intent, lang)
      : buildSimpleRoutineReadback(intent, lang);
    pendingAction = {
      intent,
      confirmQuestion,
      confirmationsLeft: settings.mode === 'simple' ? 2 : 1,
    };
    recordTurn(trimmed, confirmQuestion, intent, `Confirm ${intent.kind}`);
    return {
      spoken: confirmQuestion,
      done: false,
      awaitingConfirm: true,
      actionLabel: `Confirm ${intent.kind}`,
      intent,
      memory: getMemory(),
    };
  }

  // 6. Open-ended chat via optional Gemini (when no local intent matched)
  if (
    intent.kind === 'unknown' &&
    settings.geminiApiKey.trim() &&
    options?.online !== false
  ) {
    options?.onHolding?.(
      pickReply(lang, {
        en: 'One moment, thinking...',
        ur: 'Ek second, dekh raha hoon...',
        pa: 'ਇੱਕ ਪਲ, ਸੋਚ ਰਿਹਾ ਹਾਂ...',
        hi: 'एक सेकंड, देख रहा हूँ...',
        ar: 'لحظة واحدة، أفكر...',
        fr: 'Un instant, je réfléchis...',
        es: 'Un momento, estoy pensando...',
      })
    );
    const geminiReply = await queryGeminiIfConfigured(trimmed, settings);
    if (geminiReply) {
      consumeGuestTryIfNeeded();
      recordCompletedVoiceTask();
      recordTurn(trimmed, geminiReply, intent, 'Gemini reply');
      return {
        spoken: geminiReply,
        done: true,
        awaitingConfirm: false,
        actionLabel: 'Gemini reply',
        intent,
        memory: getMemory(),
      };
    }
  }

  // 7. Routine actions & local conversation
  const local = await executeRoutineAsync(intent, settings, options?.online);
  const countsAsCompletedTask =
    intent.kind !== 'unknown' &&
    intent.kind !== 'stop' &&
    intent.kind !== 'greeting' &&
    intent.kind !== 'capabilities';
  if (countsAsCompletedTask) {
    consumeGuestTryIfNeeded();
    recordCompletedVoiceTask();
  }
  recordTurn(trimmed, local.spoken, intent, local.actionLabel);
  return {
    spoken: local.spoken,
    done: true,
    awaitingConfirm: false,
    actionLabel: local.actionLabel,
    intent,
    memory: getMemory(),
  };
}
