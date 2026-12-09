/**
 * Weather risk from Open-Meteo (free, no key; spec 02 §3). Never throws: every failure becomes
 * `{ available: false, note }` so the agents can carry on. Results are cached for 30 minutes per
 * city + date. Forecasts cover about 16 days; later dates return `available: false` without a call.
 */
import "server-only";
import { addDays, format, parseISO } from "date-fns";
import type { Risk, VenueType } from "@/lib/contracts";
import { todayIST } from "@/lib/engine/util";
import { fetchJson } from "./http";

export const FORECAST_DAYS = 16;
export const RAIN_THRESHOLD = 40;
export const HEAT_THRESHOLD = 38;
const TTL_MS = 30 * 60_000;

export type WeatherRisk =
  | {
      available: true;
      city: string;
      /** place Open-Meteo matched, e.g. "Hyderabad, Telangana, India" */
      place: string;
      date: string;
      precipitationProbabilityMax: number | null;
      temperatureMax: number | null;
      temperatureMin: number | null;
      summary: string;
      /** present when rain ≥ 40 % or max ≥ 38 °C at an outdoor or mixed venue */
      risk?: Risk;
      source: "Open-Meteo";
    }
  | { available: false; note: string };

type GeoResponse = { results?: { name: string; latitude: number; longitude: number; admin1?: string; country?: string }[] };
type ForecastResponse = {
  daily?: {
    time?: string[];
    precipitation_probability_max?: (number | null)[];
    temperature_2m_max?: (number | null)[];
    temperature_2m_min?: (number | null)[];
  };
};

const cache = new Map<string, { at: number; value: WeatherRisk }>();

export function clearWeatherCache() {
  cache.clear();
}

export async function getWeatherRisk(
  city: string,
  date: string,
  opts: { venueType?: VenueType; today?: string; signal?: AbortSignal } = {},
): Promise<WeatherRisk> {
  const name = city.trim();
  if (!name) return { available: false, note: "No city given, so no weather forecast." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { available: false, note: "No valid event date for a forecast." };

  const today = opts.today ?? todayIST();
  const last = format(addDays(parseISO(today), FORECAST_DAYS - 1), "yyyy-MM-dd");
  if (date < today) return { available: false, note: `The event date ${date} has passed; no forecast.` };
  if (date > last) {
    return { available: false, note: `Forecasts reach ${FORECAST_DAYS} days ahead (until ${last}); check the weather again closer to ${date}.` };
  }

  const key = `${name.toLowerCase()}|${date}|${opts.venueType ?? "any"}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;

  let value: WeatherRisk;
  try {
    value = await lookup(name, date, opts.venueType, opts.signal);
  } catch (err) {
    console.warn("[weather] Open-Meteo unavailable:", err instanceof Error ? err.message : err);
    return { available: false, note: "The weather service did not answer; weather risk not checked." };
  }
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function lookup(city: string, date: string, venueType: VenueType | undefined, signal?: AbortSignal): Promise<WeatherRisk> {
  const geo = await fetchJson<GeoResponse>(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`,
    { signal },
  );
  const g = geo.results?.[0];
  if (!g) return { available: false, note: `Could not find "${city}" for a weather forecast.` };

  const fc = await fetchJson<ForecastResponse>(
    `https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}` +
      `&daily=precipitation_probability_max,temperature_2m_max,temperature_2m_min&timezone=auto&start_date=${date}&end_date=${date}`,
    { signal },
  );
  const i = fc.daily?.time?.indexOf(date) ?? -1;
  if (i < 0) return { available: false, note: `No forecast for ${date} yet.` };

  const rain = num(fc.daily?.precipitation_probability_max?.[i]);
  const tMax = num(fc.daily?.temperature_2m_max?.[i]);
  const tMin = num(fc.daily?.temperature_2m_min?.[i]);
  const place = [g.name, g.admin1, g.country].filter(Boolean).join(", ");
  const summary = `${place}, ${date}: ${rain === null ? "rain chance unknown" : `${rain}% chance of rain`}, ${tMin ?? "?"}–${tMax ?? "?"} °C (Open-Meteo forecast).`;

  return {
    available: true,
    city,
    place,
    date,
    precipitationProbabilityMax: rain,
    temperatureMax: tMax,
    temperatureMin: tMin,
    summary,
    ...(venueType === "indoor" ? {} : riskFor(rain, tMax, date, g.name)),
    source: "Open-Meteo",
  };
}

const num = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);

/** A Risk when rain ≥ 40 % or max ≥ 38 °C. Exported for tests. */
export function riskFor(rain: number | null, tMax: number | null, date: string, place: string): { risk?: Risk } {
  const wet = rain !== null && rain >= RAIN_THRESHOLD;
  const hot = tMax !== null && tMax >= HEAT_THRESHOLD;
  if (!wet && !hot) return {};
  const parts: string[] = [];
  const fixes: string[] = [];
  let severity = 1;
  let likelihood = 1;
  if (wet) {
    parts.push(`${rain}% chance of rain`);
    fixes.push("book a covered area or tent for the main stage and seating, protect cables and electricals, and keep an indoor fallback");
    severity = Math.max(severity, rain! >= 70 ? 4 : 3);
    likelihood = Math.max(likelihood, Math.min(5, Math.ceil(rain! / 20)));
  }
  if (hot) {
    parts.push(`up to ${tMax} °C`);
    fixes.push("add shade and water points, avoid outdoor activities 12:00–16:00, and brief first aid on heat illness");
    severity = Math.max(severity, tMax! >= 42 ? 5 : 4);
    likelihood = Math.max(likelihood, 4);
  }
  return {
    risk: {
      id: `weather-${date}`,
      title: `Weather on ${date} in ${place}: ${parts.join(" and ")}`,
      category: "weather",
      severity,
      likelihood,
      mitigation: `${fixes.join("; ")}. (Open-Meteo forecast; check again a day before.)`.replace(/^./, (c) => c.toUpperCase()),
      source: "weather",
    },
  };
}
