export interface WeatherData {
  location: string;
  timezone_offset: number;
  dt: number;
  weather_name: string;
  weather_icon: string;
  sunrise: number | null;
  sunset: number | null;
  temp: number;
  feels_like: number;
  pressure: number;
  humidity: number;
  dew_point: number | null;
  uvi: number | null;
  clouds: number;
  visibility: number | null;
  wind_speed: number;
  wind_deg: number;
  wind_gust: number | null;
  rain: number | null;
  snow: number | null;
}
