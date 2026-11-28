import { createClient } from '@supabase/supabase-js'

// The publishable (anon) key is meant to be public; data is protected by Row Level Security.
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(url, key)
export const BUCKET = 'case-files'
