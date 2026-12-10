import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const PLACEHOLDER = 'REEMPLAZAR'

const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ?? ''

const isFilled = (value: string) => value !== '' && !value.includes(PLACEHOLDER)

export const isSupabaseConfigured = isFilled(url) && isFilled(publishableKey)

let client: SupabaseClient | undefined

/** Crea el cliente al primer uso para que la app cargue aunque falte configurar el .env. */
export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase no está configurado: completa el archivo .env')
  }
  client ??= createClient(url, publishableKey)
  return client
}
