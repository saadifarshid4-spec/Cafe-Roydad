import { createClient } from '@supabase/supabase-js'

// This publishable key is intended for browser clients; RLS protects the database.
const supabaseUrl = 'https://aubensrvvnzkewjitcaz.supabase.co'
const supabasePublishableKey = 'sb_publishable_LeaGyiTqRv9GFqO2RfeHhQ_f7mo8_Oo'

export const supabase = createClient(supabaseUrl, supabasePublishableKey)
