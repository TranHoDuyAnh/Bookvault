import { NextResponse } from 'next/server';

export interface MorningWeatherHourly {
  time: string;
  hourLabel: string;
  temperature: number;
  precipitationProbability: number;
  weatherCode: number;
}

export interface MorningWeatherData {
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  weatherLabel: string;
  uvIndexMax: number | null;
  tempMax: number | null;
  tempMin: number | null;
  precipitationProbMax: number | null;
  sunrise: string | null;
  sunset: string | null;
  aqi: number | null;
  aqiLabel: string;
  pm25: number | null;
  hourly: MorningWeatherHourly[];
  advice: string;
}

export interface MorningBriefResponse {
  updatedAt: string;
  weather: MorningWeatherData | null;
}

const WMO_WEATHER_LABELS: Record<number, string> = {
  0: 'Trời quang đãng',
  1: 'Ít mây',
  2: 'Có mây rải rác',
  3: 'Nhiều mây',
  45: 'Sương mù nhẹ',
  48: 'Sương mù',
  51: 'Mưa phùn nhẹ',
  53: 'Mưa phùn',
  55: 'Mưa phùn dày',
  61: 'Mưa nhỏ',
  63: 'Mưa vừa',
  65: 'Mưa to',
  80: 'Mưa rào nhẹ',
  81: 'Mưa rào',
  82: 'Mưa rào lớn',
  95: 'Dông sét',
  96: 'Dông kèm mưa đá',
  99: 'Dông mạnh',
};

function getWeatherLabel(code: number): string {
  return WMO_WEATHER_LABELS[code] || 'Thời tiết thay đổi';
}

function getAqiLabel(aqi: number | null): string {
  if (aqi === null) return 'Chưa có dữ liệu';
  if (aqi <= 50) return 'Tốt';
  if (aqi <= 100) return 'Trung bình';
  if (aqi <= 150) return 'Kém (nhạy cảm)';
  return 'Ô nhiễm';
}

function buildWeatherAdvice(
  temp: number,
  hourly: MorningWeatherHourly[],
  aqi: number | null
): string {
  const rainyHour = hourly.find((h) => h.precipitationProbability >= 50);
  if (rainyHour) {
    return `Có khả năng mưa lúc ${rainyHour.hourLabel} (${rainyHour.precipitationProbability}%), nhớ mang áo mưa khi ra đường.`;
  }
  if (temp >= 34) {
    return 'Trời nắng nóng, nhớ uống đủ nước và che chắn khi di chuyển ngoài trời.';
  }
  if (aqi !== null && aqi > 100) {
    return 'Chất lượng không khí ở mức kém, nên đeo khẩu trang khi ra đường.';
  }
  return 'Thời tiết TP.HCM khá dễ chịu, thích hợp cho các hoạt động ngoài trời.';
}

async function fetchHcmcWeather(): Promise<MorningWeatherData | null> {
  const [forecastRes, aqiRes] = await Promise.allSettled([
    fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=10.8231&longitude=106.6297&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=precipitation_probability,weather_code,temperature_2m&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max&timezone=Asia%2FHo_Chi_Minh&forecast_days=2',
      { next: { revalidate: 1800 } }
    ),
    fetch(
      'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=10.8231&longitude=106.6297&current=us_aqi,pm2_5&timezone=Asia%2FHo_Chi_Minh',
      { next: { revalidate: 1800 } }
    ),
  ]);

  if (forecastRes.status !== 'fulfilled' || !forecastRes.value.ok) {
    return null;
  }

  const forecast = await forecastRes.value.json();
  const current = forecast.current;
  const daily = forecast.daily;
  const hourlyRaw = forecast.hourly;

  let aqi: number | null = null;
  let pm25: number | null = null;
  if (aqiRes.status === 'fulfilled' && aqiRes.value.ok) {
    const aqiJson = await aqiRes.value.json();
    aqi = typeof aqiJson.current?.us_aqi === 'number' ? Math.round(aqiJson.current.us_aqi) : null;
    pm25 = typeof aqiJson.current?.pm2_5 === 'number' ? Math.round(aqiJson.current.pm2_5) : null;
  }

  // Pick next 8 hours from current HCMC time
  const nowHourIso = String(current?.time || '').slice(0, 13);
  const times: string[] = hourlyRaw?.time || [];
  let startIdx = times.findIndex((t) => t.slice(0, 13) >= nowHourIso);
  if (startIdx < 0) startIdx = 0;

  const hourly: MorningWeatherHourly[] = times
    .slice(startIdx, startIdx + 8)
    .map((t, offset) => {
      const idx = startIdx + offset;
      return {
        time: t,
        hourLabel: t.slice(11, 16),
        temperature: Math.round(hourlyRaw.temperature_2m?.[idx] ?? current.temperature_2m),
        precipitationProbability: Math.round(hourlyRaw.precipitation_probability?.[idx] ?? 0),
        weatherCode: hourlyRaw.weather_code?.[idx] ?? 0,
      };
    });

  const temp = Math.round(current.temperature_2m);

  return {
    temperature: temp,
    apparentTemperature: Math.round(current.apparent_temperature),
    humidity: Math.round(current.relative_humidity_2m),
    windSpeed: Math.round(current.wind_speed_10m),
    weatherCode: current.weather_code,
    weatherLabel: getWeatherLabel(current.weather_code),
    uvIndexMax: typeof daily?.uv_index_max?.[0] === 'number' ? Math.round(daily.uv_index_max[0]) : null,
    tempMax: typeof daily?.temperature_2m_max?.[0] === 'number' ? Math.round(daily.temperature_2m_max[0]) : null,
    tempMin: typeof daily?.temperature_2m_min?.[0] === 'number' ? Math.round(daily.temperature_2m_min[0]) : null,
    precipitationProbMax:
      typeof daily?.precipitation_probability_max?.[0] === 'number'
        ? Math.round(daily.precipitation_probability_max[0])
        : null,
    sunrise: daily?.sunrise?.[0] ? String(daily.sunrise[0]).slice(11, 16) : null,
    sunset: daily?.sunset?.[0] ? String(daily.sunset[0]).slice(11, 16) : null,
    aqi,
    aqiLabel: getAqiLabel(aqi),
    pm25,
    hourly,
    advice: buildWeatherAdvice(temp, hourly, aqi),
  };
}

export async function GET() {
  const weather = await fetchHcmcWeather().catch(() => null);

  const payload: MorningBriefResponse = {
    updatedAt: new Date().toISOString(),
    weather,
  };

  return NextResponse.json(payload);
}
