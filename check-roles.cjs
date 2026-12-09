require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);
async function check() {
  const { data, error } = await supabase.from('roles_del_dia').select('*').limit(1);
  console.log("Data:", data);
  console.log("Error:", error);
}
check();
