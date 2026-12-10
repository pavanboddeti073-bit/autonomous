export interface LiveWeatherResult {
  connected: boolean;
  status: 'LIVE' | 'OFFLINE / NOT CONNECTED';
  source: string;
  latitude: number;
  longitude: number;
  temperatureC?: number;
  windSpeedKmh?: number;
  precipitationMm?: number;
  rainMm?: number;
  weatherCode?: number;
  advisory?: string;
  fetchedAt: string;
}

export async function fetchLiveWeather(lat = 17.2473, lng = 80.1514): Promise<LiveWeatherResult> {
  const fetchedAt = new Date().toISOString();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
      lat
    )}&longitude=${encodeURIComponent(
      lng
    )}&current=temperature_2m,precipitation,rain,wind_speed_10m,weather_code`;

    const resp = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!resp.ok) {
      return {
        connected: false,
        status: 'OFFLINE / NOT CONNECTED',
        source: 'open-meteo',
        latitude: lat,
        longitude: lng,
        fetchedAt,
      };
    }

    const json = (await resp.json()) as {
      current?: {
        temperature_2m?: number;
        precipitation?: number;
        rain?: number;
        wind_speed_10m?: number;
        weather_code?: number;
      };
    };

    const cur = json.current;
    if (!cur) {
      return {
        connected: false,
        status: 'OFFLINE / NOT CONNECTED',
        source: 'open-meteo',
        latitude: lat,
        longitude: lng,
        fetchedAt,
      };
    }

    const rain = cur.rain ?? 0;
    const precip = cur.precipitation ?? 0;
    const wind = cur.wind_speed_10m ?? 0;
    let advisory = 'Normal conditions observed.';
    if (rain >= 10 || precip >= 10) advisory = 'Heavy rainfall detected — monitor flood-prone roads.';
    else if (rain > 0 || precip > 0) advisory = 'Active rainfall detected — exercise caution on low roads.';
    else if (wind >= 40) advisory = 'High wind speeds detected.';

    return {
      connected: true,
      status: 'LIVE',
      source: 'open-meteo',
      latitude: lat,
      longitude: lng,
      temperatureC: cur.temperature_2m,
      windSpeedKmh: wind,
      precipitationMm: precip,
      rainMm: rain,
      weatherCode: cur.weather_code,
      advisory,
      fetchedAt,
    };
  } catch {
    return {
      connected: false,
      status: 'OFFLINE / NOT CONNECTED',
      source: 'open-meteo',
      latitude: lat,
      longitude: lng,
      fetchedAt,
    };
  }
}
