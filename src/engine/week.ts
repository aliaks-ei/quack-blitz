import { fresh } from './content'
import { rules, type Start } from './replay'
const period = 7 * 86400000
export function challenge(now: number) {
  const n = Math.floor((now - Date.UTC(1970, 0, 5)) / period)
  const monday = Date.UTC(1970, 0, 5) + n * period
  const wave = (n % 10) * 12 + 1
  const start: Start = {
    mode: 'weekly',
    start: { ...fresh({ ship: 0, skin: 0, trail: 0 }, wave), shield: true },
    seed: n + 1000,
    width: 480,
    height: 300
  }
  return {
    id: new Date(monday).toISOString().slice(0, 10),
    rules,
    start,
    expires: monday + period,
    endWave: wave + 11
  }
}
