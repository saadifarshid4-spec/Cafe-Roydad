import { createClient } from '@supabase/supabase-js'

// Publishable keys are safe for browser use; all data access is restricted by RLS.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://aubensrvvnzkewjitcaz.supabase.co'
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_LeaGyiTqRv9GFqO2RfeHhQ_f7mo8_Oo'

export const supabase = createClient(supabaseUrl, supabasePublishableKey)
