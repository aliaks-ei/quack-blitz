import { createServer } from 'vite'
import { port, weeklyRequest } from './weekly-http'
const server = await createServer({
  server: { host: '127.0.0.1', port, strictPort: true },
  plugins: [
    {
      name: 'local-weekly',
      configureServer(vite) {
        vite.middlewares.use('/weekly', weeklyRequest)
      }
    }
  ]
})
await server.listen()
server.printUrls()
