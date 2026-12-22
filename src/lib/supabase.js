import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
})

// Solo sirve para ocultar botones. La seguridad real está en las políticas RLS del servidor.
export const ADMIN_ID = '4ab86804-df35-49c6-9919-2480ae898863'
export const BUCKET = 'obralicit-files'
