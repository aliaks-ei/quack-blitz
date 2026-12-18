import { createApp } from 'vue'
import App from './App.vue'
import './ui/style.css'
createApp(App).mount('#app')

// Umami analytics only on the live site: not in dev, browser tests or the downloaded offline copy.
if (location.hostname === 'quackvasion.win') {
  const s = document.createElement('script')
  s.defer = true
  s.src = 'https://cloud.umami.is/script.js'
  s.dataset.websiteId = '64ece157-24f8-4c06-bb83-91d04c4caaf0'
  document.head.append(s)
}

if (
  import.meta.env.PROD &&
  isSecureContext &&
  'serviceWorker' in navigator &&
  (location.origin === 'https://quackvasion.win' || ['localhost', '127.0.0.1'].includes(location.hostname)) &&
  document.querySelector('link[rel=manifest]')
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        const check = () => {
          if (reg.waiting) window.dispatchEvent(new Event('game-update'))
        }
        check()
        reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', check))
      })
      .catch(() => {})
  })
}
