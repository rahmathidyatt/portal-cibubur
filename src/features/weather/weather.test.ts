import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeWeather, parseWeather } from './weather';

test('cuaca: kode WMO & data Open-Meteo', () => {
  assert.deepEqual(describeWeather(0, true), { label: 'Cerah', icon: 'sun' });
  assert.deepEqual(describeWeather(0, false), { label: 'Cerah', icon: 'moon' });
  assert.equal(describeWeather(63).label, 'Hujan sedang');
  assert.equal(describeWeather(95).icon, 'storm');
  const w = parseWeather({
    current: { temperature_2m: 29.4, weather_code: 3, is_day: 1 },
    daily: { weather_code: [61], temperature_2m_max: [31.6], temperature_2m_min: [23.2], precipitation_probability_max: [70] }
  });
  assert.deepEqual(w, { temp: 29, code: 3, isDay: true, today: { code: 61, max: 32, min: 23, rainChance: 70 } });
  assert.equal(parseWeather({}), null);
});
