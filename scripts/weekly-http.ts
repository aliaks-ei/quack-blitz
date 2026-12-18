import type { IncomingMessage, ServerResponse } from 'node:http'
import { Weekly } from './weekly'
const service = new Weekly()
const rates = new Map<string, { start: number; count: number }>()
export const port = 5188
export async function weeklyRequest(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('content-type', 'application/json')
  res.setHeader('cache-control', 'no-store')
  const reply = (value: unknown) => res.end(JSON.stringify(value))
  try {
    const host = '127.0.0.1:' + port
    if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== 'http://' + host))
      throw Error('local only')
    const ip = req.socket.remoteAddress || ''
    let rate = rates.get(ip)
    if (!rate || Date.now() - rate.start > 60000) {
      rate = { start: Date.now(), count: 0 }
      rates.set(ip, rate)
    }
    if (++rate.count > 90) {
      res.statusCode = 429
      return reply({ error: 'rate limited' })
    }
    const url = new URL(req.url!, 'http://' + host)
    const owner = req.headers.authorization?.replace(/^Bearer /, '') || ''
    if (req.method === 'GET') {
      if (url.pathname === '/current') return reply(service.current(owner))
      if (url.pathname === '/leaderboard')
        return reply(
          service.board(
            owner,
            url.searchParams.get('week') || '',
            url.searchParams.get('rules') || '',
            Number(url.searchParams.get('page')) || 0
          )
        )
    }
    if (req.method === 'POST' && req.headers['content-type'] === 'application/json') {
      if (url.pathname === '/guests') return reply({ token: service.guest() })
      const chunks: Buffer[] = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 2000000) {
          res.statusCode = 413
          return reply({ error: 'payload too large' })
        }
        chunks.push(chunk)
      }
      const data = JSON.parse(Buffer.concat(chunks).toString())
      if (url.pathname === '/attempts') return reply(service.issue(owner, data.key, data.week))
      const match = url.pathname.match(/^\/attempts\/([a-f0-9-]+)\/finish$/)
      if (match) return reply(service.finish(owner, match[1], data))
    }
    res.statusCode = 404
    reply({ error: 'unknown operation' })
  } catch (e) {
    res.statusCode = 400
    reply({
      error: e instanceof SyntaxError ? 'invalid JSON' : e instanceof Error ? e.message : 'unavailable'
    })
  }
}
