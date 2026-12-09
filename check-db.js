import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
  const { data: profiles } = await supabase.from('profiles').select('*').limit(1);
  const { data: roles } = await supabase.from('roles').select('*');
  console.log("Profiles:", profiles);
  console.log("Roles:", roles);
}
check();
