const fs = require('fs');

const filePath = 'C:/Users/Usuario/.gemini/antigravity/scratch/base-de-mando/apps-moviles/app-motor-j2/app/editor-otp.tsx';
let content = fs.readFileSync(filePath, 'utf8');

// 1. Add SyncManager import
if (!content.includes("import { SyncManager }")) {
  content = content.replace("import AsyncStorage from '@react-native-async-storage/async-storage';", 
    "import AsyncStorage from '@react-native-async-storage/async-storage';\nimport { SyncManager } from '../src/services/SyncManager';");
}

// 2. Add state for syncStatus and checking permissions
if (!content.includes("const [syncStatus")) {
  content = content.replace("const [paxPromedioDia, setPaxPromedioDia] = useState<number>(0);", 
    "const [paxPromedioDia, setPaxPromedioDia] = useState<number>(0);\n  const [syncStatus, setSyncStatus] = useState<'online'|'offline'|'syncing'>('online');\n  const [userAccessLevel, setUserAccessLevel] = useState(0);\n  const [isAllowedToEdit, setIsAllowedToEdit] = useState(true);");
}

// 3. Initialize SyncManager and Realtime
const initHooks = `
  useEffect(() => {
    AsyncStorage.getItem('apolo11_user_level').then(val => setUserAccessLevel(val ? parseInt(val) : 0));
    
    SyncManager.setOnSyncStatusChange((status) => {
      setSyncStatus(status);
    });

    // Subscripción Realtime
    const targetId = activeRolId || rol_id;
    let channel;
    if (targetId) {
      channel = supabase.channel(\`public:roles_del_dia:\${targetId}\`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'roles_del_dia', filter: \`id=eq.\${targetId}\` }, (payload) => {
          // Si otra persona actualizó los rows, los refrescamos si no estamos editando algo crítico localmente
          if (payload.new && payload.new.rows) {
             setRows(payload.new.rows);
             setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' (Realtime)');
          }
        })
        .subscribe();
    }
    
    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [activeRolId, rol_id]);
`;

if (!content.includes("SyncManager.setOnSyncStatusChange")) {
  content = content.replace("useEffect(() => {\n    AsyncStorage.getItem('OTP_DARK_MODE')", initHooks + "\n  useEffect(() => {\n    AsyncStorage.getItem('OTP_DARK_MODE')");
}

// 4. Modify fetchRol to check permissions
const fetchRolNew = `const fetchRol = async () => {
    const { data, error } = await supabase.from('roles_del_dia').select('*, plantillas_predeterminadas(name)').eq('id', rol_id).single();
    if (error || !data) {
      alert('Esta proyección ya no existe o fue eliminada.');
      router.back();
      return;
    }
    
    const parts = data.creado_por?.split('|') || [];
    const savedName = parts.length > 1 ? parts[1].trim() : '';
    const savedTipoRol = parts.length > 2 ? parts[2].trim() : (data.plantillas_predeterminadas?.name || '');
    const baseToUse = savedName || data.plantillas_predeterminadas?.name || 'Proyección Sin Nombre';
    
    setPlantillaName(baseToUse);
    setTipoRolName(savedTipoRol);
    
    let rawCreador = parts[0]?.replace('[OTP]', '').trim() || '';
    if (!rawCreador || rawCreador.toLowerCase() === 'tablerista') {
      rawCreador = 'Emiliano';
    }
    setCreadorName(\`[OTP] \${rawCreador}\`);
    setRows(data.rows || []);
    await fetchPaxPromedioDia(baseToUse, data.fecha, savedTipoRol);
    
    // Validar permisos: Solo el creador o un admin (nivel 10) pueden editar
    const currentName = await AsyncStorage.getItem('apolo11_user_name');
    const uLevel = await AsyncStorage.getItem('apolo11_user_level');
    const levelNum = uLevel ? parseInt(uLevel) : 0;
    
    if (levelNum < 10 && currentName !== rawCreador) {
       setIsAllowedToEdit(false);
       if (!isReadOnly) {
          alert('Solo el administrador o el creador original puede editar esta hoja. Activando Modo Lectura.');
       }
    } else {
       setIsAllowedToEdit(true);
    }
    
    setLoading(false);
  };`;

content = content.replace(/const fetchRol = async \(\) => \{[\s\S]*?setLoading\(false\);\n  \};/, fetchRolNew);

// 5. Replace performAutoSave logic to use SyncManager
const autoSaveOld = `await supabase.from('roles_del_dia').update({ rows: rows }).eq('id', targetId);`;
const autoSaveNew = `const success = await SyncManager.queueOTPUpdate(targetId, rows);`;

if (content.includes(autoSaveOld)) {
  content = content.replace(autoSaveOld, autoSaveNew);
}

// Disable interactions if isAllowedToEdit is false
content = content.replace(/if \(isReadOnly\) return;/g, 'if (isReadOnly || !isAllowedToEdit) return;');
content = content.replace(/if \(isReadOnly \|\| loading \|\| rows.length === 0\) return;/g, 'if (isReadOnly || !isAllowedToEdit || loading || rows.length === 0) return;');

// 6. Add Sync Indicator in Header
const headerSyncIndicator = `
            {lastSavedTime ? <Text style={{ fontSize: 10, color: '#10b981', fontWeight: 'bold' }}>⚡ Guardado {lastSavedTime}</Text> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: syncStatus === 'online' ? '#10b981' : syncStatus === 'syncing' ? '#3b82f6' : '#f59e0b', marginRight: 4 }} />
              <Text style={{ fontSize: 10, color: isDarkMode ? '#aaa' : '#64748b' }}>
                {syncStatus === 'online' ? 'En línea' : syncStatus === 'syncing' ? 'Sincronizando...' : 'Sin conexión (Guardando local)'}
              </Text>
            </View>
`;

if (!content.includes("syncStatus === 'online'")) {
  content = content.replace("{lastSavedTime ? <Text style={{ fontSize: 10, color: '#10b981', fontWeight: 'bold' }}>⚡ Guardado {lastSavedTime}</Text> : null}", headerSyncIndicator);
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('Patched editor-otp.tsx');
