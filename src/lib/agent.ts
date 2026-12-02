import {
  findContact,
  getAlternateContact,
  type Contact,
} from './contacts';
import {
  isSecurityAction,
  matchIntent,
  type Intent,
  type SlotValue,
} from './intents';
import {
  addActivity,
  addPaymentVerification,
  addReminder,
  getActivities,
  getPaymentMethods,
  getReminders,
  getSettings,
  recordCompletedVoiceTask,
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
}

interface PendingSecurityAction {
  intent: Intent;
  confirmQuestion: string;
}

const MAX_TURNS = 10;

const memory: ConversationMemory = {
  turns: [],
  shortTerm: {},
};

let paymentState: PaymentFlowState = {
  active: false,
  step: 1,
};

let pendingAction: PendingSecurityAction | null = null;

function isUrduStyle(settings: AppSettings): boolean {
  return settings.language.startsWith('ur');
}

function isYes(text: string): boolean {
  return /\b(?:yes|yeah|yep|yup|ok|okay|sure|confirm|correct|right|haan|han|ji|theek|bilkul|karo|kar do|bhejo)\b|ہاں|جی|ٹھیک/i.test(
    text
  );
}

function isNo(text: string): boolean {
  return /\b(?:no|nope|nah|cancel|stop|wrong|dont|don't|nahi|na|mat|galat|band)\b|نہیں|منسوخ/i.test(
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

function recordTurn(
  userText: string,
  agentReply: string,
  intent: Intent,
  actionLabel: string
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
  if (intent.kind !== 'correction') {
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

export function resetAgentState(): void {
  memory.turns = [];
  memory.shortTerm = {};
  memory.lastIntent = undefined;
  paymentState = { active: false, step: 1 };
  pendingAction = null;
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

function buildPaymentReadback(state: PaymentFlowState, urdu: boolean): string {
  const amount = state.amount ?? 0;
  const contactName = state.contact?.name ?? 'recipient';
  const contactPhone = state.contact?.phone ?? '';
  const methodName = state.method?.name ?? 'wallet';

  const negation = state.negatedContact
    ? urdu
      ? `${state.negatedContact} nahi — `
      : `Not ${state.negatedContact} — `
    : '';

  if (urdu) {
    return `${negation}${methodName} se ${contactName} (${contactPhone}) ko Rs ${amount} bhejne hain — theek hai?`;
  }
  return `${negation}Send Rs ${amount} to ${contactName} (${contactPhone}) on ${methodName} — correct?`;
}

export function runPaymentFlow(
  state: PaymentFlowState,
  userText: string,
  settings: AppSettings = getSettings()
): PaymentFlowResult {
  const urdu = isUrduStyle(settings);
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
      spoken: urdu
        ? 'Payment cancel kar di gayi hai. Koi paise nahi bheje gaye.'
        : 'Payment cancelled. Nothing was sent.',
      done: true,
      awaitingConfirm: false,
      actionLabel: 'Payment cancelled',
    };
  }

  // Handle "go back" inside payment flow
  if (/\b(?:go back|wapas|undo)\b|واپس/i.test(userText)) {
    if (next.step > 1) {
      const prevStep = (next.step - 1) as 1 | 2 | 3;
      next.step = prevStep;
      if (prevStep === 2) next.contactVerified = false;
      return {
        state: next,
        spoken:
          prevStep === 1
            ? `Going back. Which payment method? (${enabledNames})`
            : prevStep === 2
              ? 'Going back. Who should receive the payment?'
              : 'Going back. How much in PKR would you like to send?',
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
        spoken: urdu
          ? `${mentioned.name} abhi connected nahi hai. Sirf ${enabledNames} chal rahe hain — in mein se kaunsa use karein?`
          : `${mentioned.name} is not connected yet. Available methods are: ${enabledNames}. Which one would you like to use?`,
        done: false,
        awaitingConfirm: true,
        actionLabel: 'Payment • choose enabled method',
      };
    }

    if (mentioned && mentioned.enabled) {
      next.method = mentioned;
      memory.shortTerm.lastMethod = mentioned.name;
      next.step = 2;
      // If user also included contact in same sentence, try resolving it
      const inlineContact = findContact(userText);
      if (inlineContact) {
        next.contact = inlineContact;
        next.contactVerified = false;
        memory.shortTerm.lastContact = inlineContact.name;
        return {
          state: next,
          spoken: urdu
            ? `${mentioned.name} select ho gaya. Kya aap ${inlineContact.name} (${inlineContact.relation}, ${inlineContact.phone}) ko bhejna chahte hain?`
            : `Using ${mentioned.name}. I found ${inlineContact.name} (${inlineContact.relation}) at ${inlineContact.phone}. Verify this recipient?`,
          done: false,
          awaitingConfirm: true,
          actionLabel: 'Payment step 2 • verify contact',
        };
      }

      return {
        state: next,
        spoken: urdu
          ? `${mentioned.name} select ho gaya. Kis ko paise bhejne hain? Naam ya number batayein.`
          : `Got it, ${mentioned.name}. Who would you like to send money to?`,
        done: false,
        awaitingConfirm: true,
        actionLabel: 'Payment step 2 • ask recipient',
      };
    }

    return {
      state: next,
      spoken: urdu
        ? `Kaunsa payment method use karein? Maujooda options: ${enabledNames}.`
        : `Which payment method would you like to use? Available now: ${enabledNames}.`,
      done: false,
      awaitingConfirm: true,
      actionLabel: 'Payment step 1 • ask method',
    };
  }

  // Step 2: WHO (lookup findContact, show name + number, require verify)
  if (next.step === 2) {
    // Handle "no, the other one" when verifying a found contact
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
        spoken: urdu
          ? `${wrongName} nahi, ${alt.name} (${alt.relation}, ${alt.phone}) — kya yeh theek hai?`
          : `Okay, switched from ${wrongName} to ${alt.name} (${alt.relation}) at ${alt.phone}. Verify this contact?`,
        done: false,
        awaitingConfirm: true,
        actionLabel: 'Payment step 2 • verify alternate',
      };
    }

    // If contact already found and awaiting verification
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
            spoken: buildPaymentReadback(next, urdu),
            done: false,
            awaitingConfirm: true,
            actionLabel: 'Payment step 4 • read-back confirm',
          };
        }
        return {
          state: next,
          spoken: urdu
            ? `${next.contact.name} verify ho gaya. Kitne rupay bhejne hain?`
            : `Verified ${next.contact.name}. How much in PKR would you like to send?`,
          done: false,
          awaitingConfirm: true,
          actionLabel: 'Payment step 3 • ask amount',
        };
      }

      if (isNo(userText)) {
        const another = findContact(
          userText.replace(/^(?:no|nahi)[,\s]*/i, '')
        );
        if (another && another.id !== next.contact.id) {
          next.negatedContact = next.contact.name;
          next.contact = another;
          memory.shortTerm.lastContact = another.name;
          return {
            state: next,
            spoken: urdu
              ? `Found ${another.name} (${another.relation}) • ${another.phone}. Kya yeh theek hai?`
              : `Found ${another.name} (${another.relation}) • ${another.phone}. Verify this recipient?`,
            done: false,
            awaitingConfirm: true,
            actionLabel: 'Payment step 2 • verify contact',
          };
        }
        next.contact = undefined;
        return {
          state: next,
          spoken: urdu
            ? 'Theek hai, dobara batayein kis ko paise bhejne hain?'
            : 'Okay, who would you like to send money to? Say a contact name or phone number.',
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
        spoken: urdu
          ? 'Yeh contact nahi mila. Ammi, Ahmad, Farhan, Bilal, Sara, Office ya phone number batayein.'
          : 'I could not find that contact. Try Ammi, Ahmad, Farhan, Bilal, Sara, Office, or a phone number.',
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
      spoken: urdu
        ? `Mil gaya: ${found.name} (${found.relation}) • ${found.phone}. Kya inhein bhejne hain? Haan ya nahi bolein.`
        : `Found ${found.name} (${found.relation}) • ${found.phone}. Is this the right recipient?`,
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
        spoken: urdu
          ? 'Meherbani karke sahi raqam batayein, jaise 500 rupay.'
          : 'Please say a positive amount in PKR, for example 500.',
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
      spoken: buildPaymentReadback(next, urdu),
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
        spoken: 'Some payment details were missing. Let us verify from step 1.',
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

    return {
      state: { active: false, step: 1 },
      spoken: urdu
        ? `Record ho gaya! ${next.method.displayName || next.method.name} ke zariye ${next.contact.name} ko Rs ${next.amount} manual verification ke liye queue mein daal diye gaye hain.`
        : `Recorded for manual verification: Rs ${next.amount} to ${next.contact.name} via ${next.method.displayName || next.method.name} (status: pending verification).`,
      done: true,
      awaitingConfirm: false,
      actionLabel: 'Payment queued for verification',
    };
  }

  if (isNo(userText)) {
    return {
      state: { active: false, step: 1 },
      spoken: urdu
        ? 'Payment cancel kar di gayi hai.'
        : 'Payment cancelled. Nothing was recorded.',
      done: true,
      awaitingConfirm: false,
      actionLabel: 'Payment cancelled',
    };
  }

  return {
    state: next,
    spoken: buildPaymentReadback(next, urdu),
    done: false,
    awaitingConfirm: true,
    actionLabel: 'Payment step 4 • awaiting yes/no',
  };
}

function buildSecurityReadback(intent: Intent, urdu: boolean): string {
  switch (intent.kind) {
    case 'delete': {
      const target = String(intent.slots.target || '7 AM alarm');
      return urdu
        ? `${target} delete kar dein — theek hai?`
        : `Cancel the ${target} — correct?`;
    }
    case 'send_message': {
      const contact = String(intent.slots.contact || 'Ammi');
      const msg = intent.slots.message
        ? `: "${String(intent.slots.message)}"`
        : '';
      return urdu
        ? `${contact} ko message bhejein${msg} — theek hai?`
        : `Send message to ${contact}${msg} — correct?`;
    }
    case 'form_fill':
      return urdu
        ? 'Saved profile details se form fill karein — theek hai?'
        : 'Fill out the form with your saved details — correct?';
    case 'class_update':
      return urdu
        ? 'Class status update submit karein — theek hai?'
        : 'Submit the class update — correct?';
    default:
      return urdu
        ? 'Kya aap is action ko confirm karte hain?'
        : 'Do you want me to proceed with this action — correct?';
  }
}

function executeConfirmedSecurityAction(
  intent: Intent,
  urdu: boolean
): { spoken: string; actionLabel: string } {
  switch (intent.kind) {
    case 'delete': {
      const target = String(intent.slots.target || '7 AM alarm');
      if (/reminder|yaad/i.test(target)) {
        const removed = removeReminderByQuery(
          target.replace(/reminder|yaad/gi, '').trim()
        );
        if (removed) {
          return {
            spoken: urdu
              ? `Reminder "${removed.text}" delete kar diya gaya.`
              : `Deleted reminder: ${removed.text}.`,
            actionLabel: 'Deleted reminder',
          };
        }
      }
      addActivity(`Cancelled ${target}`, 'check');
      return {
        spoken: urdu
          ? `${target} cancel kar diya gaya.`
          : `Done — ${target} has been cancelled.`,
        actionLabel: `Cancelled ${target}`,
      };
    }
    case 'send_message': {
      const contact = String(intent.slots.contact || 'Ammi');
      const found = findContact(contact);
      memory.shortTerm.lastContact = found?.name ?? contact;
      const msgText = String(intent.slots.message || 'Assalam o Alaikum');
      addActivity(`Message prepared for ${memory.shortTerm.lastContact}`, 'check');
      return {
        spoken: urdu
          ? `${memory.shortTerm.lastContact} ko message "${msgText}" bhej diya gaya.`
          : `Message sent to ${memory.shortTerm.lastContact}: "${msgText}".`,
        actionLabel: `Message sent to ${memory.shortTerm.lastContact}`,
      };
    }
    case 'form_fill':
      addActivity('Filled profile form', 'check');
      return {
        spoken: urdu
          ? 'Form aap ki details se bhar diya gaya.'
          : 'Form filled with your saved profile details.',
        actionLabel: 'Form filled',
      };
    case 'class_update':
      addActivity('Updated class status', 'check');
      return {
        spoken: urdu
          ? 'Class update submit ho gaya.'
          : 'Class update submitted.',
        actionLabel: 'Class updated',
      };
    default:
      return {
        spoken: urdu ? 'Action mukammal ho gaya.' : 'Action completed.',
        actionLabel: 'Action completed',
      };
  }
}

function executeRoutineOrLocalIntent(
  intent: Intent,
  settings: AppSettings
): { spoken: string; actionLabel: string } {
  const urdu = isUrduStyle(settings);

  switch (intent.kind) {
    case 'call': {
      const rawContact = String(intent.slots.contact || '');
      const contact = rawContact ? findContact(rawContact) : undefined;
      if (contact) {
        memory.shortTerm.lastContact = contact.name;
        addActivity(`Called ${contact.name} (${contact.phone})`, 'mic');
        return {
          spoken: settings.slowMode
            ? `Calling ${contact.name} at ${contact.phone}.`
            : urdu
              ? `${contact.name} (${contact.phone}) ko call mila raha hoon.`
              : `Calling ${contact.name} (${contact.phone}) now.`,
          actionLabel: `Calling ${contact.name}`,
        };
      }
      return {
        spoken: urdu
          ? 'Kis ko call karni hai? Ammi, Ahmad, Farhan, Bilal, Sara ya Office mein se batayein.'
          : 'Who should I call? Try Ammi, Ahmad, Farhan, Bilal, Sara, or Office.',
        actionLabel: 'Asked contact for call',
      };
    }

    case 'reminder': {
      const text = String(intent.slots.text || 'Follow up');
      const timeLabel = String(intent.slots.timeLabel || 'Today');
      addReminder(text, timeLabel);
      return {
        spoken: urdu
          ? `Yaad-dihani add kar di: "${text}" (${timeLabel}).`
          : `Reminder saved: "${text}" for ${timeLabel}.`,
        actionLabel: `Added reminder (${timeLabel})`,
      };
    }

    case 'alarm': {
      const mode = String(intent.slots.mode || 'alarm');
      const time = String(intent.slots.time || '7:00 AM');
      addActivity(`Set ${mode} for ${time}`, 'bell');
      return {
        spoken: urdu
          ? `${time} ka ${mode} laga diya gaya hai.`
          : `${mode === 'timer' ? 'Timer' : 'Alarm'} set for ${time}.`,
        actionLabel: `Set ${mode} (${time})`,
      };
    }

    case 'settings_toggle': {
      const setting = String(intent.slots.setting || 'Wi-Fi');
      const state = String(intent.slots.state || 'on');
      addActivity(`Turned ${setting} ${state}`, 'check');
      return {
        spoken: urdu
          ? `${setting} ${state === 'on' ? 'on' : 'band'} kar diya hai.`
          : `${setting} turned ${state}.`,
        actionLabel: `${setting} ${state}`,
      };
    }

    case 'calendar_read': {
      const reminders = getReminders().filter((r) => !r.done);
      const day = String(intent.slots.day || 'today');
      if (reminders.length === 0) {
        return {
          spoken: urdu
            ? `${day === 'tomorrow' ? 'Kal' : 'Aaj'} ke liye koi pending task nahi hai.`
            : `Your schedule for ${day} is clear.`,
          actionLabel: 'Read schedule (clear)',
        };
      }
      const list = reminders
        .slice(0, settings.slowMode ? 1 : 3)
        .map((r) => `${r.text} (${r.timeLabel})`)
        .join('; ');
      return {
        spoken: urdu
          ? `Aap ke ${reminders.length} tasks hain: ${list}.`
          : `You have ${reminders.length} pending items: ${list}.`,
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
          ? urdu
            ? `Aakhri updates: ${top}.`
            : `Latest updates: ${top}.`
          : 'No new notifications.',
        actionLabel: 'Read notifications',
      };
    }

    case 'weather': {
      const mode = String(intent.slots.mode || 'weather');
      if (mode === 'search') {
        const query = String(intent.slots.query || '');
        addActivity(`Searched: ${query}`, 'mic');
        return {
          spoken: urdu
            ? `"${query}" ke liye quick summary tayyar hai.`
            : `Ready with quick results for "${query}".`,
          actionLabel: 'Web search summary',
        };
      }
      return {
        spoken: urdu
          ? 'Aaj mausam khushgawar hai, taqreeban 24 degrees aur halki dhoop hai.'
          : 'Today is pleasant and mostly sunny around 24 degrees Celsius.',
        actionLabel: 'Checked weather',
      };
    }

    case 'open_app': {
      const app = String(intent.slots.app || 'App');
      addActivity(`Opened ${app}`, 'check');
      return {
        spoken: urdu ? `${app} khol raha hoon.` : `Opening ${app}.`,
        actionLabel: `Open ${app}`,
      };
    }

    case 'music': {
      addActivity('Started music playback', 'mic');
      return {
        spoken: urdu
          ? 'Music chalaya ja raha hai. Rokne ke liye "stop" bolein.'
          : 'Playing your music mix. Say "stop" anytime.',
        actionLabel: 'Playing music',
      };
    }

    case 'greeting': {
      const wakeOnly = Boolean(intent.slots.wakeOnly);
      if (wakeOnly) {
        return {
          spoken: urdu
            ? 'Ji, main sun raha hoon! Aap kya madad chahte hain?'
            : 'Yes, I am listening! How can I help?',
          actionLabel: 'Wake greeting',
        };
      }
      return {
        spoken: urdu
          ? 'Assalam o Alaikum! Main Hello Shan hoon. Aap call, reminder, schedule ya payment ke liye bol sakte hain.'
          : 'Hello! I am Hello Shan. Ask me to call someone, set a reminder, read your schedule, or start a payment.',
        actionLabel: 'Greeting',
      };
    }

    case 'capabilities':
      return {
        spoken: settings.slowMode
          ? 'I can make calls, save reminders, read your schedule, and safely verify payments one step at a time.'
          : urdu
            ? 'Main Urdu aur English mein call mila sakta hoon, reminders aur alarms laga sakta hoon, schedule suna sakta hoon, aur verification ke saath payments record kar sakta hoon.'
            : 'I can place calls, save reminders and alarms, toggle Wi-Fi or Do Not Disturb, read your schedule and notifications, and safely guide payments with verification.',
        actionLabel: 'Listed capabilities',
      };

    case 'stop':
      return {
        spoken: urdu
          ? 'Theek hai, Khuda Hafiz!'
          : 'Okay, stopping now. Goodbye!',
        actionLabel: 'Stopped voice loop',
      };

    default:
      return {
        spoken: urdu
          ? 'Main samajh nahi paaya. Aap "Ammi ko call karo", "yaad dilao", ya "paise bhejo" try kar sakte hain.'
          : 'I did not catch that command. Try saying "Call Ammi", "Remind me at 7 AM", or "Pay for me".',
        actionLabel: 'Local fallback',
      };
  }
}

async function handleCorrection(
  intent: Intent,
  settings: AppSettings
): Promise<TurnResult> {
  const urdu = isUrduStyle(settings);
  const correctionType = String(intent.slots.correctionType || 'other_one');

  if (correctionType === 'repeat') {
    const lastTurn = memory.turns[memory.turns.length - 1];
    const spoken =
      lastTurn?.agentReply ??
      (urdu
        ? 'Abhi koi pichli baat maujood nahi hai.'
        : 'Nothing to repeat yet.');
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
        spoken: urdu
          ? 'Pichla action wapas le liya gaya.'
          : 'Went back and cancelled the pending confirmation.',
        done: true,
        awaitingConfirm: false,
        actionLabel: 'Went back',
        intent,
        memory: getMemory(),
      };
    }
    return {
      spoken: urdu
        ? 'Wapas aa gaye. Agla hukam bolein.'
        : 'Went back. What would you like to do instead?',
      done: true,
      awaitingConfirm: false,
      actionLabel: 'Went back',
      intent,
      memory: getMemory(),
    };
  }

  // "no, the other one" or explicit replacement ("Ammi, not Ahmad")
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

  if (newContactName) {
    const resolved = findContact(newContactName);
    const fixedName = resolved?.name ?? newContactName;
    const prevName = wrongName && wrongName !== fixedName ? wrongName : 'that';

    memory.shortTerm.wrongContact = prevName;
    memory.shortTerm.lastContact = fixedName;

    const ack = urdu
      ? `Aap ne ${fixedName} kaha, ${prevName} nahi — theek kar diya.`
      : `You said ${fixedName}, not ${prevName} — fixed.`;

    // If inside payment flow, update contact & re-run readback/verify
    if (paymentState.active && resolved) {
      paymentState.contact = resolved;
      paymentState.negatedContact = prevName;
      paymentState.contactVerified = paymentState.step >= 3;
      const followUp =
        paymentState.step === 4
          ? buildPaymentReadback(paymentState, urdu)
          : urdu
            ? `Found ${resolved.name} (${resolved.phone}). Kya yeh theek hai?`
            : `Found ${resolved.name} (${resolved.phone}). Is this right?`;
      return {
        spoken: `${ack} ${followUp}`,
        done: false,
        awaitingConfirm: true,
        actionLabel: `Corrected contact to ${fixedName}`,
        intent,
        memory: getMemory(),
      };
    }

    // If a pending security action exists, update its contact & re-readback
    if (pendingAction) {
      pendingAction.intent.slots.contact = fixedName;
      const readback = buildSecurityReadback(pendingAction.intent, urdu);
      pendingAction.confirmQuestion = readback;
      return {
        spoken: `${ack} ${readback}`,
        done: false,
        awaitingConfirm: true,
        actionLabel: `Corrected to ${fixedName}`,
        intent,
        memory: getMemory(),
      };
    }

    // Re-run previous routine/call intent with corrected slot
    if (memory.lastIntent && memory.lastIntent.kind !== 'correction') {
      const updatedIntent: Intent = {
        ...memory.lastIntent,
        slots: { ...memory.lastIntent.slots, contact: fixedName },
      };
      if (isSecurityAction(updatedIntent.kind)) {
        const confirmQuestion = buildSecurityReadback(updatedIntent, urdu);
        pendingAction = { intent: updatedIntent, confirmQuestion };
        return {
          spoken: `${ack} ${confirmQuestion}`,
          done: false,
          awaitingConfirm: true,
          actionLabel: `Corrected & confirming ${updatedIntent.kind}`,
          intent: updatedIntent,
          memory: getMemory(),
        };
      }
      const rerun = executeRoutineOrLocalIntent(updatedIntent, settings);
      return {
        spoken: `${ack} ${rerun.spoken}`,
        done: true,
        awaitingConfirm: false,
        actionLabel: `Corrected: ${rerun.actionLabel}`,
        intent: updatedIntent,
        memory: getMemory(),
      };
    }

    return {
      spoken: ack,
      done: true,
      awaitingConfirm: false,
      actionLabel: `Corrected to ${fixedName}`,
      intent,
      memory: getMemory(),
    };
  }

  return {
    spoken: urdu
      ? 'Theek hai, dobara sahi naam ya detail batayein.'
      : 'Got it — please tell me which one you meant.',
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
              text: 'You are Hello Shan, a helpful voice agent. Answer briefly, in the user\'s language.',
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

export async function handleTurn(
  text: string,
  settings: AppSettings = getSettings(),
  options?: HandleTurnOptions
): Promise<TurnResult> {
  const trimmed = text.trim();
  const urdu = isUrduStyle(settings);
  const intent = matchIntent(trimmed, settings, {
    shortTerm: memory.shortTerm,
    lastAgentReply: memory.turns[memory.turns.length - 1]?.agentReply,
  });

  // 1. Handle corrections first regardless of flow
  if (intent.kind === 'correction') {
    const result = await handleCorrection(intent, settings);
    recordTurn(trimmed, result.spoken, intent, result.actionLabel);
    result.memory = getMemory();
    return result;
  }

  // 2. If a payment flow is already active, route to runPaymentFlow
  if (paymentState.active) {
    const flowRes = runPaymentFlow(paymentState, trimmed, settings);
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

  // 3. If a non-payment security confirmation is pending
  if (pendingAction) {
    const pending = pendingAction;
    if (isYes(trimmed)) {
      pendingAction = null;
      const executed = executeConfirmedSecurityAction(pending.intent, urdu);
      recordCompletedVoiceTask();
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
      const cancelled = urdu
        ? 'Action cancel kar diya gaya.'
        : 'Cancelled. Nothing was changed.';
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

  // 5. Two-tier rule: Security actions ALWAYS require ask + verify
  if (intent.requiresConfirm || isSecurityAction(intent.kind)) {
    if (intent.slots.contact) {
      memory.shortTerm.lastContact = String(intent.slots.contact);
    }
    const confirmQuestion = buildSecurityReadback(intent, urdu);
    pendingAction = { intent, confirmQuestion };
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
  if (intent.kind === 'unknown' && settings.geminiApiKey.trim()) {
    options?.onHolding?.(
      urdu ? 'Ek second, dekh raha hoon...' : 'One moment, thinking...'
    );
    const geminiReply = await queryGeminiIfConfigured(trimmed, settings);
    if (geminiReply) {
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
  const local = executeRoutineOrLocalIntent(intent, settings);
  const countsAsCompletedTask =
    intent.kind !== 'unknown' &&
    intent.kind !== 'stop' &&
    intent.kind !== 'greeting' &&
    intent.kind !== 'capabilities';
  if (countsAsCompletedTask) {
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
