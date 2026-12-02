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
  lifetime?: boolean;
  passwordHash?: string;
  tasksDone: number;
  streakDays: number;
  referralsCount: number;
  status: DemoUserStatus;
  joinedAt: string;
}

export interface LifetimeGrant {
  id: string;
  email: string;
  passwordHash: string;
  grantedAt: string;
  grantedBy: string;
}

export interface TrialState {
  freeCommandsUsed: number;
  trialStartedAt: string | null;
  trialDaysExtra: number;
  loggedIn: boolean;
}

export type TrialStatusState =
  | 'guest'
  | 'trial'
  | 'expired'
  | 'lifetime'
  | 'paid';

export interface TrialStatus {
  state: TrialStatusState;
  daysLeft: number;
  freeCommandsLeft: number;
}

export interface AnalyticsReport {
  totalUsers: number;
  newUsersThisMonth: number;
  monthlyUsage: { month: string; tasks: number }[];
  plansDistribution: { planId: string; planName: string; count: number }[];
  purchases: {
    total: number;
    approved: number;
    totalAmount: number;
    byPlan: { planId: string; planName: string; count: number; amount: number }[];
    byMonth: { month: string; count: number; amount: number }[];
  };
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
  purchasable?: boolean;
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
  referredBy?: string;
  credits: number;
  invitedCount: number;
  invites: ReferralInvite[];
  rewards: string[];
  trialDaysBonus: number;
  voiceMinutesBonus: number;
}

export type ClaimReferralResult =
  | { ok: true; code: string }
  | { ok: false; reason: 'none' | 'own-code' | 'already-claimed' };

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
  createdAt?: string;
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

export type AssistantMode =
  | 'default'
  | 'shopkeeper'
  | 'student'
  | 'driver'
  | 'simple';

export interface AppSettings {
  wakeName: string;
  language: string;
  voice: 'male' | 'female';
  voiceModel: string;
  geminiApiKey: string;
  slowMode: boolean;
  morningBriefingTime: string;
  googleClientId?: string;
  setupDone: boolean;
  setupStep: number;
  mode: AssistantMode;
}

export interface HelloShanStore {
  seeded: boolean;
  admin: AdminUser;
  users: DemoUser[];
  currentUserId: string;
  lifetimeGrants: LifetimeGrant[];
  trial: TrialState;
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

export const FREE_COMMANDS_LIMIT = 5;
export const TRIAL_DAYS_LIMIT = 14;

const STORAGE_KEY = 'hello_shan_store_v1';
const ADMIN_SESSION_KEY = 'hello_shan_admin_session';
export const STORE_UPDATED_EVENT = 'hello-shan-store-updated';

const LOCKED_DISABLED_REASONS: Record<string, string> = {
  stripe: 'Does not onboard Pakistan businesses',
  paypal: 'Not available for Pakistan merchants',
  razorpay: 'Needs an Indian entity + Indian bank account',
};

const MS_PER_DAY = 86_400_000;

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function parseIsoDateUtcMs(isoDate: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function diffDaysIso(fromIso: string, toIso: string): number {
  const fromMs = parseIsoDateUtcMs(fromIso);
  const toMs = parseIsoDateUtcMs(toIso);
  if (fromMs === null || toMs === null) return 0;
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

function extractInboundRefCode(hashOrUrl: string): string | null {
  const input = hashOrUrl.trim();
  if (!input) return null;
  const hashIdx = input.indexOf('#');
  const target = hashIdx >= 0 ? input.slice(hashIdx + 1) : input;
  const queryIdx = target.indexOf('?');
  if (queryIdx >= 0) {
    const ref = new URLSearchParams(target.slice(queryIdx + 1)).get('ref')?.trim();
    if (ref) return ref;
  }
  if (hashIdx >= 0) {
    const beforeHash = input.slice(0, hashIdx);
    const preQueryIdx = beforeHash.indexOf('?');
    if (preQueryIdx >= 0) {
      const ref = new URLSearchParams(beforeHash.slice(preQueryIdx + 1)).get('ref')?.trim();
      if (ref) return ref;
    }
  }
  return null;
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
    currentUserId: 'u2',
    lifetimeGrants: [],
    trial: {
      freeCommandsUsed: 0,
      trialStartedAt: null,
      trialDaysExtra: 0,
      loggedIn: false,
    },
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
        purchasable: true,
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
        purchasable: true,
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
        purchasable: true,
        providerProductIds: {
          safepay: 'plan_sf_premium_999',
          paddle: 'pri_01shan_premium',
          lemon_squeezy: 'var_ls_premium',
        },
      },
      {
        id: 'lifetime',
        name: 'Lifetime Free',
        pricePkr: 0,
        interval: 'month',
        badge: 'Admin Grant',
        description: 'Lifetime free access granted directly by the admin.',
        features: [
          'Full voice assistant access for life',
          'No subscription or payment needed',
          'Granted individually by admin',
        ],
        trialDays: 0,
        purchasable: false,
        providerProductIds: {},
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
        createdAt: '2026-12-02T04:10:00Z',
      },
      {
        id: 'act-2',
        title: 'Completed evening walk goal',
        timeLabel: '2h ago',
        icon: 'check',
        createdAt: '2026-12-02T02:10:00Z',
      },
      {
        id: 'act-3',
        title: 'Switched voice language to Urdu',
        timeLabel: 'Yesterday',
        icon: 'mic',
        createdAt: '2026-12-01T12:00:00Z',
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
      voiceModel: '',
      geminiApiKey: '',
      slowMode: false,
      morningBriefingTime: '08:00',
      googleClientId: '',
      setupDone: false,
      setupStep: 0,
      mode: 'default',
    },
  };
}

const VALID_MODES: readonly AssistantMode[] = [
  'default',
  'shopkeeper',
  'student',
  'driver',
  'simple',
];

function sanitizeMode(raw: unknown, fallback: AssistantMode = 'default'): AssistantMode {
  if (typeof raw === 'string' && (VALID_MODES as readonly string[]).includes(raw)) {
    return raw as AssistantMode;
  }
  return fallback;
}

function sanitizeSetupStep(raw: unknown, fallback = 0): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(0, Math.min(5, Math.floor(raw)));
}

const MAX_WAKE_NAME_LENGTH = 40;

function sanitizeWakeName(raw: unknown, fallback = 'Hello Shan'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().slice(0, MAX_WAKE_NAME_LENGTH).trim();
  return trimmed || fallback;
}

function normalizeStore(
  parsed: Partial<HelloShanStore>,
  defaults: HelloShanStore
): HelloShanStore {
  const normalizedSettings: AppSettings = {
    wakeName: sanitizeWakeName(
      parsed.settings?.wakeName,
      defaults.settings.wakeName
    ),
    language: parsed.settings?.language || defaults.settings.language,
    voice: parsed.settings?.voice === 'female' ? 'female' : 'male',
    voiceModel:
      typeof parsed.settings?.voiceModel === 'string'
        ? parsed.settings.voiceModel
        : '',
    geminiApiKey: parsed.settings?.geminiApiKey ?? '',
    slowMode: Boolean(parsed.settings?.slowMode),
    morningBriefingTime:
      parsed.settings?.morningBriefingTime ||
      defaults.settings.morningBriefingTime,
    googleClientId:
      typeof parsed.settings?.googleClientId === 'string'
        ? parsed.settings.googleClientId.trim()
        : defaults.settings.googleClientId ?? '',
    setupDone: Boolean(parsed.settings?.setupDone),
    setupStep: sanitizeSetupStep(
      parsed.settings?.setupStep,
      defaults.settings.setupStep
    ),
    mode: sanitizeMode(parsed.settings?.mode, defaults.settings.mode),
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

  const parsedPlans: Plan[] = Array.isArray(parsed.plans)
    ? parsed.plans.map((p) => {
        const def = defaults.plans.find((dp) => dp.id === p.id);
        return {
          ...p,
          trialDays:
            typeof p.trialDays === 'number' ? p.trialDays : def?.trialDays ?? 0,
          purchasable:
            p.id === 'lifetime'
              ? false
              : typeof p.purchasable === 'boolean'
                ? p.purchasable
                : def?.purchasable ?? true,
          providerProductIds:
            p.providerProductIds ?? def?.providerProductIds ?? {},
        };
      })
    : defaults.plans;

  const hasLifetimePlan = parsedPlans.some((p) => p.id === 'lifetime');
  const lifetimeDefault = defaults.plans.find((p) => p.id === 'lifetime');
  const normalizedPlans: Plan[] =
    hasLifetimePlan || !lifetimeDefault
      ? parsedPlans
      : [...parsedPlans, lifetimeDefault];

  const normalizedLifetimeGrants: LifetimeGrant[] = Array.isArray(
    parsed.lifetimeGrants
  )
    ? parsed.lifetimeGrants.filter(
        (g): g is LifetimeGrant =>
          Boolean(g && typeof g.email === 'string' && typeof g.passwordHash === 'string')
      )
    : defaults.lifetimeGrants;

  const parsedTrial = parsed.trial as Partial<TrialState> | undefined;
  const normalizedTrial: TrialState = {
    freeCommandsUsed:
      typeof parsedTrial?.freeCommandsUsed === 'number' &&
      parsedTrial.freeCommandsUsed >= 0
        ? parsedTrial.freeCommandsUsed
        : defaults.trial.freeCommandsUsed,
    trialStartedAt:
      typeof parsedTrial?.trialStartedAt === 'string' &&
      parsedTrial.trialStartedAt.trim()
        ? parsedTrial.trialStartedAt.trim()
        : null,
    trialDaysExtra:
      typeof parsedTrial?.trialDaysExtra === 'number' &&
      parsedTrial.trialDaysExtra >= 0
        ? parsedTrial.trialDaysExtra
        : defaults.trial.trialDaysExtra,
    loggedIn: Boolean(parsedTrial?.loggedIn),
  };

  const parsedReferral = parsed.referral as Partial<ReferralRecord> | undefined;
  const referredBy =
    typeof parsedReferral?.referredBy === 'string' &&
    parsedReferral.referredBy.trim()
      ? parsedReferral.referredBy.trim()
      : undefined;
  const normalizedReferral: ReferralRecord = {
    code: parsedReferral?.code || defaults.referral.code,
    ...(referredBy ? { referredBy } : {}),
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
    lifetimeGrants: normalizedLifetimeGrants,
    trial: normalizedTrial,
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

export function notifyStoreUpdated(): void {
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

export function saveSettings(
  next: Omit<AppSettings, 'voiceModel' | 'setupDone' | 'setupStep' | 'mode'> & {
    voiceModel?: string;
    setupDone?: boolean;
    setupStep?: number;
    mode?: AssistantMode;
  }
): AppSettings {
  const store = load();
  const nextMode =
    next.mode !== undefined
      ? sanitizeMode(next.mode, store.settings.mode)
      : store.settings.mode;
  const sanitized: AppSettings = {
    wakeName: sanitizeWakeName(next.wakeName, 'Hello Shan'),
    language: next.language || 'ur-PK',
    voice: next.voice === 'female' ? 'female' : 'male',
    voiceModel: typeof next.voiceModel === 'string' ? next.voiceModel : '',
    geminiApiKey: next.geminiApiKey ?? '',
    slowMode: Boolean(next.slowMode),
    morningBriefingTime: next.morningBriefingTime || '08:00',
    googleClientId:
      typeof next.googleClientId === 'string'
        ? next.googleClientId.trim()
        : store.settings.googleClientId ?? '',
    setupDone:
      typeof next.setupDone === 'boolean'
        ? next.setupDone
        : store.settings.setupDone,
    setupStep:
      typeof next.setupStep === 'number'
        ? sanitizeSetupStep(next.setupStep, store.settings.setupStep)
        : store.settings.setupStep,
    mode: nextMode,
  };
  store.settings = sanitized;
  save(store);
  return sanitized;
}

export function setSetupProgress(step: number, done?: boolean): AppSettings {
  const store = load();
  const nextStep = Math.max(
    store.settings.setupStep,
    sanitizeSetupStep(step, store.settings.setupStep)
  );
  const nextDone = typeof done === 'boolean' ? done : nextStep >= 5;
  store.settings = {
    ...store.settings,
    setupStep: nextStep,
    setupDone: nextDone || store.settings.setupDone,
  };
  save(store);
  return store.settings;
}

export function skipSetupGuide(): AppSettings {
  const store = load();
  store.settings = {
    ...store.settings,
    setupDone: true,
  };
  save(store);
  return store.settings;
}

export function resetSetupGuide(): AppSettings {
  const store = load();
  store.settings = {
    ...store.settings,
    setupDone: false,
    setupStep: 0,
  };
  save(store);
  return store.settings;
}

export function setAssistantMode(mode: AssistantMode): AppSettings {
  const store = load();
  const nextMode = sanitizeMode(mode, 'default');
  store.settings = {
    ...store.settings,
    mode: nextMode,
  };
  save(store);
  return store.settings;
}

export function getCurrentUser(): DemoUser {
  const store = load();
  return (
    store.users.find((u) => u.id === store.currentUserId) ?? store.users[0]
  );
}

export function getCurrentUserPlan(): Plan | undefined {
  const store = load();
  const user =
    store.users.find((u) => u.id === store.currentUserId) ?? store.users[0];
  if (!user) return undefined;
  if (user.lifetime || user.planId === 'lifetime') {
    return store.plans.find((p) => p.id === 'lifetime');
  }
  return store.plans.find((p) => p.id === user.planId);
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
  if (planId === 'free' || planId === 'lifetime') return load().plans;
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
      createdAt: new Date().toISOString(),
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

export function claimInboundReferral(hashOrUrl: string): ClaimReferralResult {
  const code = extractInboundRefCode(hashOrUrl);
  if (!code) {
    return { ok: false, reason: 'none' };
  }

  const store = load();
  if (code.toLowerCase() === store.referral.code.toLowerCase()) {
    return { ok: false, reason: 'own-code' };
  }
  if (store.referral.referredBy) {
    return { ok: false, reason: 'already-claimed' };
  }

  store.referral = {
    ...store.referral,
    referredBy: code,
  };
  save(store);
  return { ok: true, code };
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

  // Open question for the owner: no upper cap is set on trial bonus days per invite/share.
  const nextTrialBonus = isPaidUser
    ? store.referral.trialDaysBonus
    : store.referral.trialDaysBonus + 2;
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
      createdAt: new Date().toISOString(),
    },
    ...store.activities.slice(0, 9),
  ];

  save(store);
  return store.referral;
}

function normalizeStreak(store: HelloShanStore): boolean {
  const today = todayIsoDate();
  let changed = false;

  if (diffDaysIso(store.streak.lastFreezeRefillAt, today) >= 7) {
    if (
      store.streak.freezesAvailable !== 1 ||
      store.streak.lastFreezeRefillAt !== today
    ) {
      store.streak = {
        ...store.streak,
        freezesAvailable: 1,
        lastFreezeRefillAt: today,
      };
      changed = true;
    }
  }

  const gap = diffDaysIso(store.streak.lastActiveDate, today);
  const streakBroken =
    gap > 2 || (gap === 2 && store.streak.freezesAvailable <= 0);
  if (streakBroken && store.streak.currentStreak !== 0) {
    store.streak = {
      ...store.streak,
      currentStreak: 0,
    };
    store.users = store.users.map((u) =>
      u.id === store.currentUserId ? { ...u, streakDays: 0 } : u
    );
    changed = true;
  }

  return changed;
}

export function getStreak(): StreakState {
  const store = load();
  if (normalizeStreak(store)) {
    save(store);
  }
  return store.streak;
}

export function getFamilyLeague(): FamilyMember[] {
  return load().familyLeague;
}

export function recordCompletedVoiceTask(): StreakState {
  const store = load();
  normalizeStreak(store);

  const today = todayIsoDate();
  const gap = diffDaysIso(store.streak.lastActiveDate, today);

  let nextStreak = store.streak.currentStreak;
  let nextFreezes = store.streak.freezesAvailable;

  if (gap <= 0) {
    nextStreak = store.streak.currentStreak;
  } else if (gap === 1) {
    nextStreak = store.streak.currentStreak + 1;
  } else if (gap === 2 && store.streak.freezesAvailable > 0) {
    nextFreezes = store.streak.freezesAvailable - 1;
    nextStreak = store.streak.currentStreak + 1;
  } else {
    nextStreak = 1;
  }

  const nextLongest = Math.max(store.streak.longestStreak, nextStreak);

  store.streak = {
    ...store.streak,
    currentStreak: nextStreak,
    longestStreak: nextLongest,
    freezesAvailable: nextFreezes,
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
  normalizeStreak(store);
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
      createdAt: new Date().toISOString(),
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

export function updateUser(
  userId: string,
  updates: { name?: string; email?: string; planId?: string }
): { ok: boolean; error?: string; users: DemoUser[] } {
  const store = load();
  const target = store.users.find((u) => u.id === userId);
  if (!target) {
    return { ok: false, error: 'User not found.', users: store.users };
  }

  const nextName =
    updates.name !== undefined ? updates.name.trim() : target.name;
  const nextEmail =
    updates.email !== undefined ? updates.email.trim() : target.email;
  const nextPlanId =
    updates.planId !== undefined ? updates.planId.trim() : target.planId;

  if (!nextName) {
    return { ok: false, error: 'Name cannot be empty.', users: store.users };
  }
  if (!isValidEmail(nextEmail)) {
    return {
      ok: false,
      error: 'Please enter a valid email address.',
      users: store.users,
    };
  }

  const duplicate = store.users.some(
    (u) =>
      u.id !== userId && u.email.toLowerCase() === nextEmail.toLowerCase()
  );
  if (duplicate) {
    return {
      ok: false,
      error: 'Another user already has this email.',
      users: store.users,
    };
  }

  store.users = store.users.map((u) =>
    u.id === userId
      ? {
          ...u,
          name: nextName,
          email: nextEmail,
          planId: nextPlanId || u.planId,
          lifetime: nextPlanId === 'lifetime',
        }
      : u
  );
  save(store);
  return { ok: true, users: store.users };
}

export function deleteUser(userId: string): DemoUser[] {
  const store = load();
  store.users = store.users.filter((u) => u.id !== userId);
  if (store.currentUserId === userId) {
    store.currentUserId = store.users[0]?.id ?? '';
  }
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
    createdAt: new Date().toISOString(),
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

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256Sync(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  view.setUint32(paddedLen - 8, hi, false);
  view.setUint32(paddedLen - 4, lo, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((val) => val.toString(16).padStart(8, '0'))
    .join('');
}

export function getLifetimeGrants(): LifetimeGrant[] {
  return load().lifetimeGrants;
}

export function grantLifetimeAccess(
  email: string,
  password: string
): { ok: boolean; error?: string } {
  const cleanEmail = email.trim();
  if (!isValidEmail(cleanEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (typeof password !== 'string' || password.length < 6) {
    return {
      ok: false,
      error: 'Password must be at least 6 characters long.',
    };
  }

  const store = load();
  const lowerEmail = cleanEmail.toLowerCase();
  const duplicate = store.lifetimeGrants.some(
    (g) => g.email.toLowerCase() === lowerEmail
  );
  if (duplicate) {
    return {
      ok: false,
      error: 'This email already has lifetime access.',
    };
  }

  const grant: LifetimeGrant = {
    id: `lt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    email: cleanEmail,
    passwordHash: sha256Sync(password),
    grantedAt: new Date().toISOString(),
    grantedBy: store.admin.email,
  };

  store.lifetimeGrants = [grant, ...store.lifetimeGrants];
  store.users = store.users.map((u) =>
    u.email.toLowerCase() === lowerEmail
      ? { ...u, planId: 'lifetime', lifetime: true }
      : u
  );
  store.activities = [
    {
      id: `act-${Date.now()}`,
      title: `Granted lifetime free access to ${cleanEmail}`,
      timeLabel: 'Just now',
      icon: 'check',
      createdAt: new Date().toISOString(),
    },
    ...store.activities.slice(0, 9),
  ];
  save(store);
  return { ok: true };
}

export function revokeLifetimeAccess(id: string): LifetimeGrant[] {
  const store = load();
  const normalizedId = id.trim();
  const target =
    store.lifetimeGrants.find((g) => g.id === normalizedId) ??
    store.lifetimeGrants.find(
      (g) => g.email.trim().toLowerCase() === normalizedId.toLowerCase()
    );
  store.lifetimeGrants = target
    ? store.lifetimeGrants.filter((g) => g.id !== target.id)
    : store.lifetimeGrants.filter((g) => g.id !== normalizedId);
  if (target) {
    const lowerEmail = target.email.trim().toLowerCase();
    store.users = store.users.map((u) =>
      u.email.trim().toLowerCase() === lowerEmail
        ? {
            ...u,
            lifetime: false,
            planId: 'free',
          }
        : u
    );
  }
  save(store);
  return store.lifetimeGrants;
}

export function startTrialAfterLogin(): void {
  const store = load();
  store.trial = {
    ...store.trial,
    trialStartedAt: store.trial.trialStartedAt || todayIsoDate(),
    loggedIn: true,
  };
  save(store);
}

export function loginUser(
  email: string,
  password: string
): { ok: boolean; error?: string; planId?: string } {
  const cleanEmail = email.trim();
  if (!isValidEmail(cleanEmail) || !password) {
    return { ok: false, error: 'Please enter a valid email and password.' };
  }

  const store = load();
  const lowerEmail = cleanEmail.toLowerCase();
  const grant = store.lifetimeGrants.find(
    (g) => g.email.toLowerCase() === lowerEmail
  );

  if (grant) {
    const digest = sha256Sync(password);
    if (digest !== grant.passwordHash) {
      return { ok: false, error: 'Wrong email or password.' };
    }

    const existing = store.users.find(
      (u) => u.email.toLowerCase() === lowerEmail
    );
    if (existing) {
      if (existing.status === 'suspended') {
        return {
          ok: false,
          error: 'This account is suspended. Please contact support.',
        };
      }
      store.users = store.users.map((u) =>
        u.id === existing.id ? { ...u, planId: 'lifetime', lifetime: true } : u
      );
      store.currentUserId = existing.id;
    } else {
      const newUser: DemoUser = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanEmail.split('@')[0] || 'Lifetime User',
        email: grant.email,
        role: 'user',
        planId: 'lifetime',
        lifetime: true,
        tasksDone: 0,
        streakDays: 0,
        referralsCount: 0,
        status: 'active',
        joinedAt: todayIsoDate(),
      };
      store.users = [...store.users, newUser];
      store.currentUserId = newUser.id;
    }

    store.trial = {
      ...store.trial,
      loggedIn: true,
    };
    save(store);
    return { ok: true, planId: 'lifetime' };
  }

  if (password.length < 6) {
    return {
      ok: false,
      error: 'Password must be at least 6 characters long.',
    };
  }

  const existing = store.users.find(
    (u) => u.email.toLowerCase() === lowerEmail
  );
  const digest = sha256Sync(password);

  let activePlanId = 'free';
  if (existing) {
    if (existing.status === 'suspended') {
      return {
        ok: false,
        error: 'This account is suspended. Please contact support.',
      };
    }
    if (existing.passwordHash && existing.passwordHash !== digest) {
      return { ok: false, error: 'Wrong email or password.' };
    }
    if (!existing.passwordHash) {
      store.users = store.users.map((u) =>
        u.id === existing.id ? { ...u, passwordHash: digest } : u
      );
    }
    store.currentUserId = existing.id;
    activePlanId = existing.planId;
  } else {
    const newUser: DemoUser = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanEmail.split('@')[0] || 'User',
      email: cleanEmail,
      role: 'user',
      planId: 'free',
      passwordHash: digest,
      tasksDone: 0,
      streakDays: 0,
      referralsCount: 0,
      status: 'active',
      joinedAt: todayIsoDate(),
    };
    store.users = [...store.users, newUser];
    store.currentUserId = newUser.id;
  }

  store.trial = {
    ...store.trial,
    trialStartedAt: store.trial.trialStartedAt || todayIsoDate(),
    loggedIn: true,
  };
  save(store);
  return { ok: true, planId: activePlanId };
}

export function loginWithGoogle(
  email: string,
  name?: string
): { ok: boolean; error?: string; planId?: string } {
  const cleanEmail = email.trim();
  if (!isValidEmail(cleanEmail)) {
    return {
      ok: false,
      error: 'Google account did not return a valid email address.',
    };
  }

  const store = load();
  const lowerEmail = cleanEmail.toLowerCase();
  const grant = store.lifetimeGrants.find(
    (g) => g.email.toLowerCase() === lowerEmail
  );
  const existing = store.users.find(
    (u) => u.email.toLowerCase() === lowerEmail
  );

  if (existing?.status === 'suspended') {
    return {
      ok: false,
      error: 'This account is suspended. Please contact support.',
    };
  }

  const isLifetime = Boolean(grant || existing?.lifetime);
  let activePlanId = isLifetime ? 'lifetime' : existing?.planId ?? 'free';

  if (existing) {
    store.users = store.users.map((u) =>
      u.id === existing.id
        ? {
            ...u,
            name: name?.trim() || u.name,
            ...(isLifetime ? { planId: 'lifetime', lifetime: true } : {}),
          }
        : u
    );
    store.currentUserId = existing.id;
  } else {
    const newUser: DemoUser = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name?.trim() || cleanEmail.split('@')[0] || 'Google User',
      email: cleanEmail,
      role: 'user',
      planId: activePlanId,
      ...(isLifetime ? { lifetime: true } : {}),
      tasksDone: 0,
      streakDays: 0,
      referralsCount: 0,
      status: 'active',
      joinedAt: todayIsoDate(),
    };
    store.users = [...store.users, newUser];
    store.currentUserId = newUser.id;
  }

  store.trial = {
    ...store.trial,
    trialStartedAt: isLifetime
      ? store.trial.trialStartedAt
      : store.trial.trialStartedAt || todayIsoDate(),
    loggedIn: true,
  };
  save(store);
  return { ok: true, planId: activePlanId };
}

export function logoutUser(): void {
  const store = load();
  store.trial = {
    ...store.trial,
    loggedIn: false,
  };
  const guestFallback =
    store.users.find((u) => u.id === 'u2' && !u.lifetime) ??
    store.users.find((u) => u.planId === 'free' && !u.lifetime) ??
    store.users[0];
  if (guestFallback) {
    store.currentUserId = guestFallback.id;
  }
  save(store);
}

export function getFreeCommandsLeft(): number {
  const store = load();
  return Math.max(0, FREE_COMMANDS_LIMIT - store.trial.freeCommandsUsed);
}

function computeTrialStatus(store: HelloShanStore): TrialStatus {
  const user =
    store.users.find((u) => u.id === store.currentUserId) ?? store.users[0];
  const plan = user
    ? user.lifetime || user.planId === 'lifetime'
      ? store.plans.find((p) => p.id === 'lifetime')
      : store.plans.find((p) => p.id === user.planId)
    : undefined;
  const freeCommandsLeft = Math.max(
    0,
    FREE_COMMANDS_LIMIT - store.trial.freeCommandsUsed
  );

  if (user?.lifetime || plan?.id === 'lifetime') {
    return { state: 'lifetime', daysLeft: 0, freeCommandsLeft };
  }
  if (plan && plan.pricePkr > 0) {
    return { state: 'paid', daysLeft: 0, freeCommandsLeft };
  }
  if (store.trial.loggedIn) {
    if (!store.trial.trialStartedAt) {
      return { state: 'expired', daysLeft: 0, freeCommandsLeft };
    }
    const totalDays = TRIAL_DAYS_LIMIT + store.trial.trialDaysExtra;
    const elapsed = Math.max(
      0,
      diffDaysIso(store.trial.trialStartedAt, todayIsoDate())
    );
    const daysLeft = Math.max(0, totalDays - elapsed);
    if (daysLeft > 0) {
      return { state: 'trial', daysLeft, freeCommandsLeft };
    }
    return { state: 'expired', daysLeft: 0, freeCommandsLeft };
  }

  return { state: 'guest', daysLeft: 0, freeCommandsLeft };
}

export function getTrialStatus(): TrialStatus {
  return computeTrialStatus(load());
}

export function recordFreeCommand(): {
  allowed: boolean;
  commandsLeft: number;
} {
  const store = load();
  const status = computeTrialStatus(store);

  if (
    status.state === 'lifetime' ||
    status.state === 'paid' ||
    status.state === 'trial'
  ) {
    return { allowed: true, commandsLeft: status.freeCommandsLeft };
  }
  if (status.state === 'expired') {
    return { allowed: false, commandsLeft: 0 };
  }

  if (store.trial.freeCommandsUsed < FREE_COMMANDS_LIMIT) {
    store.trial = {
      ...store.trial,
      freeCommandsUsed: store.trial.freeCommandsUsed + 1,
    };
    save(store);
    return {
      allowed: true,
      commandsLeft: Math.max(
        0,
        FREE_COMMANDS_LIMIT - store.trial.freeCommandsUsed
      ),
    };
  }

  return { allowed: false, commandsLeft: 0 };
}

export function recordApkShare(): { extraDays: number } {
  const store = load();
  // Open question for the owner: no upper cap is set on +2 days per APK share.
  const nextExtra = store.trial.trialDaysExtra + 2;
  store.trial = {
    ...store.trial,
    trialDaysExtra: nextExtra,
  };
  store.activities = [
    {
      id: `act-${Date.now()}`,
      title: `APK shared (+2 extra days, total +${nextExtra}d)`,
      timeLabel: 'Just now',
      icon: 'wallet',
      createdAt: new Date().toISOString(),
    },
    ...store.activities.slice(0, 9),
  ];
  save(store);
  return { extraDays: nextExtra };
}

export function getAnalytics(): AnalyticsReport {
  const store = load();
  const currentMonth = todayIsoDate().slice(0, 7);

  const totalUsers = store.users.length;
  const newUsersThisMonth = store.users.filter(
    (u) => typeof u.joinedAt === 'string' && u.joinedAt.slice(0, 7) === currentMonth
  ).length;

  const usageByMonth = new Map<string, number>();
  for (const act of store.activities) {
    const rawDate = act.createdAt ?? '';
    const month = /^\d{4}-\d{2}/.test(rawDate)
      ? rawDate.slice(0, 7)
      : currentMonth;
    usageByMonth.set(month, (usageByMonth.get(month) ?? 0) + 1);
  }
  const monthlyUsage = Array.from(usageByMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, tasks]) => ({ month, tasks }));

  const planCounts = new Map<string, number>();
  for (const u of store.users) {
    const effectivePlanId = u.lifetime ? 'lifetime' : u.planId;
    planCounts.set(effectivePlanId, (planCounts.get(effectivePlanId) ?? 0) + 1);
  }
  const plansDistribution: AnalyticsReport['plansDistribution'] = [];
  const seenPlanIds = new Set<string>();
  for (const p of store.plans) {
    seenPlanIds.add(p.id);
    plansDistribution.push({
      planId: p.id,
      planName: p.name,
      count: planCounts.get(p.id) ?? 0,
    });
  }
  for (const [planId, count] of planCounts.entries()) {
    if (!seenPlanIds.has(planId)) {
      plansDistribution.push({ planId, planName: planId, count });
    }
  }

  const approvedList = store.paymentVerifications.filter(
    (v) => v.status === 'approved'
  );
  const totalAmount = approvedList.reduce(
    (sum, v) => sum + (Number(v.amount) || 0),
    0
  );

  const byPlanMap = new Map<
    string,
    { planId: string; planName: string; count: number; amount: number }
  >();
  const byMonthMap = new Map<
    string,
    { month: string; count: number; amount: number }
  >();

  for (const v of approvedList) {
    const planObj = store.plans.find((p) => p.id === v.planId);
    const planName = v.planName || planObj?.name || v.planId;
    const amt = Number(v.amount) || 0;

    const prevPlan = byPlanMap.get(v.planId);
    if (prevPlan) {
      prevPlan.count += 1;
      prevPlan.amount += amt;
    } else {
      byPlanMap.set(v.planId, {
        planId: v.planId,
        planName,
        count: 1,
        amount: amt,
      });
    }

    const rawDate = v.submittedAt || v.timestamp || '';
    const month = /^\d{4}-\d{2}/.test(rawDate)
      ? rawDate.slice(0, 7)
      : currentMonth;
    const prevMonth = byMonthMap.get(month);
    if (prevMonth) {
      prevMonth.count += 1;
      prevMonth.amount += amt;
    } else {
      byMonthMap.set(month, { month, count: 1, amount: amt });
    }
  }

  return {
    totalUsers,
    newUsersThisMonth,
    monthlyUsage,
    plansDistribution,
    purchases: {
      total: store.paymentVerifications.length,
      approved: approvedList.length,
      totalAmount,
      byPlan: Array.from(byPlanMap.values()),
      byMonth: Array.from(byMonthMap.values()).sort((a, b) =>
        a.month.localeCompare(b.month)
      ),
    },
  };
}
