export type UserRole = 'admin' | 'user';

export interface AdminUser {
  email: string;
  passwordSha256: string;
  role: 'admin';
  name: string;
}

export type DemoUserStatus = 'active' | 'suspended';

export interface DemoUser {
  id: string;
  name: string;
  email: string;
  role: 'user';
  planId: string;
  tasksDone: number;
  streakDays: number;
  referralsCount: number;
  status: DemoUserStatus;
  joinedAt: string;
}

export type PaymentMethodType = 'manual' | 'gateway' | 'wallet' | 'aggregator';
export type PaymentMethodStatus = 'connected' | 'not_connected' | 'disabled';

export interface PaymentMethod {
  id: string;
  name: string;
  displayName: string;
  type: PaymentMethodType;
  enabled: boolean;
  status: PaymentMethodStatus;
  apiKey: string;
  clientToken: string;
  webhookSecret: string;
  sandbox: boolean;
  dashboardUrl: string;
  disabledReason?: string;
  accountHint?: string;
  instructions?: string;
  note?: string;
  lastTestNote?: string;
}

export interface Plan {
  id: string;
  name: string;
  pricePkr: number;
  interval: 'month';
  badge?: string;
  description: string;
  features: string[];
  trialDays: number;
  providerProductIds: Record<string, string>;
}

export interface ReferralInvite {
  id: string;
  name: string;
  contact: string;
  status: 'joined' | 'paid';
  joinedAt: string;
  rewardLabel: string;
}

export interface ReferralRecord {
  code: string;
  credits: number;
  invitedCount: number;
  invites: ReferralInvite[];
  rewards: string[];
  trialDaysBonus: number;
  voiceMinutesBonus: number;
}

export interface StreakState {
  currentStreak: number;
  longestStreak: number;
  freezesAvailable: number;
  lastFreezeRefillAt: string;
  lastActiveDate: string;
  milestonesShared: number[];
  tasksToday: number;
  weeklyTasks: number;
  minutesSavedWeekly: number;
}

export interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  weeklyTasks: number;
}

export interface Reminder {
  id: string;
  text: string;
  timeLabel: string;
  done: boolean;
  createdAt: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  timeLabel: string;
  icon: 'mic' | 'check' | 'wallet' | 'bell';
}

export interface PaymentVerification {
  id: string;
  userEmail: string;
  payerName?: string;
  senderNumber?: string;
  transactionId?: string;
  screenshotNote?: string;
  planId: string;
  planName?: string;
  methodId: string;
  reference: string;
  status: 'pending' | 'pending_verification' | 'approved' | 'rejected';
  rejectionReason?: string;
  paymentKind?: 'manual' | 'card';
  cardLast4?: string;
  submittedAt: string;
  method?: string;
  contact?: string;
  amount?: number;
  timestamp?: string;
}

export interface AppSettings {
  wakeName: string;
  language: string;
  voice: 'male' | 'female';
  geminiApiKey: string;
  slowMode: boolean;
  morningBriefingTime: string;
}

export interface HelloShanStore {
  seeded: boolean;
  admin: AdminUser;
  users: DemoUser[];
  currentUserId: string;
  paymentMethods: PaymentMethod[];
  plans: Plan[];
  referral: ReferralRecord;
  streak: StreakState;
  familyLeague: FamilyMember[];
  reminders: Reminder[];
  activities: ActivityItem[];
  paymentVerifications: PaymentVerification[];
  settings: AppSettings;
}

const STORAGE_KEY = 'hello_shan_store_v1';
const ADMIN_SESSION_KEY = 'hello_shan_admin_session';
export const STORE_UPDATED_EVENT = 'hello-shan-store-updated';

const LOCKED_DISABLED_REASONS: Record<string, string> = {
  stripe: 'Does not onboard Pakistan businesses',
  paypal: 'Not available for Pakistan merchants',
  razorpay: 'Needs an Indian entity + Indian bank account',
};

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function createSeededPaymentMethods(): PaymentMethod[] {
  return [
    {
      id: 'manual',
      name: 'Manual',
      displayName: 'Manual (JazzCash / EasyPaisa / NayaPay)',
      type: 'manual',
      enabled: true,
      status: 'connected',
      apiKey: '',
      clientToken: '',
      webhookSecret: '',
      sandbox: false,
      dashboardUrl: '',
      accountHint:
        'JazzCash: 0300-1234567 • EasyPaisa: 0345-7654321 • NayaPay: 0312-9876543',
      instructions:
        'Send the plan amount to any listed wallet number (Account title: Hello Shan Services), then submit your transaction ID below.',
      note: 'Live v1 path — manual verification',
    },
    {
      id: 'sadabiz',
      name: 'SadaBiz',
      displayName: 'SadaBiz (SadaPay Business)',
      type: 'wallet',
      enabled: false,
      status: 'not_connected',
      apiKey: '',
      clientToken: '',
      webhookSecret: '',
      sandbox: true,
      dashboardUrl: 'https://sadabiz.pk',
    },
    {
      id: 'nayapay_arc',
      name: 'NayaPay Arc',
      displayName: 'NayaPay Arc',
      type: 'wallet',
      enabled: false,
      status: 'not_connected',
      apiKey: '',
      clientToken: '',
      webhookSecret: '',
      sandbox: true,
      dashboardUrl: 'https://nayapay.com/arc',
    },
    {
      id: 'safepay',
      name: 'Safepay',
      displayName: 'Safepay Pakistan',
      type: 'gateway',
      enabled: false,
      status: 'not_connected',
      apiKey: '',
      clientToken: '',
      webhookSecret: '',
      sandbox: true,
      dashboardUrl: 'https://getsafepay.com',
    },
    {
      id: 'payfast',
      name: 'PayFast',
      displayName: 'PayFast Pakistan',
      type: 'gateway',
      enabled: false,
      status: 'not_connected',
      apiKey: '',
      clientToken: '',
      webhookSecret: '',
      sandbox: true,
      dashboardUrl: 'https://gopayfast.com',
    },
    {
      id: 'jazzcash_api',
      name: 'JazzCash API',
      displayName: 'JazzCash Merchant API',
      type: 'wallet',
      enabled: false,
      status: 'not_connected',
      apiKey: '',
      clientToken: '',
      webhookSecret: '',
      sandbox: true,
      dashboardUrl: 'https://sandbox.jazzcash.com.pk',
    },
    {
      id: 'easypaisa_api',
      name: 'Easypaisa API',
      displayName: 'Easypaisa Merchant API',
      type: 'wallet',
      enabled: false,
      status: 'not_connected',
      apiKey: '',
      clientToken: '',
      webhookSecret: '',
      sandbox: true,
      dashboardUrl: 'https://easypay.easypaisa.com.pk',
    },
    {
      id: 'raast',
      name: 'Raast',
      displayName: 'Raast Instant P2M',
      type: 'wallet',
      enabled: false,
      status: 'not_connected',
      apiKey: '',
      clientToken: '',
      webhookSecret: '',
      sandbox: true,
      dashboardUrl: 'https://www.sbp.org.pk/dfs/Raast.html',
    },
    {
      id: 'paddle',
      name: 'Paddle',
      displayName: 'Paddle Billing (MoR)',
      type: 'gateway',
      enabled: false,
      status: 'not_connected',
      apiKey: '',
      clientToken: '',
      webhookSecret: '',
      sandbox: true,
      dashboardUrl: 'https://vendors.paddle.com',
    },
    {
      id: 'lemon_squeezy',
      name: 'Lemon Squeezy',
      displayName: 'Lemon Squeezy (MoR)',
      type: 'gateway',
      enabled: false,
      status: 'not_connected',
      apiKey: '',
      clientToken: '',
      webhookSecret: '',
      sandbox: true,
      dashboardUrl: 'https://app.lemonsqueezy.com',
    },
    {
      id: 'dpay',
      name: 'DPay',
      displayName: 'DPay Aggregator',
      type: 'aggregator',
      enabled: false,
      status: 'not_connected',
      apiKey: '',
      clientToken: '',
      webhookSecret: '',
      sandbox: true,
      dashboardUrl: 'https://dpay.pk',
      note: 'one key covers all local methods',
    },
    {
      id: 'stripe',
      name: 'Stripe',
      displayName: 'Stripe',
      type: 'gateway',
      enabled: false,
      status: 'disabled',
      apiKey: '',
      clientToken: '',
      webhookSecret: '',
      sandbox: true,
      dashboardUrl: 'https://dashboard.stripe.com',
      disabledReason: LOCKED_DISABLED_REASONS.stripe,
    },
    {
      id: 'paypal',
      name: 'PayPal',
      displayName: 'PayPal',
      type: 'gateway',
      enabled: false,
      status: 'disabled',
      apiKey: '',
      clientToken: '',
      webhookSecret: '',
      sandbox: true,
      dashboardUrl: 'https://developer.paypal.com',
      disabledReason: LOCKED_DISABLED_REASONS.paypal,
    },
    {
      id: 'razorpay',
      name: 'Razorpay',
      displayName: 'Razorpay',
      type: 'gateway',
      enabled: false,
      status: 'disabled',
      apiKey: '',
      clientToken: '',
      webhookSecret: '',
      sandbox: true,
      dashboardUrl: 'https://dashboard.razorpay.com',
      disabledReason: LOCKED_DISABLED_REASONS.razorpay,
    },
  ];
}

function createInitialStore(): HelloShanStore {
  const today = todayIsoDate();
  return {
    seeded: true,
    admin: {
      email: 'gshan786ali@gmail.com',
      passwordSha256:
        '65fc2cecb234b05bc17f78385abaa563b16dbe3543187160319bb59e2012dd0b',
      role: 'admin',
      name: 'Shan Ali',
    },
    users: [
      {
        id: 'u1',
        name: 'Ayesha Khan',
        email: 'ayesha.demo@helloshan.app',
        role: 'user',
        planId: 'pro',
        tasksDone: 24,
        streakDays: 7,
        referralsCount: 3,
        status: 'active',
        joinedAt: '2026-11-18',
      },
      {
        id: 'u2',
        name: 'Bilal Ahmed',
        email: 'bilal.demo@helloshan.app',
        role: 'user',
        planId: 'free',
        tasksDone: 9,
        streakDays: 3,
        referralsCount: 1,
        status: 'active',
        joinedAt: '2026-11-22',
      },
      {
        id: 'u3',
        name: 'Zara Malik',
        email: 'zara.demo@helloshan.app',
        role: 'user',
        planId: 'premium',
        tasksDone: 41,
        streakDays: 14,
        referralsCount: 5,
        status: 'active',
        joinedAt: '2026-11-10',
      },
    ],
    currentUserId: 'u1',
    paymentMethods: createSeededPaymentMethods(),
    plans: [
      {
        id: 'free',
        name: 'Free',
        pricePkr: 0,
        interval: 'month',
        description: 'Everyday voice basics to get started.',
        features: [
          'Voice greeting & basic commands',
          'Up to 10 active reminders',
          'Urdu & English support',
        ],
        trialDays: 0,
        providerProductIds: {},
      },
      {
        id: 'pro',
        name: 'Pro',
        pricePkr: 499,
        interval: 'month',
        badge: 'Popular',
        description: 'Smart daily assistant for busy routines.',
        features: [
          'Unlimited voice reminders',
          'Urdu, Roman Urdu & 8+ languages',
          'Custom wake name & voice choice',
        ],
        trialDays: 7,
        providerProductIds: {
          safepay: 'plan_sf_pro_499',
          paddle: 'pri_01shan_pro',
          lemon_squeezy: 'var_ls_pro',
        },
      },
      {
        id: 'premium',
        name: 'Premium',
        pricePkr: 999,
        interval: 'month',
        badge: 'Best Value',
        description: 'Full power with priority AI actions.',
        features: [
          'Everything in Pro',
          'Priority Gemini assistant mode',
          'Family sharing & early features',
        ],
        trialDays: 14,
        providerProductIds: {
          safepay: 'plan_sf_premium_999',
          paddle: 'pri_01shan_premium',
          lemon_squeezy: 'var_ls_premium',
        },
      },
    ],
    referral: {
      code: 'SHAN-PK-786',
      credits: 150,
      invitedCount: 3,
      invites: [
        {
          id: 'inv-1',
          name: 'Hina Tariq',
          contact: '0301-4422110',
          status: 'paid',
          joinedAt: '2026-11-24',
          rewardLabel: '+30 voice mins',
        },
        {
          id: 'inv-2',
          name: 'Usman Raza',
          contact: '0333-8899001',
          status: 'joined',
          joinedAt: '2026-11-27',
          rewardLabel: '+2 trial days',
        },
        {
          id: 'inv-3',
          name: 'Sana Javed',
          contact: '0321-5566778',
          status: 'paid',
          joinedAt: '2026-11-30',
          rewardLabel: '+30 voice mins',
        },
      ],
      rewards: ['7-day streak badge', 'Early adopter bonus (+30 mins)'],
      trialDaysBonus: 6,
      voiceMinutesBonus: 60,
    },
    streak: {
      currentStreak: 7,
      longestStreak: 14,
      freezesAvailable: 1,
      lastFreezeRefillAt: '2026-11-25',
      lastActiveDate: today,
      milestonesShared: [],
      tasksToday: 3,
      weeklyTasks: 16,
      minutesSavedWeekly: 42,
    },
    familyLeague: [
      { id: 'fam-1', name: 'Ammi', relation: 'Mother', weeklyTasks: 18 },
      { id: 'fam-2', name: 'Ahmad', relation: 'Brother', weeklyTasks: 14 },
      { id: 'fam-3', name: 'Sara', relation: 'Sister', weeklyTasks: 11 },
      { id: 'fam-4', name: 'Farhan', relation: 'Friend', weeklyTasks: 8 },
    ],
    reminders: [
      {
        id: 'rem-1',
        text: 'Call Ammi at 7:00 PM',
        timeLabel: 'Today • 7:00 PM',
        done: false,
        createdAt: '2026-12-02T04:00:00Z',
      },
      {
        id: 'rem-2',
        text: 'Pay electricity bill before Friday',
        timeLabel: 'Tomorrow • 10:00 AM',
        done: false,
        createdAt: '2026-12-02T04:15:00Z',
      },
      {
        id: 'rem-3',
        text: 'Drink water & take evening walk',
        timeLabel: 'Daily • 5:30 PM',
        done: true,
        createdAt: '2026-12-01T12:00:00Z',
      },
    ],
    activities: [
      {
        id: 'act-1',
        title: 'Voice reminder added for Ammi',
        timeLabel: '10m ago',
        icon: 'bell',
      },
      {
        id: 'act-2',
        title: 'Completed evening walk goal',
        timeLabel: '2h ago',
        icon: 'check',
      },
      {
        id: 'act-3',
        title: 'Switched voice language to Urdu',
        timeLabel: 'Yesterday',
        icon: 'mic',
      },
    ],
    paymentVerifications: [
      {
        id: 'pv-seed-1',
        userEmail: 'bilal.demo@helloshan.app',
        payerName: 'Bilal Ahmed',
        senderNumber: '0302-9911223',
        transactionId: 'JC-8841209',
        screenshotNote: 'JazzCash receipt attached via WhatsApp',
        planId: 'pro',
        planName: 'Pro',
        methodId: 'manual',
        method: 'Manual (JazzCash / EasyPaisa / NayaPay)',
        contact: '0302-9911223',
        amount: 499,
        reference: 'JC-8841209',
        status: 'pending_verification',
        paymentKind: 'manual',
        submittedAt: '2026-12-02T03:40:00Z',
        timestamp: '2026-12-02T03:40:00Z',
      },
    ],
    settings: {
      wakeName: 'Hello Shan',
      language: 'ur-PK',
      voice: 'male',
      geminiApiKey: '',
      slowMode: false,
      morningBriefingTime: '08:00',
    },
  };
}

function normalizeStore(
  parsed: Partial<HelloShanStore>,
  defaults: HelloShanStore
): HelloShanStore {
  const normalizedSettings: AppSettings = {
    wakeName: parsed.settings?.wakeName || defaults.settings.wakeName,
    language: parsed.settings?.language || defaults.settings.language,
    voice: parsed.settings?.voice === 'female' ? 'female' : 'male',
    geminiApiKey: parsed.settings?.geminiApiKey ?? '',
    slowMode: Boolean(parsed.settings?.slowMode),
    morningBriefingTime:
      parsed.settings?.morningBriefingTime ||
      defaults.settings.morningBriefingTime,
  };

  const normalizedUsers: DemoUser[] = Array.isArray(parsed.users)
    ? parsed.users.map((u, idx) => ({
        ...u,
        status: u.status === 'suspended' ? 'suspended' : 'active',
        referralsCount:
          typeof u.referralsCount === 'number'
            ? u.referralsCount
            : defaults.users[idx]?.referralsCount ?? 0,
      }))
    : defaults.users;

  // Migrate Stage 1-2 payment methods cleanly into Stage 3 provider list if needed
  const hasStage3Methods =
    Array.isArray(parsed.paymentMethods) &&
    parsed.paymentMethods.some((m) => m.id === 'manual' || m.id === 'dpay');

  const normalizedMethods: PaymentMethod[] = hasStage3Methods
    ? (parsed.paymentMethods as PaymentMethod[]).map((m) => {
        const lockedReason = LOCKED_DISABLED_REASONS[m.id];
        return {
          ...m,
          displayName: m.displayName || m.name,
          type: m.type || 'gateway',
          apiKey: m.apiKey ?? '',
          clientToken: m.clientToken ?? '',
          webhookSecret: m.webhookSecret ?? '',
          sandbox: Boolean(m.sandbox),
          dashboardUrl: m.dashboardUrl ?? '',
          enabled: lockedReason ? false : Boolean(m.enabled),
          status: lockedReason
            ? 'disabled'
            : m.status === 'connected' ||
                m.status === 'not_connected' ||
                m.status === 'disabled'
              ? m.status
              : m.enabled
                ? 'connected'
                : 'not_connected',
          disabledReason: lockedReason ?? m.disabledReason,
        };
      })
    : defaults.paymentMethods;

  const normalizedPlans: Plan[] = Array.isArray(parsed.plans)
    ? parsed.plans.map((p) => {
        const def = defaults.plans.find((dp) => dp.id === p.id);
        return {
          ...p,
          trialDays:
            typeof p.trialDays === 'number' ? p.trialDays : def?.trialDays ?? 0,
          providerProductIds:
            p.providerProductIds ?? def?.providerProductIds ?? {},
        };
      })
    : defaults.plans;

  const parsedReferral = parsed.referral as Partial<ReferralRecord> | undefined;
  const normalizedReferral: ReferralRecord = {
    code: parsedReferral?.code || defaults.referral.code,
    credits:
      typeof parsedReferral?.credits === 'number'
        ? parsedReferral.credits
        : defaults.referral.credits,
    invitedCount:
      typeof parsedReferral?.invitedCount === 'number'
        ? parsedReferral.invitedCount
        : defaults.referral.invitedCount,
    invites: Array.isArray(parsedReferral?.invites)
      ? parsedReferral.invites
      : defaults.referral.invites,
    rewards: Array.isArray(parsedReferral?.rewards)
      ? parsedReferral.rewards
      : defaults.referral.rewards,
    trialDaysBonus:
      typeof parsedReferral?.trialDaysBonus === 'number'
        ? parsedReferral.trialDaysBonus
        : defaults.referral.trialDaysBonus,
    voiceMinutesBonus:
      typeof parsedReferral?.voiceMinutesBonus === 'number'
        ? parsedReferral.voiceMinutesBonus
        : defaults.referral.voiceMinutesBonus,
  };

  const parsedStreak = parsed.streak as Partial<StreakState> | undefined;
  const normalizedStreak: StreakState = {
    currentStreak:
      typeof parsedStreak?.currentStreak === 'number'
        ? parsedStreak.currentStreak
        : defaults.streak.currentStreak,
    longestStreak:
      typeof parsedStreak?.longestStreak === 'number'
        ? parsedStreak.longestStreak
        : defaults.streak.longestStreak,
    freezesAvailable:
      typeof parsedStreak?.freezesAvailable === 'number'
        ? parsedStreak.freezesAvailable
        : defaults.streak.freezesAvailable,
    lastFreezeRefillAt:
      parsedStreak?.lastFreezeRefillAt || defaults.streak.lastFreezeRefillAt,
    lastActiveDate:
      parsedStreak?.lastActiveDate || defaults.streak.lastActiveDate,
    milestonesShared: Array.isArray(parsedStreak?.milestonesShared)
      ? parsedStreak.milestonesShared
      : defaults.streak.milestonesShared,
    tasksToday:
      typeof parsedStreak?.tasksToday === 'number'
        ? parsedStreak.tasksToday
        : defaults.streak.tasksToday,
    weeklyTasks:
      typeof parsedStreak?.weeklyTasks === 'number'
        ? parsedStreak.weeklyTasks
        : defaults.streak.weeklyTasks,
    minutesSavedWeekly:
      typeof parsedStreak?.minutesSavedWeekly === 'number'
        ? parsedStreak.minutesSavedWeekly
        : defaults.streak.minutesSavedWeekly,
  };

  const normalizedFamily: FamilyMember[] = Array.isArray(parsed.familyLeague)
    ? parsed.familyLeague
    : defaults.familyLeague;

  return {
    seeded: true,
    admin: parsed.admin ?? defaults.admin,
    users: normalizedUsers,
    currentUserId: parsed.currentUserId || defaults.currentUserId,
    paymentMethods: normalizedMethods,
    plans: normalizedPlans,
    referral: normalizedReferral,
    streak: normalizedStreak,
    familyLeague: normalizedFamily,
    reminders: Array.isArray(parsed.reminders)
      ? parsed.reminders
      : defaults.reminders,
    activities: Array.isArray(parsed.activities)
      ? parsed.activities
      : defaults.activities,
    paymentVerifications: Array.isArray(parsed.paymentVerifications)
      ? parsed.paymentVerifications
      : defaults.paymentVerifications,
    settings: normalizedSettings,
  };
}

function notifyStoreUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(STORE_UPDATED_EVENT));
  }
}

export function seed(): HelloShanStore {
  const defaults = createInitialStore();
  const existingRaw = localStorage.getItem(STORAGE_KEY);
  if (existingRaw) {
    try {
      const parsed = JSON.parse(existingRaw) as Partial<HelloShanStore>;
      if (parsed && parsed.seeded && parsed.admin && parsed.settings) {
        return normalizeStore(parsed, defaults);
      }
    } catch {
      // Fall through to re-seed corrupted store
    }
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
  return defaults;
}

export function load(): HelloShanStore {
  return seed();
}

export function save(store: HelloShanStore): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  notifyStoreUpdated();
}

export function getSettings(): AppSettings {
  return load().settings;
}

export function saveSettings(next: AppSettings): AppSettings {
  const store = load();
  const sanitized: AppSettings = {
    wakeName: next.wakeName.trim() || 'Hello Shan',
    language: next.language || 'ur-PK',
    voice: next.voice === 'female' ? 'female' : 'male',
    geminiApiKey: next.geminiApiKey ?? '',
    slowMode: Boolean(next.slowMode),
    morningBriefingTime: next.morningBriefingTime || '08:00',
  };
  store.settings = sanitized;
  save(store);
  return sanitized;
}

export function getCurrentUser(): DemoUser {
  const store = load();
  return (
    store.users.find((u) => u.id === store.currentUserId) ?? store.users[0]
  );
}

export function setCurrentUser(userId: string): DemoUser | undefined {
  const store = load();
  const found = store.users.find((u) => u.id === userId);
  if (!found) return undefined;
  store.currentUserId = found.id;
  save(store);
  return found;
}

export function getPaymentMethods(): PaymentMethod[] {
  return load().paymentMethods;
}

export function savePaymentMethod(updated: PaymentMethod): PaymentMethod[] {
  const store = load();
  const lockedReason = LOCKED_DISABLED_REASONS[updated.id];
  const sanitized: PaymentMethod = {
    ...updated,
    enabled: lockedReason ? false : updated.enabled,
    status: lockedReason ? 'disabled' : updated.status,
    disabledReason: lockedReason ?? updated.disabledReason,
  };
  const exists = store.paymentMethods.some((m) => m.id === sanitized.id);
  store.paymentMethods = exists
    ? store.paymentMethods.map((m) => (m.id === sanitized.id ? sanitized : m))
    : [...store.paymentMethods, sanitized];
  save(store);
  return store.paymentMethods;
}

export function addPaymentProvider(input: {
  name: string;
  displayName?: string;
  type: PaymentMethodType;
  apiKey?: string;
  clientToken?: string;
  webhookSecret?: string;
  dashboardUrl?: string;
  sandbox?: boolean;
  enabled?: boolean;
  note?: string;
}): PaymentMethod {
  const store = load();
  const slug =
    input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || `provider_${Date.now()}`;
  const uniqueId = store.paymentMethods.some((m) => m.id === slug)
    ? `${slug}_${Date.now().toString(36)}`
    : slug;

  const created: PaymentMethod = {
    id: uniqueId,
    name: input.name.trim(),
    displayName: input.displayName?.trim() || input.name.trim(),
    type: input.type,
    enabled: Boolean(input.enabled),
    status: input.enabled ? 'connected' : 'not_connected',
    apiKey: input.apiKey ?? '',
    clientToken: input.clientToken ?? '',
    webhookSecret: input.webhookSecret ?? '',
    sandbox: input.sandbox ?? true,
    dashboardUrl: input.dashboardUrl ?? '',
    note: input.note,
  };
  store.paymentMethods = [...store.paymentMethods, created];
  save(store);
  return created;
}

export function testPaymentProviderConnection(methodId: string): {
  ok: boolean;
  message: string;
  methods: PaymentMethod[];
} {
  const store = load();
  const target = store.paymentMethods.find((m) => m.id === methodId);
  if (!target) {
    return { ok: false, message: 'Provider not found.', methods: store.paymentMethods };
  }

  if (LOCKED_DISABLED_REASONS[target.id]) {
    const reason = LOCKED_DISABLED_REASONS[target.id];
    return {
      ok: false,
      message: `Unavailable in Pakistan: ${reason}`,
      methods: store.paymentMethods,
    };
  }

  if (target.type === 'manual') {
    const hasDetails = Boolean(
      target.accountHint?.trim() || target.instructions?.trim()
    );
    if (!hasDetails) {
      return {
        ok: false,
        message: 'Simulated test failed: add wallet account hint or instructions.',
        methods: store.paymentMethods,
      };
    }
  } else {
    const missing: string[] = [];
    if (!target.apiKey.trim()) missing.push('API key');
    if (!target.clientToken.trim() && target.type !== 'aggregator') {
      missing.push('Client token');
    }
    if (!target.dashboardUrl.trim()) missing.push('Dashboard URL');
    if (missing.length > 0) {
      return {
        ok: false,
        message: `Simulated check missing required fields: ${missing.join(', ')}.`,
        methods: store.paymentMethods,
      };
    }
  }

  const note = 'Connected (simulated test)';
  store.paymentMethods = store.paymentMethods.map((m) =>
    m.id === methodId
      ? {
          ...m,
          status: 'connected',
          lastTestNote: note,
          disabledReason: undefined,
        }
      : m
  );
  save(store);
  return { ok: true, message: note, methods: store.paymentMethods };
}

export function getPlans(): Plan[] {
  return load().plans;
}

export function savePlan(plan: Plan): Plan[] {
  const store = load();
  const exists = store.plans.some((p) => p.id === plan.id);
  store.plans = exists
    ? store.plans.map((p) => (p.id === plan.id ? plan : p))
    : [...store.plans, plan];
  save(store);
  return store.plans;
}

export function deletePlan(planId: string): Plan[] {
  if (planId === 'free') return load().plans;
  const store = load();
  store.plans = store.plans.filter((p) => p.id !== planId);
  save(store);
  return store.plans;
}

export function getReminders(): Reminder[] {
  return load().reminders;
}

export function addReminder(text: string, timeLabel = 'Today'): Reminder | null {
  const clean = text.trim();
  if (!clean) return null;
  const store = load();
  const item: Reminder = {
    id: `rem-${Date.now()}`,
    text: clean,
    timeLabel,
    done: false,
    createdAt: new Date().toISOString(),
  };
  store.reminders = [item, ...store.reminders];
  store.activities = [
    {
      id: `act-${Date.now()}`,
      title: `Added reminder: ${clean}`,
      timeLabel: 'Just now',
      icon: 'bell',
    },
    ...store.activities.slice(0, 9),
  ];
  save(store);
  return item;
}

export function toggleReminder(id: string): Reminder[] {
  const store = load();
  store.reminders = store.reminders.map((r) =>
    r.id === id ? { ...r, done: !r.done } : r
  );
  save(store);
  return store.reminders;
}

export function getReferral(): ReferralRecord {
  return load().referral;
}

export function addSimulatedReferralInvite(
  name: string,
  contact: string,
  status: 'joined' | 'paid' = 'joined'
): ReferralRecord {
  const store = load();
  const user =
    store.users.find((u) => u.id === store.currentUserId) ?? store.users[0];
  const isPaidUser = user && user.planId !== 'free';
  const rewardLabel = isPaidUser ? '+30 voice mins' : '+2 trial days';

  const invite: ReferralInvite = {
    id: `inv-${Date.now()}`,
    name: name.trim() || 'Friend',
    contact: contact.trim() || 'WhatsApp invite',
    status,
    joinedAt: todayIsoDate(),
    rewardLabel,
  };

  const nextTrialBonus = isPaidUser
    ? store.referral.trialDaysBonus
    : Math.min(30, store.referral.trialDaysBonus + 2);
  const nextVoiceBonus = isPaidUser
    ? store.referral.voiceMinutesBonus + 30
    : store.referral.voiceMinutesBonus;

  const nextCount = store.referral.invitedCount + 1;
  const rewards = [...store.referral.rewards];
  if (nextCount >= 5 && !rewards.includes('5-Friend Viral Milestone Unlocked')) {
    rewards.push('5-Friend Viral Milestone Unlocked');
  }

  store.referral = {
    ...store.referral,
    invitedCount: nextCount,
    credits: store.referral.credits + 50,
    invites: [invite, ...store.referral.invites],
    rewards,
    trialDaysBonus: nextTrialBonus,
    voiceMinutesBonus: nextVoiceBonus,
  };

  if (user) {
    store.users = store.users.map((u) =>
      u.id === user.id ? { ...u, referralsCount: u.referralsCount + 1 } : u
    );
  }

  store.activities = [
    {
      id: `act-${Date.now()}`,
      title: `Referral joined: ${invite.name} (${rewardLabel})`,
      timeLabel: 'Just now',
      icon: 'wallet',
    },
    ...store.activities.slice(0, 9),
  ];

  save(store);
  return store.referral;
}

export function getStreak(): StreakState {
  return load().streak;
}

export function getFamilyLeague(): FamilyMember[] {
  return load().familyLeague;
}

export function recordCompletedVoiceTask(): StreakState {
  const store = load();
  const today = todayIsoDate();
  const wasActiveToday = store.streak.lastActiveDate === today;

  const nextStreak = wasActiveToday
    ? store.streak.currentStreak
    : store.streak.currentStreak + 1;
  const nextLongest = Math.max(store.streak.longestStreak, nextStreak);

  store.streak = {
    ...store.streak,
    currentStreak: nextStreak,
    longestStreak: nextLongest,
    lastActiveDate: today,
    tasksToday: store.streak.tasksToday + 1,
    weeklyTasks: store.streak.weeklyTasks + 1,
    minutesSavedWeekly: store.streak.minutesSavedWeekly + 12,
  };

  store.users = store.users.map((u) =>
    u.id === store.currentUserId
      ? {
          ...u,
          tasksDone: u.tasksDone + 1,
          streakDays: nextStreak,
        }
      : u
  );

  save(store);
  return store.streak;
}

export function applyStreakFreeze(): {
  ok: boolean;
  message: string;
  streak: StreakState;
} {
  const store = load();
  if (store.streak.freezesAvailable <= 0) {
    return {
      ok: false,
      message: 'No streak freezes left this week (refills weekly).',
      streak: store.streak,
    };
  }
  const today = todayIsoDate();
  store.streak = {
    ...store.streak,
    freezesAvailable: store.streak.freezesAvailable - 1,
    lastActiveDate: today,
  };
  store.activities = [
    {
      id: `act-${Date.now()}`,
      title: `Streak freeze applied (${store.streak.currentStreak}-day streak protected)`,
      timeLabel: 'Just now',
      icon: 'check',
    },
    ...store.activities.slice(0, 9),
  ];
  save(store);
  return {
    ok: true,
    message: 'Streak freeze activated! One missed day forgiven.',
    streak: store.streak,
  };
}

export function markMilestoneShared(milestone: number): StreakState {
  const store = load();
  if (!store.streak.milestonesShared.includes(milestone)) {
    store.streak = {
      ...store.streak,
      milestonesShared: [...store.streak.milestonesShared, milestone],
    };
    save(store);
  }
  return store.streak;
}

export function getActivities(): ActivityItem[] {
  return load().activities;
}

export function getUsers(): DemoUser[] {
  return load().users;
}

export function toggleUserStatus(userId: string): DemoUser[] {
  const store = load();
  store.users = store.users.map((u) =>
    u.id === userId
      ? { ...u, status: u.status === 'active' ? 'suspended' : 'active' }
      : u
  );
  save(store);
  return store.users;
}

export function getPaymentVerifications(): PaymentVerification[] {
  return load().paymentVerifications;
}

export function addPaymentVerification(input: {
  method: string;
  methodId: string;
  contact: string;
  amount: number;
  reference?: string;
  payerName?: string;
  senderNumber?: string;
  transactionId?: string;
  screenshotNote?: string;
  planId?: string;
  planName?: string;
  paymentKind?: 'manual' | 'card';
  cardLast4?: string;
  userEmail?: string;
}): PaymentVerification {
  const store = load();
  const user =
    store.users.find((u) => u.id === store.currentUserId) ?? store.users[0];
  const now = new Date().toISOString();
  const planId = input.planId ?? 'transfer';
  const matchedPlan = store.plans.find((p) => p.id === planId);
  const item: PaymentVerification = {
    id: `pv-${Date.now()}`,
    userEmail: input.userEmail ?? user?.email ?? 'demo@helloshan.app',
    payerName: input.payerName ?? user?.name ?? 'Demo User',
    senderNumber: input.senderNumber ?? input.contact,
    transactionId:
      input.transactionId ??
      input.reference ??
      `TXN-${Date.now().toString().slice(-6)}`,
    screenshotNote: input.screenshotNote ?? '',
    planId,
    planName: input.planName ?? matchedPlan?.name ?? planId,
    methodId: input.methodId,
    method: input.method,
    contact: input.contact,
    amount: input.amount,
    timestamp: now,
    reference:
      input.reference ??
      input.transactionId ??
      `Rs ${input.amount} to ${input.contact} via ${input.method}`,
    status: 'pending_verification',
    paymentKind: input.paymentKind ?? 'manual',
    cardLast4: input.cardLast4,
    submittedAt: now,
  };
  store.paymentVerifications = [item, ...store.paymentVerifications];
  store.activities = [
    {
      id: `act-${Date.now()}`,
      title: `Payment queued: Rs ${input.amount} (${item.planName ?? input.method})`,
      timeLabel: 'Just now',
      icon: 'wallet',
    },
    ...store.activities.slice(0, 9),
  ];
  save(store);
  return item;
}

export function approvePaymentVerification(id: string): PaymentVerification[] {
  const store = load();
  const target = store.paymentVerifications.find((v) => v.id === id);
  if (!target) return store.paymentVerifications;

  store.paymentVerifications = store.paymentVerifications.map((v) =>
    v.id === id ? { ...v, status: 'approved', rejectionReason: undefined } : v
  );

  const matchingPlan = store.plans.find((p) => p.id === target.planId);
  if (matchingPlan) {
    const targetUser =
      store.users.find(
        (u) => u.email.toLowerCase() === target.userEmail.toLowerCase()
      ) ?? store.users.find((u) => u.id === store.currentUserId);

    if (targetUser) {
      store.users = store.users.map((u) =>
        u.id === targetUser.id ? { ...u, planId: matchingPlan.id } : u
      );
    }
  }

  store.activities = [
    {
      id: `act-${Date.now()}`,
      title: `Approved payment for ${target.payerName ?? target.userEmail} (${target.planName ?? target.planId})`,
      timeLabel: 'Just now',
      icon: 'wallet',
    },
    ...store.activities.slice(0, 9),
  ];
  save(store);
  return store.paymentVerifications;
}

export function rejectPaymentVerification(
  id: string,
  reason: string
): PaymentVerification[] {
  const store = load();
  const target = store.paymentVerifications.find((v) => v.id === id);
  if (!target) return store.paymentVerifications;

  const cleanReason = reason.trim() || 'Transaction details could not be verified';
  store.paymentVerifications = store.paymentVerifications.map((v) =>
    v.id === id
      ? { ...v, status: 'rejected', rejectionReason: cleanReason }
      : v
  );

  store.activities = [
    {
      id: `act-${Date.now()}`,
      title: `Rejected payment for ${target.payerName ?? target.userEmail}: ${cleanReason}`,
      timeLabel: 'Just now',
      icon: 'wallet',
    },
    ...store.activities.slice(0, 9),
  ];
  save(store);
  return store.paymentVerifications;
}

export function addActivity(
  title: string,
  icon: ActivityItem['icon'] = 'mic'
): ActivityItem {
  const store = load();
  const item: ActivityItem = {
    id: `act-${Date.now()}`,
    title,
    timeLabel: 'Just now',
    icon,
  };
  store.activities = [item, ...store.activities.slice(0, 9)];
  save(store);
  return item;
}

export function removeReminderByQuery(query: string): Reminder | null {
  const store = load();
  const lower = query.toLowerCase();
  const idx = store.reminders.findIndex((r) =>
    r.text.toLowerCase().includes(lower)
  );
  if (idx === -1 && store.reminders.length === 0) return null;
  const targetIdx = idx === -1 ? 0 : idx;
  const removed = store.reminders[targetIdx];
  store.reminders = store.reminders.filter((_, i) => i !== targetIdx);
  store.activities = [
    {
      id: `act-${Date.now()}`,
      title: `Removed reminder: ${removed.text}`,
      timeLabel: 'Just now',
      icon: 'check',
    },
    ...store.activities.slice(0, 9),
  ];
  save(store);
  return removed;
}

export function getAdminUser(): AdminUser {
  return load().admin;
}

export function updateAdminName(name: string): AdminUser {
  const store = load();
  store.admin = {
    ...store.admin,
    name: name.trim() || 'Shan Ali',
  };
  save(store);
  return store.admin;
}

export async function sha256(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function loginAdmin(
  email: string,
  password: string
): Promise<boolean> {
  if (!email || !password) return false;
  const store = load();
  const emailMatches =
    email.trim().toLowerCase() === store.admin.email.toLowerCase();
  if (!emailMatches) return false;
  const digest = await sha256(password);
  return digest === store.admin.passwordSha256;
}

export async function changeAdminPassword(
  oldPw: string,
  newPw: string
): Promise<boolean> {
  if (!oldPw || !newPw) return false;
  const store = load();
  const oldDigest = await sha256(oldPw);
  if (oldDigest !== store.admin.passwordSha256) return false;
  store.admin.passwordSha256 = await sha256(newPw);
  save(store);
  return true;
}

export function isAdminSessionActive(): boolean {
  return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
}

export function setAdminSessionActive(active: boolean): void {
  if (active) {
    sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
  } else {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
  }
}
