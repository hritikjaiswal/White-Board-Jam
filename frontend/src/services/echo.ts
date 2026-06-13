import Echo from 'laravel-echo'
import Pusher from 'pusher-js'

/**
 * Laravel Echo connects the React app to Laravel Reverb (WebSockets).
 *
 * Authenticated flow:
 * 1. User logs in and receives a Sanctum token
 * 2. Echo is initialized with Bearer token for /broadcasting/auth
 * 3. User joins private channel `board.{roomId}`
 * 4. Drawing events are broadcast only to authenticated subscribers
 */
declare global {
  interface Window {
    Pusher: typeof Pusher
  }
}

window.Pusher = Pusher

const scheme = import.meta.env.VITE_REVERB_SCHEME ?? 'http'
const port = Number(import.meta.env.VITE_REVERB_PORT ?? 8080)
const apiBase = (import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api').replace(/\/api$/, '')

let echoInstance: Echo<'reverb'> | null = null

export function initEcho(token: string): Echo<'reverb'> {
  disconnectEcho()

  echoInstance = new Echo({
    broadcaster: 'reverb',
    key: import.meta.env.VITE_REVERB_APP_KEY,
    wsHost: import.meta.env.VITE_REVERB_HOST ?? 'localhost',
    wsPort: port,
    wssPort: port,
    forceTLS: scheme === 'https',
    enabledTransports: ['ws', 'wss'],
    authEndpoint: `${apiBase}/broadcasting/auth`,
    auth: {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    },
  })

  return echoInstance
}

export function getEcho(): Echo<'reverb'> {
  if (!echoInstance) {
    throw new Error('Echo is not initialized. User must be authenticated.')
  }
  return echoInstance
}

export function disconnectEcho(): void {
  if (echoInstance) {
    echoInstance.disconnect()
    echoInstance = null
  }
}

export default getEcho
