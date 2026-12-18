export function gameSeconds(elapsed: number, speed: number, eligible: boolean) {
  return Math.min(0.1, elapsed) * (eligible ? speed / 100 : 1)
}
