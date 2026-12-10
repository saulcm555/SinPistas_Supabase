import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const PLACEHOLDER = 'REEMPLAZAR'
const REQUEST_TIMEOUT_MS = 12_000

const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''

const isFilled = (value: string) => value !== '' && !value.includes(PLACEHOLDER)

export const isSupabaseConfigured = isFilled(url) && isFilled(publishableKey)

/** Corta las peticiones colgadas; la IA tarda más y controla su propio tiempo. */
const fetchWithTimeout: typeof fetch = (input, init) => {
  const target = input instanceof Request ? input.url : String(input)
  if (init?.signal || target.includes('/functions/v1/')) return fetch(input, init)
  return fetch(input, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
}

let client: SupabaseClient | undefined

/** Crea el cliente al primer uso para que la app cargue aunque falte configurar el .env. */
export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado: completa el archivo .env')
  }
  client ??= createClient(url, publishableKey, { global: { fetch: fetchWithTimeout } })
  return client
}
