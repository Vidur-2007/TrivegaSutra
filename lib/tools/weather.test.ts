// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RiskSchema } from "@/lib/contracts";
import { clearWeatherCache, getWeatherRisk, riskFor } from "./weather";
import { fetchJson } from "./http";

const TODAY = "2026-12-09";
const geo = { results: [{ name: "Hyderabad", latitude: 17.38, longitude: 78.46, admin1: "Telangana", country: "India" }] };
const forecast = (rain: number | null, tMax: number, date = "2026-12-20") => ({
  daily: { time: [date], precipitation_probability_max: [rain], temperature_2m_max: [tMax], temperature_2m_min: [19] },
});

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  clearWeatherCache();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getWeatherRisk", () => {
  it("geocodes, fetches the forecast for the date and raises a rain risk at ≥ 40 %", async () => {
    fetchMock.mockResolvedValueOnce(ok(geo)).mockResolvedValueOnce(ok(forecast(65, 31)));
    const w = await getWeatherRisk("Hyderabad", "2026-12-20", { venueType: "outdoor", today: TODAY });
    expect(w.available).toBe(true);
    if (!w.available) return;
    expect(w.summary).toBe("Hyderabad, Telangana, India, 2026-12-20: 65% chance of rain, 19–31 °C (Open-Meteo forecast).");
    expect(w.risk).toMatchObject({ id: "weather-2026-12-20", category: "weather", source: "weather", severity: 3, likelihood: 4 });
    expect(RiskSchema.safeParse(w.risk).success).toBe(true);
    const urls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(urls[0]).toContain("geocoding-api.open-meteo.com/v1/search?name=Hyderabad&count=1");
    expect(urls[1]).toContain("start_date=2026-12-20&end_date=2026-12-20");
    expect(urls[1]).toContain("daily=precipitation_probability_max,temperature_2m_max,temperature_2m_min");
  });

  it("gives no risk in fair weather or for indoor venues", async () => {
    fetchMock.mockResolvedValueOnce(ok(geo)).mockResolvedValueOnce(ok(forecast(10, 30)));
    const fair = await getWeatherRisk("Hyderabad", "2026-12-20", { venueType: "outdoor", today: TODAY });
    expect(fair.available && fair.risk).toBeFalsy();
    fetchMock.mockResolvedValueOnce(ok(geo)).mockResolvedValueOnce(ok(forecast(90, 40)));
    const indoor = await getWeatherRisk("Hyderabad", "2026-12-20", { venueType: "indoor", today: TODAY });
    expect(indoor.available).toBe(true);
    expect(indoor.available && indoor.risk).toBeFalsy();
  });

  it("caches per city and date for 30 minutes", async () => {
    fetchMock.mockResolvedValueOnce(ok(geo)).mockResolvedValueOnce(ok(forecast(50, 30)));
    await getWeatherRisk("Hyderabad", "2026-12-20", { venueType: "mixed", today: TODAY });
    await getWeatherRisk(" hyderabad ", "2026-12-20", { venueType: "mixed", today: TODAY });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns available: false without a call beyond the forecast range or in the past", async () => {
    const far = await getWeatherRisk("Hyderabad", "2026-12-30", { today: TODAY });
    expect(far).toEqual({ available: false, note: expect.stringContaining("16 days") });
    const past = await getWeatherRisk("Hyderabad", "2026-12-01", { today: TODAY });
    expect(past.available).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("handles an unknown city and a failing service without throwing", async () => {
    fetchMock.mockResolvedValueOnce(ok({}));
    expect(await getWeatherRisk("Nowhereville", "2026-12-20", { today: TODAY })).toEqual({ available: false, note: expect.stringContaining("Could not find") });
    fetchMock.mockResolvedValue(new Response("down", { status: 503 }));
    const down = await getWeatherRisk("Pune", "2026-12-20", { today: TODAY });
    expect(down.available).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3); // 1 for the unknown city, 2 for Pune (one retry)
  }, 10_000);
});

describe("riskFor", () => {
  it("rates heat and combined rain + heat", () => {
    expect(riskFor(null, 39, "2026-05-01", "Nagpur").risk).toMatchObject({ severity: 4, likelihood: 4 });
    expect(riskFor(80, 43, "2026-05-01", "Nagpur").risk).toMatchObject({ severity: 5, likelihood: 4 });
    expect(riskFor(39, 37, "2026-05-01", "Nagpur").risk).toBeUndefined();
  });
});

describe("fetchJson", () => {
  it("does not retry a 404 and caps the body size", async () => {
    fetchMock.mockResolvedValueOnce(new Response("nope", { status: 404 }));
    await expect(fetchJson("https://example.test/a")).rejects.toThrow("HTTP 404");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockResolvedValueOnce(ok({ big: "x".repeat(200) }));
    await expect(fetchJson("https://example.test/b", { maxBytes: 100 })).rejects.toThrow(/larger/);
  });
});
