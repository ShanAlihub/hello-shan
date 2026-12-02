import { getMemoryCard } from './memory';
import { isOnline } from './offline';
import { getReminders, getStreak, type AppSettings } from './store';

export interface CachedWeather {
  city: string;
  temperatureC: number;
  weatherCode: number;
  description: string;
  fetchedAt: string;
}

export interface WeatherLookupResult {
  weather: CachedWeather | null;
  isCached: boolean;
}

export interface DailyBriefResult {
  spoken: string;
  weather: CachedWeather | null;
  isWeatherCached: boolean;
}

const WEATHER_CACHE_KEY = 'hello_shan_weather_cache_v1';

const KNOWN_CITIES: Record<string, { lat: number; lon: number; label: string }> = {
  lahore: { lat: 31.5497, lon: 74.3436, label: 'Lahore' },
  karachi: { lat: 24.8607, lon: 67.0011, label: 'Karachi' },
  islamabad: { lat: 33.6844, lon: 73.0479, label: 'Islamabad' },
  rawalpindi: { lat: 33.5651, lon: 73.0169, label: 'Rawalpindi' },
  faisalabad: { lat: 31.4504, lon: 73.135, label: 'Faisalabad' },
  multan: { lat: 30.1575, lon: 71.5249, label: 'Multan' },
  peshawar: { lat: 34.0151, lon: 71.5249, label: 'Peshawar' },
  quetta: { lat: 30.1798, lon: 66.975, label: 'Quetta' },
  sialkot: { lat: 32.4945, lon: 74.5229, label: 'Sialkot' },
  gujranwala: { lat: 32.1877, lon: 74.1945, label: 'Gujranwala' },
  hyderabad: { lat: 25.396, lon: 68.3578, label: 'Hyderabad' },
  london: { lat: 51.5072, lon: -0.1276, label: 'London' },
  dubai: { lat: 25.2048, lon: 55.2708, label: 'Dubai' },
  riyadh: { lat: 24.7136, lon: 46.6753, label: 'Riyadh' },
};

function describeWmoCode(code: number): string {
  if (code === 0) return 'clear sky';
  if (code <= 2) return 'partly cloudy';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'foggy';
  if (code >= 51 && code <= 57) return 'light drizzle';
  if (code >= 61 && code <= 67) return 'rain';
  if (code >= 71 && code <= 77) return 'snow';
  if (code >= 80 && code <= 82) return 'rain showers';
  if (code >= 95) return 'thunderstorm';
  return 'fair weather';
}

export function getCachedWeather(): CachedWeather | null {
  if (typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(WEATHER_CACHE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CachedWeather>;
    if (
      typeof parsed.temperatureC === 'number' &&
      typeof parsed.city === 'string' &&
      typeof parsed.fetchedAt === 'string'
    ) {
      return {
        city: parsed.city,
        temperatureC: parsed.temperatureC,
        weatherCode: typeof parsed.weatherCode === 'number' ? parsed.weatherCode : 0,
        description:
          typeof parsed.description === 'string' && parsed.description
            ? parsed.description
            : describeWmoCode(Number(parsed.weatherCode) || 0),
        fetchedAt: parsed.fetchedAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCachedWeather(weather: CachedWeather): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(weather));
}

export function clearCachedWeather(): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(WEATHER_CACHE_KEY);
}

async function resolveCityCoords(
  cityName: string
): Promise<{ lat: number; lon: number; label: string }> {
  const clean = cityName.trim();
  const known = KNOWN_CITIES[clean.toLowerCase()];
  if (known) return known;

  if (clean && typeof fetch === 'function') {
    const controller = new AbortController();
    const timer =
      typeof setTimeout === 'function'
        ? setTimeout(() => controller.abort(), 3000)
        : undefined;
    try {
      const res = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=1&language=en&format=json`,
        { signal: controller.signal }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{ latitude: number; longitude: number; name?: string }>;
        };
        const hit = data.results?.[0];
        if (
          hit &&
          typeof hit.latitude === 'number' &&
          typeof hit.longitude === 'number'
        ) {
          return {
            lat: hit.latitude,
            lon: hit.longitude,
            label: hit.name || clean,
          };
        }
      }
    } catch {
      // Fall back to default coordinates
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  return KNOWN_CITIES.lahore;
}

/**
 * Fetches live weather from Open-Meteo (keyless) when online.
 * When offline or if the fetch fails, falls back to the last cached forecast
 * and marks `isCached: true` so the caller never pretends it is live.
 */
export async function fetchWeatherWithCache(
  cityInput?: string,
  onlineOverride?: boolean
): Promise<WeatherLookupResult> {
  const cached = getCachedWeather();
  const online = isOnline(onlineOverride);

  if (!online || typeof fetch !== 'function') {
    return { weather: cached, isCached: true };
  }

  const cityName = cityInput?.trim() || cached?.city || 'Lahore';
  const controller = new AbortController();
  const timer =
    typeof setTimeout === 'function'
      ? setTimeout(() => controller.abort(), 3500)
      : undefined;

  try {
    const coords = await resolveCityCoords(cityName);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,weather_code&timezone=auto`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      return { weather: cached, isCached: true };
    }
    const data = (await res.json()) as {
      current?: { temperature_2m?: number; weather_code?: number };
    };
    const temp = data.current?.temperature_2m;
    const code = data.current?.weather_code ?? 0;
    if (typeof temp !== 'number' || !Number.isFinite(temp)) {
      return { weather: cached, isCached: true };
    }

    const fresh: CachedWeather = {
      city: coords.label,
      temperatureC: Math.round(temp),
      weatherCode: code,
      description: describeWmoCode(code),
      fetchedAt: new Date().toISOString(),
    };
    saveCachedWeather(fresh);
    return { weather: fresh, isCached: false };
  } catch {
    return { weather: cached, isCached: true };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export async function buildDailyBrief(params: {
  settings: AppSettings;
  online?: boolean;
}): Promise<DailyBriefResult> {
  const memoryCard = getMemoryCard();
  const reminders = getReminders().filter((r) => !r.done);
  const streak = getStreak();
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  const dateStr = now.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const { weather, isCached } = await fetchWeatherWithCache(
    memoryCard.city || 'Lahore',
    params.online
  );

  const langCode = (params.settings.language || '').trim().toLowerCase();
  const isEn = langCode === 'en' || langCode.startsWith('en-');
  const namePart = memoryCard.name ? ` ${memoryCard.name}` : '';
  const limit = params.settings.slowMode || params.settings.mode === 'simple' ? 1 : 3;
  const topReminders = reminders
    .slice(0, limit)
    .map((r) => `${r.text} (${r.timeLabel})`)
    .join('; ');

  if (isEn) {
    const greeting = `Good day${namePart}! It is ${timeStr} on ${dateStr}.`;
    const reminderLine =
      reminders.length > 0
        ? `You have ${reminders.length} pending reminders: ${topReminders}.`
        : 'You have no pending reminders today.';
    const streakLine = `Your streak is ${streak.currentStreak} days, with ${streak.tasksToday} tasks done today.`;
    const routineLine = memoryCard.routine
      ? `Saved routine: ${memoryCard.routine}.`
      : '';
    const weatherLine = weather
      ? isCached
        ? `Weather (${weather.city}): ${weather.temperatureC}°C, ${weather.description} (this is a cached forecast from earlier, not live).`
        : `Live weather in ${weather.city}: ${weather.temperatureC}°C, ${weather.description}.`
      : 'Weather is unavailable offline and no cached forecast is saved yet.';

    return {
      spoken: [greeting, reminderLine, streakLine, routineLine, weatherLine]
        .filter(Boolean)
        .join(' '),
      weather,
      isWeatherCached: isCached,
    };
  }

  // Urdu / Roman Urdu default
  const greeting = `Assalam o Alaikum${namePart}! Abhi ${timeStr} aur tareekh ${dateStr} hai.`;
  const reminderLine =
    reminders.length > 0
      ? `Aaj ke ${reminders.length} pending reminders hain: ${topReminders}.`
      : 'Aaj koi pending reminder ya alarm baqi nahi hai.';
  const streakLine = `Aap ki streak ${streak.currentStreak} din ki hai, aur aaj ${streak.tasksToday} kaam mukammal hue.`;
  const routineLine = memoryCard.routine
    ? `Aap ki saved routine: ${memoryCard.routine}.`
    : '';
  const weatherLine = weather
    ? isCached
      ? `${weather.city} ka mausam ${weather.temperatureC}°C (${weather.description}) hai — yeh kal ki forecast hai (cached, live nahi).`
      : `${weather.city} ka live mausam ${weather.temperatureC}°C, ${weather.description} hai.`
    : 'Abhi internet nahi hai aur koi cached mausam forecast save nahi hai.';

  return {
    spoken: [greeting, reminderLine, streakLine, routineLine, weatherLine]
      .filter(Boolean)
      .join(' '),
    weather,
    isWeatherCached: isCached,
  };
}
