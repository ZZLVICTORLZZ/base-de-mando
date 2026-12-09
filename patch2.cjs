const fs = require('fs');

const filePath = 'C:/Users/Usuario/.gemini/antigravity/scratch/base-de-mando/src/modules/operacion/OtpProyecciones.tsx';
let content = fs.readFileSync(filePath, 'utf8');

const hookRealtime = `
  useEffect(() => {
    setUserIsAdmin(isAdmin());
    fetchRoles();

    // Suscripción Realtime
    const channel = supabase.channel('public:roles_del_dia')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roles_del_dia' }, (payload) => {
        // En lugar de hacer refetch completo (que consume datos), actualizamos el state local
        if (payload.eventType === 'UPDATE') {
          setRoles(prev => prev.map(r => r.id === payload.new.id ? { ...r, ...payload.new } : r));
        } else if (payload.eventType === 'INSERT') {
          fetchRoles(); // Para traer las relaciones (plantillas_predeterminadas)
        } else if (payload.eventType === 'DELETE') {
          setRoles(prev => prev.filter(r => r.id !== payload.old.id));
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);
`;

content = content.replace(/useEffect\(\(\) => \{\s*setUserIsAdmin\(isAdmin\(\)\);\s*fetchRoles\(\);\s*\}, \[\]\);/, hookRealtime);

fs.writeFileSync(filePath, content, 'utf8');
console.log('Patched OtpProyecciones.tsx');
