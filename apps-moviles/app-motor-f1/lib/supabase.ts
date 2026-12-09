import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = 'https://xdciomndikpifslwrksj.supabase.co';
const supabaseAnonKey = 'sb_publishable_XaAFacNNbuAD6hrM3twpMg_K6-QaPYV';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
