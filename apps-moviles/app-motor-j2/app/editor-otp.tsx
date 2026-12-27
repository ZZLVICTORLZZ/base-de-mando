import React, { useState, useEffect, useRef } from 'react';
import { useTheme, shareCapturedReportImage } from '../src/theme/ThemeContext';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform, Modal, Alert, LayoutAnimation, UIManager, Pressable, FlatList } from 'react-native';

import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import ViewShot, { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { supabase } from '../src/services/supabaseClient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SyncManager } from '../src/services/SyncManager';
import { calcularPaxPromedioDia } from '../src/utils/paxPromedioDia';
import IncidenciasBubble from '../src/components/IncidenciasBubble';
import {
  AUTO_BUS_HIGHLIGHT_COLOR,
  buildAutobusSet,
  cleanEcoNum,
  isAutobusEco,
  applyAutoBusHighlightToRows,
  resolveEcoHighlight,
} from '../src/utils/autobusUtils';

const getLocalDateISO = (d: Date = new Date()) => {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Mexico_City',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (y && m && day) return `${y}-${m}-${day}`;
  } catch {}
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const FrecModal = ({ visible, onClose, initialFrec, onSave, isDarkMode }: any) => {
  const { theme, themeName } = useTheme();
  const styles = getStyles(theme);
  const [val, setVal] = useState('');
  const [isCascada, setIsCascada] = useState(false);
  const [isSF, setIsSF] = useState(false);

  useEffect(() => {
    if (visible) {
      setVal(initialFrec === 'S.F.' || initialFrec === 'I.F.' ? '' : (initialFrec ? String(initialFrec) : ''));
      setIsSF(initialFrec === 'S.F.');
      setIsCascada(false);
    }
  }, [visible, initialFrec]);

  return (
    <Modal visible={visible} animationType="none" transparent={true} onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}>
        <View style={[styles.modalContent, { height: 'auto', paddingBottom: 30, backgroundColor: theme.surface }]}>
          <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Configurar Frecuencia</Text>
            <TouchableOpacity onPress={onClose}>
              <Feather name="x" size={24} color={theme.textMuted} />
            </TouchableOpacity>
          </View>
          
          <TextInput 
            style={{ backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, borderRadius: 12, color: theme.inputText, padding: 18, fontSize: 24, fontWeight: 'bold', marginBottom: 25, textAlign: 'center' }}
            value={val}
            onChangeText={setVal}
            keyboardType="number-pad"
            maxLength={2}
            placeholder="Ej. 15"
            placeholderTextColor={theme.placeholderText}
            editable={!isSF}
            autoFocus={true}
          />

          <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20 }} onPress={() => { setIsCascada(!isCascada); setIsSF(false); }}>
            <View style={{ width: 24, height: 24, borderWidth: 2, borderColor: isCascada ? theme.primary : '#94a3b8', borderRadius: 6, marginRight: 15, justifyContent: 'center', alignItems: 'center', backgroundColor: isCascada ? theme.primary : 'transparent' }}>
              {isCascada && <Feather name="check" size={16} color="#fff" />}
            </View>
            <Text style={{ color: isDarkMode ? theme.text : theme.text, fontSize: 16 }}>Aplicar en Cascada a las demás</Text>
          </TouchableOpacity>

          <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 30 }} onPress={() => { setIsSF(!isSF); setIsCascada(false); }}>
            <View style={{ width: 24, height: 24, borderWidth: 2, borderColor: isSF ? '#D2042D' : '#94a3b8', borderRadius: 6, marginRight: 15, justifyContent: 'center', alignItems: 'center', backgroundColor: isSF ? '#D2042D' : 'transparent' }}>
              {isSF && <Feather name="check" size={16} color="#fff" />}
            </View>
            <Text style={{ color: isDarkMode ? theme.text : theme.text, fontSize: 16 }}>S.F. (Sin Frecuencia - Aislada)</Text>
          </TouchableOpacity>

          <TouchableOpacity style={{ backgroundColor: theme.primary, padding: 18, borderRadius: 12 }} onPress={() => onSave(val, isSF, isCascada)}>
            <Text style={{ color: theme.headerText, textAlign: 'center', fontWeight: 'bold', fontSize: 16 }}>Aceptar y Guardar</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};


const ControlledCellInput = ({ value, onChangeText, onFocus, onBlur, autoFormatTime, ...props }: any) => {
  const [localVal, setLocalVal] = React.useState(value ?? '');
  const isFocusedRef = React.useRef(false);

  React.useEffect(() => {
    if (!isFocusedRef.current) {
      setLocalVal(value ?? '');
    }
  }, [value]);

  return (
    <TextInput
      {...props}
      value={localVal}
      selectTextOnFocus={false}
      onChangeText={(t) => {
        let nextVal = t;
        if (autoFormatTime) {
          const digits = t.replace(/[^0-9]/g, '');
          if (!t.includes(':') && digits.length === 4) {
            nextVal = `${digits.substring(0, 2)}:${digits.substring(2, 4)}`;
          }
        }
        setLocalVal(nextVal);
        onChangeText(nextVal);
      }}
      onBlur={(e) => {
        isFocusedRef.current = false;
        let finalVal = localVal;
        if (autoFormatTime && localVal && !String(localVal).includes(':')) {
          const digits = String(localVal).replace(/[^0-9]/g, '');
          if (digits.length === 3) {
            finalVal = `0${digits.substring(0, 1)}:${digits.substring(1, 3)}`;
            setLocalVal(finalVal);
            onChangeText(finalVal);
          } else if (digits.length === 4) {
            finalVal = `${digits.substring(0, 2)}:${digits.substring(2, 4)}`;
            setLocalVal(finalVal);
            onChangeText(finalVal);
          }
        }
        if (onBlur) onBlur(e);
      }}
      onFocus={(e) => {
        isFocusedRef.current = true;
        if (onFocus) onFocus(e);
      }}
    />
  );
};

export default function EditorOTPScreen() {
  const { theme, themeName } = useTheme();
  const styles = getStyles(theme);
  const { source_rol_id, rol_id, mode, base_chequeo } = useLocalSearchParams();
  const isReadOnly = mode === 'view';
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [plantillaName, setPlantillaName] = useState('');
  const [tipoRolName, setTipoRolName] = useState('');
  const [tableFecha, setTableFecha] = useState<string>(() => getLocalDateISO());
  const [rows, setRows] = useState<any[]>([]);
  const swipeableRefs = useRef(new Map());
  const lastLocalEditRef = useRef<number>(0);
  const savingRef = useRef<boolean>(false);
  const [frecModalVisible, setFrecModalVisible] = useState(false);
  const [selectedRowIdForFrec, setSelectedRowIdForFrec] = useState<string | null>(null);
  const [initialFrecForModal, setInitialFrecForModal] = useState('');
  
  const [obsModalVisible, setObsModalVisible] = useState(false);
  const [selectedRowIdForObs, setSelectedRowIdForObs] = useState<string | null>(null);
  const [obsInputValue, setObsInputValue] = useState('');
  
  const [ecoModalVisible, setEcoModalVisible] = useState(false);
  const [selectedRowIdForEco, setSelectedRowIdForEco] = useState<string | null>(null);
  const [ecoInputValue, setEcoInputValue] = useState('');

  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  
  // Tema oscuro automático acorde al tema elegido en Ajustes
  const isDarkMode = theme.isDark;
  const [searchEco, setSearchEco] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [activeRolId, setActiveRolId] = useState<string | null>((rol_id as string) || null);
  const activeRolIdRef = useRef<string | null>((rol_id as string) || null);
  const [lastSavedTime, setLastSavedTime] = useState<string>('');
  const [unidadesList, setUnidadesList] = useState<any[]>([]);
  const [paxPromedioDia, setPaxPromedioDia] = useState<number>(0);
  const [syncStatus, setSyncStatus] = useState<'online'|'offline'|'syncing'>('online');
  const [userAccessLevel, setUserAccessLevel] = useState(0);
  const [isAllowedToEdit, setIsAllowedToEdit] = useState(true);
  
  
  useEffect(() => {
    AsyncStorage.getItem('apolo11_user_level').then(val => setUserAccessLevel(val ? parseInt(val) : 0));
    
    SyncManager.setOnSyncStatusChange((status) => {
      setSyncStatus(status);
    });

    // Subscripción Realtime
    const targetId = activeRolId || rol_id;
    let channel: any;
    if (targetId) {
      channel = supabase.channel(`public:roles_del_dia:${targetId}`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'roles_del_dia', filter: `id=eq.${targetId}` }, (payload) => {
          // Evitar sobreescribir la edición local reciente cuando nuestro propio autoguardado regresa por Realtime
          if (Date.now() - lastLocalEditRef.current < 4500) return;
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

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2000);
  };


  const toggleExpand = (id: string | null) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedRowId(expandedRowId === id ? null : id);
  };

  const lowerBase = plantillaName.toLowerCase();
  const isIndios = lowerBase.includes('indios');
  const isLagos = lowerBase.includes('lagos') || lowerBase.includes('lago');
  const isJardines = lowerBase.includes('jardines') || lowerBase.includes('jardin');
  const isPuente = lowerBase.includes('puente') || lowerBase.includes('mexiquense');
  // RUTA solo en Nuevos Paseos y Jardines (Lagos 2, Puente Mexiquense e Indios Verdes no llevan RUTA)
  const showRuta = !isIndios && !isLagos && !isPuente;
  // PAX en Indios Verdes, Lagos 2, Jardines y Puente Mexiquense
  const showPax = isIndios || isLagos || isJardines || isPuente;
  // ABORX (pasajeros que abordan en esa parada) en Lagos 2, Jardines y Puente Mexiquense
  const showAborx = isLagos || isJardines || isPuente;
  
  // Marcatextos (solo 3 colores: Azul, Amarillo, Rojo)
  const [activeColor, setActiveColor] = useState<string | null>(null);
  const COLORS = ['#3B82F6', '#FACC15', '#EF4444'];
  const [creadorName, setCreadorName] = useState<string>('');

// Exportación
  const [isExporting, setIsExporting] = useState(false);
  const viewShotRef = React.useRef<any>(null);

  const getBaseColor = (name: string) => {
    const lower = (name || '').toLowerCase();
    
    // Las 5 bases OTP
    if (lower.includes('indios verdes')) return '#00502A'; // Verde oscuro muy legible
    if (lower.includes('paseos del lago 2') || lower.includes('lagos')) return '#1D4ED8'; // Azul (Lagos 2)
    if (lower.includes('nuevos paseos')) return '#A04000'; // Naranja oscuro / Óxido
    if (lower.includes('jardines') || lower.includes('jardin')) return '#6D28D9'; // Morado oscuro (Jardines)
    if (lower.includes('puente') || lower.includes('mexiquense')) return '#9F1239'; // Guinda / Vino (Puente Mexiquense)
    
    // Color por defecto si no coincide exactamente pero contiene palabras clave
    if (lower.includes('indios')) return '#00502A';
    if (lower.includes('lago')) return '#1D4ED8';
    if (lower.includes('paseos')) return '#A04000';

    return '#002244'; // Azul marino muy oscuro por defecto
  };
  const baseColor = getBaseColor(plantillaName);

  useEffect(() => {
    const init = async () => {
      const loadedUnidades = await fetchUnidades();
      if (rol_id) {
        // Viendo o editando un OTP existente
        await fetchRol(loadedUnidades);
      } else if (source_rol_id) {
        // Creando uno nuevo basado en un Rol Oficial
        await fetchSourceRol(loadedUnidades);
      }
    };
    init();
  }, [source_rol_id, rol_id]);

  // Autoguardado silencioso cada vez que cambian las filas
  useEffect(() => {
    if (isReadOnly || !isAllowedToEdit || loading || rows.length === 0) return;
    const timer = setTimeout(async () => {
      await performAutoSave();
    }, 2500);
    return () => clearTimeout(timer);
  }, [rows]);

  const performAutoSave = async () => {
    if (savingRef.current || isReadOnly || !isAllowedToEdit || loading || rows.length === 0) return;
    if (showAborx) {
      const hasMidEditViolation = rows.some(r => {
        if (r.isGhost) return false;
        const aStr = String(r.aborx ?? '').trim();
        const pStr = String(r.pax ?? '').trim();
        if (!aStr || !pStr) return false;
        const a = parseInt(aStr, 10);
        const p = parseInt(pStr, 10);
        return !isNaN(a) && !isNaN(p) && a > 0 && p < a;
      });
      if (hasMidEditViolation) return;
    }
    try {
      let currentUser = await AsyncStorage.getItem('apolo11_user_name');
      if (!currentUser || currentUser.toLowerCase() === 'tablerista') {
        try {
          const { data: uData } = await supabase.auth.getUser();
          if (uData?.user) {
            const { data: prof } = await supabase.from('profiles').select('username, nombre').eq('id', uData.user.id).single();
            currentUser = prof?.username || prof?.nombre || (uData.user.email ? uData.user.email.split('@')[0] : 'Emiliano');
            if (currentUser) await AsyncStorage.setItem('apolo11_user_name', currentUser);
          } else {
            currentUser = 'Emiliano';
          }
        } catch {
          currentUser = 'Emiliano';
        }
      }
      const targetId = activeRolIdRef.current || activeRolId || (rol_id as string);
      if (targetId) {
        const success = await SyncManager.queueOTPUpdate(targetId, rows);
        setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      } else if (source_rol_id) {
        savingRef.current = true;
        try {
          // Primera vez que se autoguarda un nuevo OTP
          const { data: sourceData } = await supabase.from('roles_del_dia').select('plantilla_base_id').eq('id', source_rol_id).single();
          let finalPlantillaId = sourceData?.plantilla_base_id || null;
          if (base_chequeo) {
            const { data: bData } = await supabase.from('plantillas_predeterminadas').select('id').ilike('name', `%${base_chequeo}%`).limit(1).single();
            if (bData) finalPlantillaId = bData.id;
          }
          const newOTP = {
            fecha: getLocalDateISO(),
            plantilla_base_id: finalPlantillaId,
            creado_por: `[OTP] ${currentUser} | ${plantillaName} | ${tipoRolName}`,
            rows: rows
          };
          const { data: inserted, error } = await supabase.from('roles_del_dia').insert([newOTP]).select('id').single();
          if (inserted && !error) {
            activeRolIdRef.current = inserted.id;
            setActiveRolId(inserted.id);
            setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
          }
        } finally {
          savingRef.current = false;
        }
      }
    } catch (e) {
      console.log('Error en autoguardado:', e);
    }
  };

  const fetchUnidades = async () => {
    const { data } = await supabase.from('unidades').select('*').eq('activo', true);
    if (data) {
      setUnidadesList(data);
      return data;
    }
    setUnidadesList([]);
    return [];
  };

  const fetchPaxPromedioDia = async (baseName: string, fechaStr?: string, _rolName?: string) => {
    const prom = await calcularPaxPromedioDia(baseName, fechaStr);
    setPaxPromedioDia(prom);
  };

  const fetchRol = async (loadedUnidades: any[] = []) => {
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
    if (data.fecha) setTableFecha(data.fecha);
    
    let rawCreador = parts[0]?.replace('[OTP]', '').trim() || '';
    if (!rawCreador || rawCreador.toLowerCase() === 'tablerista') {
      rawCreador = 'Emiliano';
    }
    setCreadorName(`[OTP] ${rawCreador}`);
    const busSet = buildAutobusSet(loadedUnidades.length > 0 ? loadedUnidades : unidadesList);
    setRows(applyAutoBusHighlightToRows(data.rows || [], busSet));
    await fetchPaxPromedioDia(baseToUse, data.fecha, savedTipoRol);
    
    // Validar permisos: Solo el creador o un admin (nivel 9 o 10) pueden editar
    const currentName = await AsyncStorage.getItem('apolo11_user_name');
    const uLevel = await AsyncStorage.getItem('apolo11_user_level');
    const levelNum = uLevel ? parseInt(uLevel) : 0;
    
    if (levelNum < 9 && currentName !== rawCreador) {
       setIsAllowedToEdit(false);
       if (!isReadOnly) {
          alert('Solo el administrador o el creador original puede editar esta hoja. Activando Modo Lectura.');
       }
    } else {
       setIsAllowedToEdit(true);
    }
    
    setLoading(false);
  };

  const fetchSourceRol = async (loadedUnidades: any[]) => {
    const { data, error } = await supabase.from('roles_del_dia').select('*, plantillas_predeterminadas(name)').eq('id', source_rol_id).single();
    if (error || !data) {
      alert('El rol oficial origen ya no existe.');
      router.back();
      return;
    }
    
    const baseName = data.plantillas_predeterminadas?.name || '';
    setTipoRolName(baseName);
    // Usar la base_chequeo si existe (para nueva proyeccion), de lo contrario la baseName original
    const effectiveBase = base_chequeo ? (base_chequeo as string) : baseName;
    setPlantillaName(effectiveBase);
    let currentUser = await AsyncStorage.getItem('apolo11_user_name');
    if (!currentUser || currentUser.toLowerCase() === 'tablerista') {
      currentUser = 'Emiliano';
    }
    setCreadorName(`[OTP] ${currentUser}`);
    
    let processedRows = (data.rows || []).filter((r: any) => r && !r.__rolMeta);
    const effectiveLower = effectiveBase.toLowerCase();

    const shiftRowsTime = (list: any[], addMinutes: number, keepRuta: boolean = false) =>
      list.map((r: any) => {
        let newTime = r.horario;
        if (r.horario && r.horario.includes(':')) {
          const [h, m] = r.horario.split(':').map(Number);
          if (!isNaN(h) && !isNaN(m)) {
            const date = new Date(2000, 0, 1, h, m);
            date.setMinutes(date.getMinutes() + addMinutes);
            const newH = String(date.getHours()).padStart(2, '0');
            const newM = String(date.getMinutes()).padStart(2, '0');
            newTime = `${newH}:${newM}`;
          }
        }
        return { ...r, horario: newTime, ruta: keepRuta ? (r.ruta || 'MEX') : '' };
      });
    
    if (effectiveLower.includes('indios')) {
      // Indios Verdes: Filtrar autobuses, usar todas las demás, iniciando 05:30, frec 20 min
      processedRows = processedRows.filter((r: any) => {
        if (!r.eco) return true; // Si no tiene eco, lo dejamos
        const u = loadedUnidades.find(un => String(un.numero) === String(r.eco));
        const tipo = u?.tipo?.toLowerCase().trim() || '';
        // Usar igualación estricta para evitar borrar Sprinters si su nombre incluye 'autobus'
        if (tipo === 'autobus' || tipo === 'autobús') {
          return false;
        }
        return true;
      });

      processedRows = processedRows.map((r: any, i: number) => {
        const totalMins = 330 + (i * 20); // 330 mins = 05:30
        const h = Math.floor(totalMins / 60) % 24;
        const min = totalMins % 60;
        return { 
          ...r, 
          horario: `${h.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`, 
          frec: '20', 
          ruta: '' 
        };
      });
    } else if (effectiveLower.includes('jardin')) {
      // Jardines: +12 mins desde Rol Oficial (conserva MEX/REY)
      processedRows = shiftRowsTime(processedRows, 12, true);
    } else if (effectiveLower.includes('lagos') || effectiveLower.includes('lago')) {
      // Lagos 2: +20 mins desde Rol Oficial
      processedRows = shiftRowsTime(processedRows, 20, false);
    } else if (effectiveLower.includes('puente') || effectiveLower.includes('mexiquense')) {
      // Puente Mexiquense: +50 mins desde Rol Oficial
      processedRows = shiftRowsTime(processedRows, 50, false);
    } else {
      // Nuevos Paseos y otros: Carga exactamente igual (conserva MEX/REY del Rol)
      processedRows = processedRows.map((r: any) => ({ ...r, ruta: r.ruta || 'MEX' }));
    }

    // Re-indexar y limpiar
    processedRows.forEach((r: any, idx: number) => {
      r.no = idx + 1;
      if (!r.ruta) r.ruta = 'MEX';
      if (r.observaciones === undefined) r.observaciones = '';
      if (r.pax === undefined) r.pax = '';
      if (r.aborx === undefined) r.aborx = '';
      
      // Solo borrar marcatextos si la base es Indios Verdes; en el resto marcar autobuses automáticamente
      if (effectiveLower.includes('indios')) {
        r.highlightColor = null; 
      }
    });

    const busSet = buildAutobusSet(loadedUnidades);
    processedRows = applyAutoBusHighlightToRows(processedRows, busSet);

    if (processedRows.length > 0) {
      processedRows[0].frec = 'I.F.';
    }

    setRows(processedRows);
    await fetchPaxPromedioDia(effectiveBase, undefined, baseName);
    setLoading(false);
  };

  const getValidPrevTime = (currentRows: any[], currentIndex: number) => {
    for (let i = currentIndex - 1; i >= 0; i--) {
      if (currentRows[i].frec !== 'S.F.') return currentRows[i].horario;
    }
    return null;
  };

  const calculateTimes = (currentRows: any[], startIndex: number, fieldChanged: 'frec' | 'horario', cascadeFrecValue?: string) => {
    let newRows = currentRows.map((r, idx) => ({ ...r, no: idx + 1 }));

    if (cascadeFrecValue) {
      for (let i = startIndex; i < newRows.length; i++) {
        newRows[i] = { ...newRows[i], frec: cascadeFrecValue };
      }
    }

    if (newRows.length > 0) newRows[0] = { ...newRows[0], frec: 'I.F.' };

    if (fieldChanged === 'horario' && startIndex > 0) {
      const prevTime = getValidPrevTime(newRows, startIndex);
      const newTime = newRows[startIndex].horario;
      
      if (newRows[startIndex].frec !== 'S.F.' && prevTime && prevTime.includes(':') && newTime && newTime.includes(':')) {
        const [hPrev, mPrev] = prevTime.split(':').map(Number);
        let [hNew, mNew] = newTime.split(':').map(Number);
        
        if (!isNaN(hPrev) && !isNaN(hNew) && !isNaN(mPrev) && !isNaN(mNew)) {
          let prevMins = hPrev * 60 + mPrev;
          let newMins = hNew * 60 + mNew;
          let diff = newMins - prevMins;
          let corrected = false;
          
          if (diff < -60 || diff > 360) {
            if (hNew + 12 < 24) {
              let cand1 = (hNew + 12) * 60 + mNew;
              let diff1 = cand1 - prevMins;
              if (diff1 >= 0 && diff1 <= 360) {
                hNew += 12;
                diff = diff1;
                corrected = true;
              }
            }
            if (!corrected && hNew - 12 >= 0) {
              let cand2 = (hNew - 12) * 60 + mNew;
              let diff2 = cand2 - prevMins;
              if (diff2 >= 0 && diff2 <= 360) {
                hNew -= 12;
                diff = diff2;
                corrected = true;
              }
            }
          }
          
          let nextHorario = newRows[startIndex].horario;
          if (corrected) {
             nextHorario = `${String(hNew).padStart(2, '0')}:${String(mNew).padStart(2, '0')}`;
          } else {
             if (diff < 0) diff += 24 * 60;
          }
          
          newRows[startIndex] = { ...newRows[startIndex], horario: nextHorario, frec: diff.toString() };
        }
      }
    }

    const startIndexForCascade = fieldChanged === 'horario' ? startIndex + 1 : startIndex;
    
    for (let i = Math.max(1, startIndexForCascade); i < newRows.length; i++) {
      if (newRows[i].frec === 'S.F.' || newRows[i].frec === 'I.F.') continue;
      
      const prevTime = getValidPrevTime(newRows, i);
      const currentFrec = parseInt(newRows[i].frec);
      
      if (prevTime && prevTime.includes(':') && !isNaN(currentFrec)) {
        const [hours, minutes] = prevTime.split(':').map(Number);
        if (!isNaN(hours) && !isNaN(minutes)) {
          const date = new Date(2000, 0, 1, hours, minutes);
          date.setMinutes(date.getMinutes() + currentFrec);
          
          const newHours = String(date.getHours()).padStart(2, '0');
          const newMinutes = String(date.getMinutes()).padStart(2, '0');
          newRows[i] = { ...newRows[i], horario: `${newHours}:${newMinutes}` };
        }
      }
    }
    return newRows;
  };

  const handleUpdateECO = (id: string, text: string) => {
    if (isReadOnly || !isAllowedToEdit) return;
    lastLocalEditRef.current = Date.now();
    setRows(prev => prev.map(r => r.id === id ? {
      ...r,
      eco: text,
      highlightColor: resolveEcoHighlight(r.eco, text, r.highlightColor, autobusEcosSet),
    } : r));
  };

  const handleToggleRuta = (id: string) => {
    if (isReadOnly || !isAllowedToEdit) return;
    lastLocalEditRef.current = Date.now();
    setRows(prev => prev.map(r => {
      if (r.id === id) {
        if (r.ruta === 'MEX') return { ...r, ruta: 'REY' };
        return { ...r, ruta: 'MEX' };
      }
      return r;
    }));
  };

  const handleOpenFrecSelector = (rowId: string, currentFrec: string) => {
    if (isReadOnly || !isAllowedToEdit) return;
    setSelectedRowIdForFrec(rowId);
    setInitialFrecForModal(currentFrec);
    setFrecModalVisible(true);
  };

  const handleApplyFrecConfirm = (val: string, isSF: boolean, isCascada: boolean) => {
    if (!selectedRowIdForFrec) return;
    const targetId = selectedRowIdForFrec;
    const newFrec = (val && String(val).trim() !== '') ? String(val).trim() : '15';
    lastLocalEditRef.current = Date.now();

    setRows(prevRows => {
      const rowIndex = prevRows.findIndex(r => r.id === targetId);
      if (rowIndex === -1) return prevRows;

      const updatedRows = prevRows.map((r, idx) =>
        idx === rowIndex ? { ...r, frec: isSF ? 'S.F.' : newFrec } : { ...r }
      );

      if (isSF) {
        return calculateTimes(updatedRows, rowIndex, 'frec');
      } else if (isCascada) {
        return calculateTimes(updatedRows, rowIndex, 'frec', newFrec);
      } else {
        return calculateTimes(updatedRows, rowIndex, 'frec');
      }
    });

    setFrecModalVisible(false);
    setSelectedRowIdForFrec(null);
  };

  const handleOpenObsModal = (rowId: string, currentObs: string) => {
    if (isReadOnly || !isAllowedToEdit) return;
    setSelectedRowIdForObs(rowId);
    setObsInputValue(currentObs || '');
    setObsModalVisible(true);
  };

  const handleSaveObs = () => {
    if (selectedRowIdForObs) {
      handleUpdateField(selectedRowIdForObs, 'observaciones', obsInputValue);
    }
    setObsModalVisible(false);
    setSelectedRowIdForObs(null);
  };

  const handleUpdateField = (id: string, field: 'frec' | 'horario' | 'eco' | 'ruta' | 'observaciones' | 'pax' | 'aborx', text: string) => {
    if (isReadOnly || !isAllowedToEdit) return;
    lastLocalEditRef.current = Date.now();
    let formattedText = text;
    if (field === 'horario' && text.length === 4 && !text.includes(':')) {
      formattedText = `${text.substring(0, 2)}:${text.substring(2, 4)}`;
    }
    if (field === 'eco') {
      formattedText = text.replace(/[^0-9]/g, '');
    } else if (field === 'pax' || field === 'aborx') {
      let clean = text.replace(/[^0-9]/g, '').slice(0, 2);
      if (clean !== '') {
        let num = parseInt(clean, 10);
        if (num >= 60) {
          clean = clean.slice(0, 1);
          if (parseInt(clean, 10) >= 60) clean = '';
        }
      }
      formattedText = clean;
    }
    setRows(prevRows => {
      const rowIndex = prevRows.findIndex(r => r.id === id);
      if (rowIndex === -1) return prevRows;
      const updatedRows = prevRows.map(r => {
        if (r.id === id) {
          let modified = { ...r, [field]: formattedText };
          if (field === 'eco') {
            modified.highlightColor = resolveEcoHighlight(r.eco, formattedText, r.highlightColor, autobusEcosSet);
          }
          if (field === 'ruta' && formattedText === 'REY') modified.frec = 'S.F.';
          return modified;
        }
        return { ...r };
      });
      if (field === 'frec' || field === 'horario') {
        return calculateTimes(updatedRows, rowIndex, field);
      }
      return updatedRows;
    });
  };

  // Seguro PAX >= ABORX al salir de la casilla
  const handleValidatePaxAborx = (id: string, sourceField: 'pax' | 'aborx') => {
    if (!showAborx || isReadOnly || !isAllowedToEdit) return;
    const target = rows.find(r => r.id === id);
    if (!target || target.isGhost) return;

    const aborxStr = String(target.aborx ?? '').trim();
    const paxStr = String(target.pax ?? '').trim();
    if (!aborxStr) return;

    const aborxNum = parseInt(aborxStr, 10);
    if (isNaN(aborxNum) || aborxNum <= 0) return;

    if (paxStr === '') {
      // Si el usuario estaba en PAX y lo dejó vacío o borró con ABORX > 0, no forzamos hasta guardar si apenas venía de ABORX
      if (sourceField === 'pax') {
        lastLocalEditRef.current = Date.now();
        setRows(prev => prev.map(r => r.id === id ? { ...r, pax: String(aborxNum) } : r));
        Alert.alert(
          'Seguro PAX ≥ ABORX',
          `En el turno #${target.no}, PAX debe ser igual o mayor que ABORX (${aborxNum}). Se ajustó PAX a ${aborxNum}.`
        );
      }
      return;
    }

    const paxNum = parseInt(paxStr, 10);
    if (!isNaN(paxNum) && paxNum < aborxNum) {
      lastLocalEditRef.current = Date.now();
      setRows(prev => prev.map(r => r.id === id ? { ...r, pax: String(aborxNum) } : r));
      Alert.alert(
        'Seguro PAX ≥ ABORX',
        `En el turno #${target.no}, PAX (${paxNum}) nunca puede ser menor que ABORX (${aborxNum}). Se ajustó PAX a ${aborxNum}.`
      );
    }
  };

  const findInvalidPaxAborxRow = (list: any[]) => {
    if (!showAborx) return null;
    for (const r of list) {
      if (r.isGhost) continue;
      const aborxStr = String(r.aborx ?? '').trim();
      if (!aborxStr) continue;
      const aborxNum = parseInt(aborxStr, 10);
      if (isNaN(aborxNum) || aborxNum <= 0) continue;
      const paxStr = String(r.pax ?? '').trim();
      const paxNum = paxStr === '' ? NaN : parseInt(paxStr, 10);
      if (isNaN(paxNum) || paxNum < aborxNum) {
        return { row: r, aborxNum, paxStr };
      }
    }
    return null;
  };

  const handleAdjustTime = (id: string, minutesToAdd: number) => {
    if (isReadOnly || !isAllowedToEdit) return;
    const rowIndex = rows.findIndex(r => r.id === id);
    if (rowIndex === -1) return;
    const currentRow = rows[rowIndex];
    if (!currentRow.horario || !currentRow.horario.includes(':')) return;
    
    const [h, m] = currentRow.horario.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return;
    
    const date = new Date(2000, 0, 1, h, m);
    date.setMinutes(date.getMinutes() + minutesToAdd);
    
    const newH = String(date.getHours()).padStart(2, '0');
    const newM = String(date.getMinutes()).padStart(2, '0');
    
    handleUpdateField(id, 'horario', `${newH}:${newM}`);
  };

  const handleRemoveRow = (id: string) => {
    if (isReadOnly || !isAllowedToEdit) return;
    swipeableRefs.current.get(id)?.close();
    Alert.alert('Eliminar Turno', '¿Seguro que quieres eliminar este turno?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => {
          lastLocalEditRef.current = Date.now();
          setRows(prevRows => {
            const index = prevRows.findIndex(r => r.id === id);
            if (index === -1) return prevRows;
            const newRows = prevRows.filter(r => r.id !== id);
            return calculateTimes(newRows, Math.max(0, index - 1), 'frec');
          });
          showToast('Turno Eliminado');
      }}
    ]);
  };

  const handleApplyColor = (id: string) => {
    if (isReadOnly || !activeColor) return;
    lastLocalEditRef.current = Date.now();
    if (activeColor === 'eraser') {
      setRows(prev => prev.map(r => r.id === id ? { ...r, highlightColor: null } : r));
      return;
    }
    setRows(prev => prev.map(r => r.id === id ? { ...r, highlightColor: r.highlightColor === activeColor ? null : activeColor } : r));
  };

  const handleInsertRow = (index: number) => {
    if (isReadOnly || !isAllowedToEdit) return;
    lastLocalEditRef.current = Date.now();
    setRows(prevRows => {
      const prevFrec = prevRows[index] ? (prevRows[index].frec === 'I.F.' ? '15' : prevRows[index].frec) : '15';
      const newRow = { id: Date.now().toString() + Math.random().toString(36).slice(2, 6), no: 0, frec: prevFrec, horario: '--:--', eco: '', ruta: 'MEX', observaciones: '', pax: '', aborx: '' };
      const newRows = [...prevRows];
      newRows.splice(index + 1, 0, newRow);
      return calculateTimes(newRows, index, 'frec');
    });
    showToast('Turno Agregado');
  };

  const handleDuplicateRound = () => {
    if (isReadOnly || !isAllowedToEdit) return;
    const currentRows = [...rows];
    if (currentRows.length === 0) return;
    
    // Identificar el inicio de la última vuelta (recorriendo de abajo hacia arriba hasta encontrar un ECO repetido)
    let seenEcos = new Set();
    let startCloneIndex = 0;

    for (let i = currentRows.length - 1; i >= 0; i--) {
      const r = currentRows[i];
      const ecoStr = (r.eco || '').trim();
      
      if (ecoStr) {
        // Ignoramos autobuses (detectados por tipo en BD) y S.F. para la detección de la vuelta
        const isAutobus = isAutobusEco(r.eco, autobusEcosSet);
        const isSF = r.frec?.toUpperCase() === 'S.F.';
        
        if (!isAutobus && !isSF) {
          if (seenEcos.has(ecoStr)) {
            // Ya vimos este ECO, significa que aquí empieza la vuelta anterior
            startCloneIndex = i + 1;
            break;
          }
          seenEcos.add(ecoStr);
        }
      }
    }

    let rowsToClone = currentRows.slice(startCloneIndex);

    // Filtrar autobuses reales (BD) y unidades con S.F. al momento de clonar
    rowsToClone = rowsToClone.filter(r => !isAutobusEco(r.eco, autobusEcosSet) && r.frec?.toUpperCase() !== 'S.F.');
    
    if (rowsToClone.length === 0) {
      Alert.alert('Aviso', 'No hay unidades válidas en la última vuelta para duplicar (todas son autobuses o S.F.).');
      return;
    }

    // Determinar el número de vuelta basado en las apariciones del primer ECO clonado en el historial completo
    let roundNumber = 2;
    const firstEcoToClone = rowsToClone.find(r => (r.eco || '').trim())?.eco;
    if (firstEcoToClone) {
      const appearances = currentRows.filter(r => r.eco === firstEcoToClone).length;
      roundNumber = appearances + 1;
    }

    const lastRoundFrec = currentRows[currentRows.length - 1].frec === 'I.F.' ? '15' : currentRows[currentRows.length - 1].frec;

    const newRows = rowsToClone.map((r, index) => {
      const isStartOfRound = (index === 0);
      return {
        ...r,
        id: Date.now().toString() + '_' + index,
        no: currentRows.length + index + 1,
        frec: lastRoundFrec,
        horario: '--:--',
        observaciones: isStartOfRound ? `Vuelta ${roundNumber}` : '',
        pax: '',
        aborx: '',
        highlightColor: null
      };
    });

    lastLocalEditRef.current = Date.now();
    const combinedRows = [...currentRows, ...newRows];
    setRows(calculateTimes(combinedRows, currentRows.length - 1, 'frec'));
  };

  const handleAddRow = () => {
    if (isReadOnly || !isAllowedToEdit) return;
    lastLocalEditRef.current = Date.now();
    setRows(prevRows => {
      const lastRow = prevRows[prevRows.length - 1];
      const prevFrec = lastRow ? (lastRow.frec === 'I.F.' ? '15' : lastRow.frec) : '15';
      const newRow = { id: Date.now().toString() + Math.random().toString(36).slice(2, 6), no: (lastRow?.no || 0) + 1, frec: prevFrec, horario: '--:--', eco: '', ruta: 'MEX', observaciones: '', pax: '', aborx: '' };
      return calculateTimes([...prevRows, newRow], Math.max(0, prevRows.length - 1), 'frec');
    });
  };

  const handleSaveOTP = async () => {
    const invalid = findInvalidPaxAborxRow(rows);
    if (invalid) {
      Alert.alert(
        'Seguro PAX ≥ ABORX',
        `En el turno #${invalid.row.no}, PAX (${invalid.paxStr || 'vacío'}) no puede ser menor que ABORX (${invalid.aborxNum}). Corrige el valor antes de guardar.`
      );
      return;
    }
    savingRef.current = true;
    setSaving(true);
    let errorObj = null;
    const targetId = activeRolIdRef.current || activeRolId || (rol_id as string);

    if (targetId) {
      const { error } = await supabase.from('roles_del_dia').update({ rows: rows }).eq('id', targetId);
      errorObj = error;
    } else {
      // Creando nuevo OTP
      const { data: sourceData } = await supabase.from('roles_del_dia').select('plantilla_base_id').eq('id', source_rol_id).single();
      let currentUser = await AsyncStorage.getItem('apolo11_user_name');
      if (!currentUser || currentUser.toLowerCase() === 'tablerista') {
        try {
          const { data: uData } = await supabase.auth.getUser();
          if (uData?.user) {
            const { data: prof } = await supabase.from('profiles').select('username, nombre').eq('id', uData.user.id).single();
            currentUser = prof?.username || prof?.nombre || (uData.user.email ? uData.user.email.split('@')[0] : 'Emiliano');
            if (currentUser) await AsyncStorage.setItem('apolo11_user_name', currentUser);
          } else {
            currentUser = 'Emiliano';
          }
        } catch {
          currentUser = 'Emiliano';
        }
      }
      
      let finalPlantillaId = sourceData?.plantilla_base_id || null;
      if (base_chequeo) {
        // Buscar si existe una plantilla base con el nombre de la base de chequeo
        const { data: bData } = await supabase.from('plantillas_predeterminadas').select('id').ilike('name', `%${base_chequeo}%`).limit(1).single();
        if (bData) {
          finalPlantillaId = bData.id;
        }
      }

      const newOTP = {
        fecha: getLocalDateISO(),
        plantilla_base_id: finalPlantillaId,
        creado_por: `[OTP] ${currentUser} | ${plantillaName} | ${tipoRolName}`, // Guardar nombre y tipo de rol para que isIndios funcione
        rows: rows
      };

      const { data: inserted, error } = await supabase.from('roles_del_dia').insert([newOTP]).select('id').single();
      if (inserted && !error) {
        activeRolIdRef.current = inserted.id;
        setActiveRolId(inserted.id);
      }
      errorObj = error;
    }

    savingRef.current = false;
    setSaving(false);
    if (errorObj) {
      Alert.alert('Error al guardar', errorObj.message);
    } else {
      router.replace('/(tabs)/otp');
    }
  };

  const exportToWhatsApp = async () => {
    const invalid = findInvalidPaxAborxRow(rows);
    if (invalid) {
      Alert.alert(
        'Seguro PAX ≥ ABORX',
        `En el turno #${invalid.row.no}, PAX (${invalid.paxStr || 'vacío'}) no puede ser menor que ABORX (${invalid.aborxNum}). Corrige el valor antes de exportar.`
      );
      return;
    }
    let cleanTablerista = creadorName.replace('[OTP] ', '').trim();
    if (!cleanTablerista || cleanTablerista.toLowerCase() === 'tablerista') {
      cleanTablerista = 'Emiliano';
    }
    const webPayload = {
      type: 'OTP' as const,
      title: 'PROYECCIÓN DE SERVICIO',
      baseName: plantillaName,
      rolName: tipoRolName,
      tablerista: cleanTablerista,
      fechaStr: new Date().toLocaleDateString('es-MX'),
      baseColor,
      isIndios,
      isLagos,
      showRuta,
      showPax,
      showAborx,
      unidadesMap,
      rows,
    };

    if (Platform.OS === 'web') {
      await shareCapturedReportImage('', 'Compartir Proyección OTP', webPayload);
      return;
    }

    setIsExporting(true);
    setTimeout(async () => {
      if (!viewShotRef.current) {
        setIsExporting(false);
        return;
      }
      try {
        const uri = await captureRef(viewShotRef, {
          format: 'png',
          quality: 0.95,
          result: 'tmpfile',
          useRenderInContext: true,
        });
        setIsExporting(false);
        await shareCapturedReportImage(uri, 'Compartir Proyección OTP');
      } catch (error) {
        console.error('Error generando imagen OTP:', error);
        setIsExporting(false);
        Alert.alert('Error', 'No se pudo generar la imagen.');
      }
    }, 600);
  };

  // Cálculo de Frecuencia Promedio, Pasajeros Totales, Total ABORX, Capacidad Proyectada, Autobuses detectados y Mapa de Unidades
  const { frecPromedioMin, pasajerosTotales, totalAborx, capacidadRestante, proyeccionTotalPax, unidadesMap, autobusEcosSet, autobusesCount, totalUnidadesCount } = React.useMemo(() => {
    const busSet = buildAutobusSet(unidadesList);
    // Construir mapa de unidades por número ECO para búsqueda rápida O(1)
    const uMap: { [ecoNum: string]: number } = {};
    (unidadesList || []).forEach(u => {
      const numStr = String(u.numero || '').replace(/[^0-9]/g, '');
      if (numStr) {
        const cap = Number(u.capacidad || u.pasajeros || u.aforo || u.asientos || 0);
        if (cap > 0) {
          uMap[numStr] = cap;
        }
      }
    });

    if (!rows || rows.length === 0) {
      return { frecPromedioMin: 0, pasajerosTotales: 0, totalAborx: 0, capacidadRestante: 0, proyeccionTotalPax: 0, unidadesMap: uMap, autobusEcosSet: busSet, autobusesCount: 0, totalUnidadesCount: 0 };
    }

    const activeUnidadesSet = new Set(
      rows.filter(r => !r.isGhost && cleanEcoNum(r.eco)).map(r => cleanEcoNum(r.eco))
    );
    const activeAutobusesSet = new Set(
      Array.from(activeUnidadesSet).filter(ecoNum => busSet.has(ecoNum))
    );

    // 1. Calcular Pasajeros Totales (PAX ya es el total final) y Total ABORX aparte (informativo)
    const totalPax = rows.reduce((acc, r) => {
      const p = parseInt(String(r.pax || '').replace(/[^0-9]/g, ''));
      return acc + (!isNaN(p) ? p : 0);
    }, 0);

    const sumAborx = rows.reduce((acc, r) => {
      const a = parseInt(String(r.aborx || '').replace(/[^0-9]/g, ''));
      return acc + (!isNaN(a) ? a : 0);
    }, 0);

    // 2. Encontrar el índice de la última unidad que tenga escritos pasajeros (> 0 o texto numérico válido)
    let lastPaxIndex = -1;
    for (let i = rows.length - 1; i >= 0; i--) {
      const pStr = String(rows[i].pax || '').trim();
      const p = parseInt(pStr.replace(/[^0-9]/g, ''));
      if (pStr !== '' && !isNaN(p)) {
        lastPaxIndex = i;
        break;
      }
    }

    // Si todavía ninguna unidad tiene pasajeros escritos, tomamos la última unidad del listado
    const targetIndex = lastPaxIndex !== -1 ? lastPaxIndex : rows.length - 1;

    // 3. Tomar los últimos 7 turnos (incluyendo unidades con marcatextos sin discriminación) desde targetIndex hacia arriba
    const startIndex = Math.max(0, targetIndex - 6);
    const last7Turns = rows.slice(startIndex, targetIndex + 1);
    
    // Sumar los minutos de carga (frec) y dividir entre la cantidad de turnos tomada (hasta 7)
    const countTurns = last7Turns.length;
    const sumFrec = last7Turns.reduce((acc, r) => {
      const f = parseInt(String(r.frec || '0').replace(/[^0-9]/g, ''));
      return acc + (!isNaN(f) ? f : 0);
    }, 0);

    const frecProm = countTurns > 0 ? Math.round(sumFrec / countTurns) : 0;

    // 4. Calcular la capacidad restante de todas las unidades que aún no han entrado a cargar (sin pax registrado)
    let capRest = 0;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r.pax || String(r.pax).trim() === '') {
        const ecoNum = String(r.eco || '').replace(/[^0-9]/g, '');
        if (ecoNum && uMap[ecoNum]) {
          capRest += uMap[ecoNum];
        }
      }
    }

    return { 
      frecPromedioMin: frecProm, 
      pasajerosTotales: totalPax,
      totalAborx: sumAborx,
      capacidadRestante: capRest,
      proyeccionTotalPax: totalPax + capRest,
      unidadesMap: uMap,
      autobusEcosSet: busSet,
      autobusesCount: activeAutobusesSet.size,
      totalUnidadesCount: activeUnidadesSet.size,
    };
  }, [rows, unidadesList]);

  const renderTurnoIndicator = (row: any, isDark: boolean = false, isExport: boolean = false) => {
    return (
      <View style={{ flex: 0.4, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={[
          styles.td, 
          { fontWeight: 'bold' }, 
          isDark && { color: theme.text },
          isExport && { color: '#0f172a' }
        ]}>
          {row.no}
        </Text>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#8b5cf6" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Feather name="arrow-left" size={24} color={theme.primary} />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={[styles.title, { color: theme.text }]}>OTP - {plantillaName}</Text>
            {tipoRolName ? <Text style={{ fontSize: 11, color: theme.textMuted, fontWeight: 'bold' }}>Rol: {tipoRolName}</Text> : null}
            
            {lastSavedTime ? <Text style={{ fontSize: 10, color: '#10b981', fontWeight: 'bold' }}>⚡ Guardado {lastSavedTime}</Text> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: syncStatus === 'online' ? '#10b981' : syncStatus === 'syncing' ? '#3b82f6' : '#f59e0b', marginRight: 4 }} />
              <Text style={{ fontSize: 10, color: theme.textMuted }}>
                {syncStatus === 'online' ? 'En línea' : syncStatus === 'syncing' ? 'Sincronizando...' : 'Sin conexión (Guardando local)'}
              </Text>
            </View>

          </View>
          <View style={{ width: 32 }} />
        </View>

        {!isExporting && (
          <View style={{ paddingHorizontal: 15, paddingTop: 6, paddingBottom: 5 }}>
            

            <View style={{ backgroundColor: theme.primary, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, shadowColor: '#000', shadowOffset: {width: 0, height: 3}, shadowOpacity: 0.15, shadowRadius: 4, elevation: 3 }}>
              {/* Hilera 1: Datos en vivo (Minimalista) */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 2, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.15)' }}>
                <View style={{ alignItems: 'center', flex: 1 }}>
                  <Text style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: 6.5, fontWeight: 'bold' }}>FREC. PROM.</Text>
                  <Text style={{ color: theme.headerText, fontSize: 9.5, fontWeight: 'bold' }}>
                    {rows.length > 0 ? `${frecPromedioMin} min` : '--'}
                  </Text>
                </View>
                <View style={{ width: 1, height: 15, backgroundColor: 'rgba(255, 255, 255, 0.3)', opacity: 0.4 }} />
                <View style={{ alignItems: 'center', flex: 1 }}>
                  <Text style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: 6.5, fontWeight: 'bold' }}>T. AUTOBUSES</Text>
                  <Text style={{ color: theme.headerText, fontSize: 9.5, fontWeight: 'bold' }}>
                    {autobusesCount} / {totalUnidadesCount}
                  </Text>
                </View>
                <View style={{ width: 1, height: 15, backgroundColor: 'rgba(255, 255, 255, 0.3)', opacity: 0.4 }} />
                <View style={{ alignItems: 'center', flex: 1 }}>
                  <Text style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: 6.5, fontWeight: 'bold' }}>PAX ABORDADOS</Text>
                  <Text style={{ color: theme.headerText, fontSize: 9.5, fontWeight: 'bold' }}>
                    {pasajerosTotales}
                  </Text>
                </View>
              </View>

              {/* Hilera 2: Proyección y Cierre (Promedio del Día, Capacidad Proyectada y Total ABORX si aplica) */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingTop: 2 }}>
                <View style={{ alignItems: 'center', flex: 1 }}>
                  <Text style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: 6.5, fontWeight: 'bold' }}>PROM. DEL DÍA</Text>
                  <Text style={{ color: theme.headerText, fontSize: 9.5, fontWeight: 'bold' }}>
                    {paxPromedioDia > 0 ? `${paxPromedioDia} pax` : '--'}
                  </Text>
                </View>
                <View style={{ width: 1, height: 15, backgroundColor: 'rgba(255, 255, 255, 0.3)', opacity: 0.4 }} />
                <View style={{ alignItems: 'center', flex: 1 }}>
                  <Text style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: 6.5, fontWeight: 'bold' }}>CAP. PROYECTADA</Text>
                  <Text style={{ color: theme.headerText, fontSize: 9.5, fontWeight: 'bold' }}>
                    {proyeccionTotalPax} pax
                  </Text>
                </View>
                {showAborx && (
                  <>
                    <View style={{ width: 1, height: 15, backgroundColor: 'rgba(255, 255, 255, 0.3)', opacity: 0.4 }} />
                    <View style={{ alignItems: 'center', flex: 1 }}>
                      <Text style={{ color: 'rgba(255, 255, 255, 0.85)', fontSize: 6.5, fontWeight: 'bold' }}>TOTAL ABORX</Text>
                      <Text style={{ color: theme.headerText, fontSize: 9.5, fontWeight: 'bold' }}>
                        {totalAborx} pax
                      </Text>
                    </View>
                  </>
                )}
              </View>
            </View>
          </View>
        )}

        {!isExporting && (
          <View style={{ flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 6, backgroundColor: theme.surface, borderBottomWidth: 1, borderBottomColor: theme.border, alignItems: 'center' }}>
            <View style={{ flex: showRuta && showAborx ? 0.35 : 0.4 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.textMuted}]}>NO.</Text></View>
            <View style={{ flex: showRuta && showAborx ? 0.5 : 0.55, paddingHorizontal: 1 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.textMuted}]}>FREC</Text></View>
            <View style={{ flex: showRuta && showAborx ? 0.8 : 0.85, paddingHorizontal: 1 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.textMuted}]}>HORA</Text></View>
            <View style={{ flex: showRuta && showAborx ? 0.78 : 0.85, paddingHorizontal: 1 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.text}]}>ECO</Text></View>
            {showRuta && <View style={{ flex: showAborx ? 0.65 : 0.75, paddingHorizontal: 1 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.textMuted}]}>RUTA</Text></View>}
            {showAborx && <View style={{ flex: showRuta ? 0.55 : 0.6, paddingHorizontal: 1 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.primary}]}>ABORX</Text></View>}
            {showPax && <View style={{ flex: showRuta && showAborx ? 0.52 : 0.58, paddingHorizontal: 1 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.textMuted}]}>PAX</Text></View>}
            <View style={{ flex: showRuta && showAborx ? 0.42 : 0.5, paddingHorizontal: 1 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.textMuted}]}>OBS</Text></View>
          </View>
        )}

        
        {isExporting ? (
          <ScrollView horizontal style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={undefined} onScrollBeginDrag={() => setExpandedRowId(null)}>
              <ViewShot ref={viewShotRef} options={{ format: 'png', quality: 0.95, result: 'tmpfile', useRenderInContext: true }} style={{ width: 900, backgroundColor: '#FFFFFF' }}>
                <View style={{ width: 900, backgroundColor: '#FFFFFF', padding: 20 }}>
                    {/* Header de Exportación OTP */}
                    <View style={{ backgroundColor: '#ffffff', borderRadius: 8, paddingHorizontal: 20, paddingVertical: 15, marginBottom: 15, borderTopWidth: 6, borderColor: baseColor, shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.1, shadowRadius: 2, elevation: 2 }}>
                      
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: tipoRolName ? 5 : 10 }}>
                        <Text style={{ color: '#64748b', fontSize: 22, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1, marginRight: 15 }}>
                          PROYECCIÓN DE SERVICIO
                        </Text>
                        <View style={{ backgroundColor: baseColor, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 25 }}>
                          <Text style={{ color: '#ffffff', fontSize: 24, fontWeight: '900', letterSpacing: 0.5 }}>{plantillaName?.toUpperCase()}</Text>
                        </View>
                      </View>
                      
                      {tipoRolName ? (
                        <Text style={{ color: '#475569', fontSize: 16, fontWeight: 'bold', textAlign: 'center', marginBottom: 10 }}>
                          Rol: {tipoRolName}
                        </Text>
                      ) : null}

                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 5, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f1f5f9' }}>
                        <Text style={{ color: '#94a3b8', fontSize: 14, fontWeight: 'bold' }}>
                          Sistema Saturno V | Tablerista: {(() => {
                            let name = creadorName.replace('[OTP] ', '').trim();
                            if (!name || name.toLowerCase() === 'tablerista') return 'Emiliano';
                            return name;
                          })()}
                        </Text>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={{ color: '#000000', fontSize: 14, fontWeight: 'bold' }}>
                            Fecha: {new Date().toLocaleDateString('es-MX')}
                          </Text>
                          <Text style={{ color: '#64748b', fontSize: 11, fontWeight: '600', marginTop: 1 }}>
                            {['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][new Date().getDay()]}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Tabla de Exportación 2 Columnas */}
                    <View style={{ flexDirection: 'row', gap: 40 }}>
                      
                      {/* Columna Izquierda */}
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', backgroundColor: baseColor, borderBottomWidth: 2, borderColor: theme.text, paddingVertical: 8, marginBottom: 8, alignItems: 'flex-end' }}>
                          <Text style={{ flex: 0.4, color: '#ffffff', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>NO.</Text>
                          <Text style={{ flex: 0.5, color: '#ffffff', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>FREC</Text>
                          <Text style={{ flex: 0.8, color: '#ffffff', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>HORA</Text>
                          <Text style={{ flex: 0.8, color: '#ffffff', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>ECO</Text>
                          {showRuta && <Text style={{ flex: 0.7, color: '#ffffff', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>RUTA</Text>}
                          {showAborx && <Text style={{ flex: 0.65, color: '#ffffff', fontWeight: '900', fontSize: 10, textAlign: 'center' }}>ABORX</Text>}
                          {showPax && <Text style={{ flex: 0.5, color: '#ffffff', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>PAX</Text>}
                          <Text style={{ flex: showRuta && showAborx ? 1.3 : showAborx ? 1.7 : 2.2, color: '#ffffff', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>OBS</Text>
                        </View>
                        {rows.slice(0, Math.ceil(rows.length / 2)).map((row) => (
                          <View key={row.id} style={[{ flexDirection: 'row', backgroundColor: row.highlightColor ? `${row.highlightColor}60` : 'transparent', borderBottomWidth: 1, borderColor: baseColor, paddingVertical: 6, alignItems: 'center' }, row.es_manual && { borderWidth: 2, borderColor: '#ef4444', borderStyle: 'dashed', borderRadius: 4, marginVertical: 2 }, row.isGhost && { opacity: 0.35 }]}>
                            {renderTurnoIndicator(row, false, true)}
                            <Text style={{ flex: 0.5, color: baseColor, fontSize: 13, textAlign: 'center', fontWeight: '900' }}>{row.frec}</Text>
                            <Text style={{ flex: 0.8, color: '#000000', fontSize: 13, textAlign: 'center', fontWeight: '900' }}>{row.horario}</Text>
                            <Text style={{ flex: 0.8, color: '#0f172a', fontSize: 13, textAlign: 'center', fontWeight: '900' }}>{row.eco || '-'}</Text>
                            {showRuta && <Text style={{ flex: 0.7, color: row.ruta === 'MEX' ? '#008000' : row.ruta === 'REY' ? '#D22B2B' : '#4B0082', fontSize: 11, textAlign: 'center', fontWeight: '900' }}>{row.ruta || '-'}</Text>}
                            {showAborx && (
                              <View style={{ flex: 0.65, alignItems: 'center', justifyContent: 'center' }}>
                                <Text style={{ color: baseColor, fontSize: 13, textAlign: 'center', fontWeight: '900' }}>
                                  {row.aborx || '-'}
                                </Text>
                              </View>
                            )}
                            {showPax && (
                              <View style={{ flex: 0.5, alignItems: 'center', justifyContent: 'center' }}>
                                <Text style={{ color: '#0f172a', fontSize: 13, textAlign: 'center', fontWeight: '900' }}>
                                  {row.pax || '-'}
                                </Text>
                              </View>
                            )}
                            <View style={{ flex: showRuta && showAborx ? 1.3 : showAborx ? 1.7 : 2.2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
                              {row.observaciones ? (
                                <Text style={{ color: '#0f172a', fontSize: 11, textAlign: 'center', flexShrink: 1, flexWrap: 'wrap', fontWeight: '900' }}>
                                  {row.observaciones}
                                </Text>
                              ) : null}
                              {showPax && (() => {
                                const ecoClean = String(row.eco || '').replace(/[^0-9]/g, '');
                                const unitCap = ecoClean ? (unidadesMap[ecoClean] || 0) : 0;
                                const hasWrittenPax = row.pax !== undefined && row.pax !== null && String(row.pax).trim() !== '';
                                const numPax = hasWrittenPax ? parseInt(String(row.pax).replace(/[^0-9]/g, '')) : 0;
                                const progress = unitCap > 0 ? Math.min(100, Math.round((numPax / unitCap) * 100)) : 0;
                                const extra = unitCap > 0 && numPax > unitCap ? numPax - unitCap : 0;
                                if (!hasWrittenPax || unitCap <= 0) return null;
                                return (
                                  <View style={{ marginTop: row.observaciones ? 3 : 0, width: '92%', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 7.5, color: '#475569', marginBottom: 1, fontWeight: '900' }}>{numPax} de {unitCap}</Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
                                      <View style={{ flex: 1, height: 3, backgroundColor: '#e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
                                        <View style={{ width: `${progress}%`, height: '100%', backgroundColor: progress >= 100 ? '#10b981' : '#3b82f6', borderRadius: 2 }} />
                                      </View>
                                      {extra > 0 && (
                                        <Text style={{ fontSize: 8, color: '#eab308', fontWeight: '900', marginLeft: 4 }}>+{extra}</Text>
                                      )}
                                    </View>
                                  </View>
                                );
                              })()}
                            </View>
                          </View>
                        ))}
                      </View>

                      {/* Columna Derecha */}
                      {rows.length > 1 && (
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', backgroundColor: baseColor, borderBottomWidth: 2, borderColor: theme.text, paddingVertical: 8, marginBottom: 8, alignItems: 'flex-end' }}>
                            <Text style={{ flex: 0.4, color: '#ffffff', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>NO.</Text>
                            <Text style={{ flex: 0.5, color: '#ffffff', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>FREC</Text>
                            <Text style={{ flex: 0.8, color: '#ffffff', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>HORA</Text>
                            <Text style={{ flex: 0.8, color: '#ffffff', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>ECO</Text>
                            {showRuta && <Text style={{ flex: 0.7, color: '#ffffff', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>RUTA</Text>}
                            {showAborx && <Text style={{ flex: 0.65, color: '#ffffff', fontWeight: '900', fontSize: 10, textAlign: 'center' }}>ABORX</Text>}
                            {showPax && <Text style={{ flex: 0.5, color: '#ffffff', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>PAX</Text>}
                            <Text style={{ flex: showRuta && showAborx ? 1.3 : showAborx ? 1.7 : 2.2, color: '#ffffff', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>OBS</Text>
                          </View>
                          {rows.slice(Math.ceil(rows.length / 2)).map((row) => (
                            <View key={row.id} style={[{ flexDirection: 'row', backgroundColor: row.highlightColor ? `${row.highlightColor}60` : 'transparent', borderBottomWidth: 1, borderColor: baseColor, paddingVertical: 6, alignItems: 'center' }, row.es_manual && { borderWidth: 2, borderColor: '#ef4444', borderStyle: 'dashed', borderRadius: 4, marginVertical: 2 }, row.isGhost && { opacity: 0.35 }]}>
                              {renderTurnoIndicator(row, false, true)}
                              <Text style={{ flex: 0.5, color: baseColor, fontSize: 13, textAlign: 'center', fontWeight: '900' }}>{row.frec}</Text>
                              <Text style={{ flex: 0.8, color: '#000000', fontSize: 13, textAlign: 'center', fontWeight: '900' }}>{row.horario}</Text>
                              <Text style={{ flex: 0.8, color: '#0f172a', fontSize: 13, textAlign: 'center', fontWeight: '900' }}>{row.eco || '-'}</Text>
                              {showRuta && <Text style={{ flex: 0.7, color: row.ruta === 'MEX' ? '#008000' : row.ruta === 'REY' ? '#D22B2B' : '#4B0082', fontSize: 11, textAlign: 'center', fontWeight: '900' }}>{row.ruta || '-'}</Text>}
                              {showAborx && (
                              <View style={{ flex: 0.65, alignItems: 'center', justifyContent: 'center' }}>
                                <Text style={{ color: baseColor, fontSize: 13, textAlign: 'center', fontWeight: '900' }}>
                                  {row.aborx || '-'}
                                </Text>
                              </View>
                              )}
                              {showPax && (
                              <View style={{ flex: 0.5, alignItems: 'center', justifyContent: 'center' }}>
                                <Text style={{ color: '#0f172a', fontSize: 13, textAlign: 'center', fontWeight: '900' }}>
                                  {row.pax || '-'}
                                </Text>
                              </View>
                              )}
                              <View style={{ flex: showRuta && showAborx ? 1.3 : showAborx ? 1.7 : 2.2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
                                {row.observaciones ? (
                                  <Text style={{ color: '#0f172a', fontSize: 11, textAlign: 'center', flexShrink: 1, flexWrap: 'wrap', fontWeight: '900' }}>
                                    {row.observaciones}
                                  </Text>
                                ) : null}
                                {showPax && (() => {
                                  const ecoClean = String(row.eco || '').replace(/[^0-9]/g, '');
                                  const unitCap = ecoClean ? (unidadesMap[ecoClean] || 0) : 0;
                                  const hasWrittenPax = row.pax !== undefined && row.pax !== null && String(row.pax).trim() !== '';
                                  const numPax = hasWrittenPax ? parseInt(String(row.pax).replace(/[^0-9]/g, '')) : 0;
                                  const progress = unitCap > 0 ? Math.min(100, Math.round((numPax / unitCap) * 100)) : 0;
                                  const extra = unitCap > 0 && numPax > unitCap ? numPax - unitCap : 0;
                                  if (!hasWrittenPax || unitCap <= 0) return null;
                                  return (
                                    <View style={{ marginTop: row.observaciones ? 3 : 0, width: '92%', alignItems: 'center' }}>
                                      <Text style={{ fontSize: 7.5, color: '#475569', marginBottom: 1, fontWeight: '900' }}>{numPax} de {unitCap}</Text>
                                      <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
                                        <View style={{ flex: 1, height: 3, backgroundColor: '#e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
                                          <View style={{ width: `${progress}%`, height: '100%', backgroundColor: progress >= 100 ? '#10b981' : '#3b82f6', borderRadius: 2 }} />
                                        </View>
                                        {extra > 0 && (
                                          <Text style={{ fontSize: 8, color: '#eab308', fontWeight: '900', marginLeft: 4 }}>+{extra}</Text>
                                        )}
                                      </View>
                                    </View>
                                  );
                                })()}
                              </View>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>

                    {/* Frecuencia Promedio, Total ABORX y Total de Pasajeros en Exportación */}
                    <View style={{ marginTop: 20, flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 2, borderColor: baseColor, paddingTop: 10 }}>
                      <Text style={{ color: baseColor, fontSize: 17, fontWeight: '900' }}>
                        FREC. PROMEDIO: {frecPromedioMin} MIN
                      </Text>
                      {showAborx && (
                        <Text style={{ color: baseColor, fontSize: 17, fontWeight: '900' }}>
                          TOTAL ABORX: {totalAborx}
                        </Text>
                      )}
                      <Text style={{ color: baseColor, fontSize: 17, fontWeight: '900' }}>
                        TOTAL PASAJEROS: {pasajerosTotales}
                      </Text>
                    </View>
                </View>
              </ViewShot>
            </ScrollView>
          </ScrollView>
        ) : (
          <FlatList
            data={rows}
            extraData={rows}
            keyExtractor={item => item.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.content, { backgroundColor: theme.background }]}
            onScrollBeginDrag={() => setExpandedRowId(null)}
            initialNumToRender={20}
            maxToRenderPerBatch={15}
            windowSize={7}
            removeClippedSubviews={Platform.OS !== 'web'}
            renderItem={({ item: row, index }) => {
              const renderRightActions = () => (
                <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 4, marginLeft: 6 }}>
                  <TouchableOpacity activeOpacity={0.65} style={{ backgroundColor: '#10b981', justifyContent: 'center', alignItems: 'center', width: 62, height: '90%', borderRadius: 8, marginRight: 6 }} onPress={() => { swipeableRefs.current.get(row.id)?.close(); handleInsertRow(index); }}>
                    <Feather name="plus-circle" size={20} color="#fff" />
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold', marginTop: 2 }}>Insertar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity activeOpacity={0.65} style={{ backgroundColor: '#ef4444', justifyContent: 'center', alignItems: 'center', width: 62, height: '90%', borderRadius: 8 }} onPress={() => handleRemoveRow(row.id)}>
                    <Feather name="trash-2" size={20} color="#fff" />
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: 'bold', marginTop: 2 }}>Borrar</Text>
                  </TouchableOpacity>
                </View>
              );

              return (
              <Swipeable 
                ref={(ref) => {
                  if (ref) {
                    swipeableRefs.current.set(row.id, ref);
                  } else {
                    swipeableRefs.current.delete(row.id);
                  }
                }}
                renderRightActions={!isReadOnly ? renderRightActions : undefined} friction={1.5} rightThreshold={25} overshootRight={false}>
              <Pressable
                onPress={() => {
                  if (activeColor && !isReadOnly && isAllowedToEdit) {
                    handleApplyColor(row.id);
                  }
                }}
                style={[
                  styles.tableRow,
                  { backgroundColor: theme.surface, borderBottomColor: theme.border },
                  row.highlightColor && { backgroundColor: `${row.highlightColor}40` },
                  searchEco.trim() !== '' && String(row.eco) !== searchEco.trim() && { opacity: 0.15 }
                ]}
              >
                <TouchableOpacity
                  activeOpacity={0.65}
                  disabled={!activeColor}
                  hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                  onPress={() => {
                    if (activeColor) handleApplyColor(row.id);
                  }}
                  style={{ flex: showRuta && showAborx ? 0.35 : 0.4, alignItems: 'center', justifyContent: 'center' }}
                >
                  {renderTurnoIndicator(row, isDarkMode)}
                </TouchableOpacity>
                
                <View style={{ flex: showRuta && showAborx ? 0.5 : 0.55, paddingHorizontal: 2 }}>
                  <TouchableOpacity 
                    activeOpacity={0.65}
                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                    style={[styles.inputCell, { justifyContent: 'center', paddingVertical: 9 }, isReadOnly && { opacity: 0.8, borderColor: 'transparent' }]}
                    onPress={() => {
                      handleOpenFrecSelector(row.id, row.frec);
                    }}
                    disabled={isReadOnly}
                  >
                    <Text style={{ color: theme.inputText, fontWeight: 'bold', textAlign: 'center', fontSize: 13 }}>
                      {row.frec || '---'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={{ flex: showRuta && showAborx ? 0.8 : 0.85, paddingHorizontal: 2, justifyContent: 'center' }}>
                  <ControlledCellInput
                    style={[styles.inputCell, { flex: 1, color: theme.inputText, fontWeight: 'bold', paddingVertical: 9, fontSize: 13, textAlign: 'center' }, isReadOnly && { opacity: 0.8, borderColor: 'transparent' }]}
                    value={row.horario}
                    autoFormatTime={true}
                    onChangeText={(t: string) => handleUpdateField(row.id, 'horario', t)}
                    onFocus={() => toggleExpand(null)}
                    editable={!isReadOnly && isAllowedToEdit}
                    keyboardType="number-pad"
                    maxLength={5}
                  />
                </View>
                
                <View style={{ flex: showRuta && showAborx ? 0.78 : 0.85, paddingHorizontal: 2, justifyContent: 'center' }}>
                  <ControlledCellInput
                    style={[styles.inputCell, { flex: 1, color: theme.inputText, fontWeight: 'bold', paddingVertical: 9, fontSize: 13, textAlign: 'center' }, isReadOnly && { opacity: 0.8, borderColor: 'transparent' }]}
                    value={row.eco ? String(row.eco) : ''}
                    onChangeText={(t: string) => handleUpdateField(row.id, 'eco', t)}
                    onFocus={() => toggleExpand(null)}
                    editable={!isReadOnly && isAllowedToEdit}
                    keyboardType="number-pad"
                    maxLength={4}
                    placeholder="--"
                    placeholderTextColor={theme.placeholderText}
                  />
                </View>

                {showRuta && (
                  <View style={{ flex: showAborx ? 0.65 : 0.75, paddingHorizontal: 2 }}>
                    <TouchableOpacity 
                      activeOpacity={0.65}
                      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                      style={[
                        styles.inputCell, 
                        { justifyContent: 'center', paddingVertical: 9 }, 
                        row.ruta === 'MEX' ? { borderColor: '#10b981' } : row.ruta === 'REY' ? { borderColor: '#ef4444' } : { borderColor: '#a855f7' },
                        isReadOnly && { opacity: 0.8, borderColor: 'transparent' }
                      ]}
                      onPress={() => {
                        handleToggleRuta(row.id);
                      }}
                      disabled={isReadOnly}
                    >
                      <Text style={[
                        { fontWeight: 'bold', textAlign: 'center', fontSize: showAborx ? 11 : 13 },
                        row.ruta === 'MEX' ? { color: '#10b981' } : row.ruta === 'REY' ? { color: '#ef4444' } : { color: theme.textMuted }
                      ]}>
                        {row.ruta || '---'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {showAborx && (
                  <View style={{ flex: showRuta ? 0.55 : 0.6, paddingHorizontal: 2 }}>
                    <ControlledCellInput 
                      style={[
                        styles.inputCell, 
                        { paddingVertical: 9, fontSize: 13, borderColor: theme.primary, color: theme.inputText, fontWeight: 'bold' },
                        isReadOnly && { opacity: 0.8, borderColor: 'transparent' }
                      ]}
                      value={row.aborx !== undefined && row.aborx !== null && String(row.aborx).trim() !== '' ? String(row.aborx) : ''}
                      onChangeText={(t: string) => handleUpdateField(row.id, 'aborx', t)}
                      onBlur={() => handleValidatePaxAborx(row.id, 'aborx')}
                      onFocus={() => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); toggleExpand(null); }}
                      editable={!isReadOnly && isAllowedToEdit}
                      keyboardType="number-pad"
                      maxLength={2}
                      placeholder="--"
                      placeholderTextColor={theme.placeholderText}
                    />
                  </View>
                )}

                {showPax && (
                  <View style={{ flex: showRuta && showAborx ? 0.52 : 0.58, paddingHorizontal: 2 }}>
                    {(() => {
                      const ecoClean = String(row.eco || '').replace(/[^0-9]/g, '');
                      const unitCap = ecoClean ? (unidadesMap[ecoClean] || 0) : 0;
                      const hasWrittenPax = row.pax !== undefined && row.pax !== null && String(row.pax).trim() !== '';
                      const aborxNum = row.aborx !== undefined && row.aborx !== null && String(row.aborx).trim() !== '' ? parseInt(String(row.aborx), 10) : 0;
                      const paxNum = hasWrittenPax ? parseInt(String(row.pax), 10) : NaN;
                      const isInvalidPax = showAborx && aborxNum > 0 && hasWrittenPax && !isNaN(paxNum) && paxNum < aborxNum;
                      
                      return (
                        <ControlledCellInput 
                          style={[
                            styles.inputCell, 
                            { paddingVertical: 9, fontSize: 13 },
                            hasWrittenPax ? { color: theme.inputText, fontWeight: 'bold' } : { color: theme.placeholderText, fontStyle: 'italic', opacity: unitCap > 0 ? 0.9 : 1 },
                            isInvalidPax && { borderColor: '#ef4444', borderWidth: 1.5 },
                            isReadOnly && { opacity: 0.8, borderColor: 'transparent' }
                          ]}
                          value={hasWrittenPax ? String(row.pax) : ''}
                          onChangeText={(t: string) => handleUpdateField(row.id, 'pax', t)}
                          onBlur={() => handleValidatePaxAborx(row.id, 'pax')}
                          onFocus={() => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); toggleExpand(null); }}
                          editable={!isReadOnly && isAllowedToEdit}
                          keyboardType="number-pad"
                          maxLength={2}
                          placeholder={unitCap > 0 ? `${unitCap}` : '--'}
                          placeholderTextColor={theme.placeholderText}
                        />
                      );
                    })()}
                  </View>
                )}

                <View style={{ flex: showRuta && showAborx ? 0.42 : 0.5, paddingHorizontal: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <TouchableOpacity 
                    activeOpacity={0.65}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                    style={{ padding: 7, backgroundColor: row.observaciones ? '#eab30820' : 'transparent', borderRadius: 8 }}
                    onPress={() => {
                      handleOpenObsModal(row.id, row.observaciones);
                    }}
                  >
                    <Feather name="message-square" size={18} color={row.observaciones ? '#eab308' : theme.textMuted} />
                  </TouchableOpacity>
                </View>
              </Pressable>
              </Swipeable>
              );
            }}
            ListFooterComponent={
              !isReadOnly ? (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 15, paddingVertical: 15 }}>
                  <TouchableOpacity style={[styles.btnAddRow, { flex: 1, marginRight: 10, marginTop: 0 }, isDarkMode && { borderColor: '#444' }]} onPress={handleAddRow}>
                    <Feather name="plus" size={20} color="#8b5cf6" />
                    <Text style={{ color: '#8b5cf6', marginLeft: 8, fontWeight: 'bold' }}>Agregar Turno</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity style={[styles.btnAddRow, { flex: 1, marginLeft: 10, marginTop: 0, borderColor: '#eab308' }, isDarkMode && { borderColor: '#a16207' }]} onPress={handleDuplicateRound}>
                    <Feather name="copy" size={20} color="#eab308" />
                    <Text style={{ color: '#eab308', marginLeft: 8, fontWeight: 'bold' }}>Duplicar Vuelta</Text>
                  </TouchableOpacity>
                </View>
              ) : null
            }
          />
        )}


        {!isReadOnly && !isExporting && (
          <View style={[styles.marcatextosContainer, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <TouchableOpacity 
              style={[styles.colorCircle, { backgroundColor: 'transparent', borderWidth: 1, borderColor: theme.textMuted, marginRight: 10 }, activeColor === null && styles.colorCircleActive]} 
              onPress={() => setActiveColor(null)}
            >
              <Feather name="slash" size={16} color={theme.textMuted} />
            </TouchableOpacity>
            {COLORS.map(c => (
              <TouchableOpacity 
                key={c}
                style={[styles.colorCircle, { backgroundColor: c }, activeColor === c && styles.colorCircleActive]}
                onPress={() => setActiveColor(c)}
              />
            ))}
          </View>
        )}

        <View style={[styles.footer, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
          <TouchableOpacity style={styles.btnShare} onPress={exportToWhatsApp}>
            <Feather name="share-2" size={20} color="#fff" />
            <Text style={styles.btnGuardarText}>Compartir</Text>
          </TouchableOpacity>
          {(!isReadOnly && isAllowedToEdit) && (
            <TouchableOpacity style={[styles.btnGuardar, saving && { opacity: 0.7 }]} onPress={handleSaveOTP} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" size="small" /> : <Feather name="save" size={20} color="#fff" />}
              <Text style={styles.btnGuardarText}>{saving ? 'Guardando...' : 'Guardar'}</Text>
            </TouchableOpacity>
          )}
        </View>

        <FrecModal 
          visible={frecModalVisible} 
          onClose={() => setFrecModalVisible(false)} 
          initialFrec={initialFrecForModal}
          onSave={handleApplyFrecConfirm}
        />

        {/* Modal Observaciones */}
        <Modal visible={obsModalVisible} animationType="none" transparent={true} onRequestClose={() => setObsModalVisible(false)}>
          <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}>
            <View style={[styles.modalContent, { height: 'auto', paddingBottom: 30, backgroundColor: theme.surface }]}>
              <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>Observaciones</Text>
                <TouchableOpacity onPress={() => setObsModalVisible(false)}>
                  <Feather name="x" size={24} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
              
              <TextInput 
                autoFocus={true}
                style={{ backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, borderRadius: 12, color: theme.inputText, padding: 18, fontSize: 16, marginBottom: 25, textAlignVertical: 'top' }}
                value={obsInputValue}
                onChangeText={setObsInputValue}
                placeholder="Ej. Salió a ruta 3 min tarde..."
                placeholderTextColor={theme.placeholderText}
                multiline={true}
                numberOfLines={4}
              />

              <TouchableOpacity style={{ backgroundColor: theme.primary, padding: 18, borderRadius: 12 }} onPress={handleSaveObs}>
                <Text style={{ color: theme.headerText, textAlign: 'center', fontWeight: 'bold', fontSize: 16 }}>Guardar Observación</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Modal ECO */}
        <Modal visible={ecoModalVisible} animationType="none" transparent={true} onRequestClose={() => setEcoModalVisible(false)}>
          <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}>
            <View style={[styles.modalContent, { height: 'auto', paddingBottom: 30, backgroundColor: theme.surface }]}>
              <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>Unidad (ECO)</Text>
                <TouchableOpacity onPress={() => setEcoModalVisible(false)}>
                  <Feather name="x" size={24} color={theme.textMuted} />
                </TouchableOpacity>
              </View>
              
              <TextInput 
                style={{ backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, borderRadius: 12, color: theme.inputText, padding: 18, fontSize: 24, fontWeight: 'bold', marginBottom: 25, textAlign: 'center' }}
                value={ecoInputValue}
                onChangeText={setEcoInputValue}
                placeholder="Ej. 1320"
                placeholderTextColor={theme.placeholderText}
                keyboardType="number-pad"
                maxLength={4}
                autoFocus={true}
              />

              <TouchableOpacity style={{ backgroundColor: theme.primary, padding: 18, borderRadius: 12 }} onPress={() => {
                if (selectedRowIdForEco) {
                  handleUpdateField(selectedRowIdForEco, 'eco', ecoInputValue);
                }
                setEcoModalVisible(false);
                setSelectedRowIdForEco(null);
              }}>
                <Text style={{ color: theme.headerText, textAlign: 'center', fontWeight: 'bold', fontSize: 16 }}>Aceptar</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </Modal>

      </SafeAreaView>
      <IncidenciasBubble
        baseName={plantillaName}
        fechaISO={tableFecha}
        enabled={!isExporting}
        unidadesList={unidadesList}
        canEdit={!isReadOnly && isAllowedToEdit}
      />
      {toastMsg ? (
        <View style={{ position: 'absolute', bottom: 50, alignSelf: 'center', backgroundColor: '#0f172a', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 25, shadowColor: '#000', shadowOffset: {width:0, height: 4}, shadowOpacity: 0.3, shadowRadius: 5, elevation: 10 }}>
          <Text style={{ color: theme.headerText, fontSize: 14, fontWeight: 'bold' }}>{toastMsg}</Text>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

function getStyles(theme: any) { return StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: theme.border },
  backBtn: { padding: 4 },
  title: { fontSize: 16, fontWeight: 'bold', color: theme.text },
  th: { color: theme.textMuted, fontSize: 7.5, fontWeight: 'bold', textAlign: 'center' },
  content: { padding: 10, paddingBottom: 40 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border, borderRadius: 8, marginBottom: 8, backgroundColor: theme.background },
  td: { color: theme.text, fontSize: 12, textAlign: 'center' },
  inputCell: {
    backgroundColor: theme.inputBg,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.inputBorder,
    paddingVertical: 8,
    paddingHorizontal: 4,
    fontSize: 14,
    color: theme.inputText,
    textAlign: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 1,
    elevation: 1
  },
  fab: { paddingVertical: 12, fontSize: 16, fontWeight: 'bold' },
  btnAddRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 15, marginTop: 10, borderWidth: 1, borderColor: theme.border, borderStyle: 'dashed', borderRadius: 8 },
  footer: { flexDirection: 'row', padding: 15, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.background, gap: 15 },
  btnShare: { flex: 1, backgroundColor: theme.primary, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 12, borderRadius: 6, gap: 4 },
  btnGuardar: { flex: 1, backgroundColor: theme.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 6, gap: 4 },
  btnGuardarText: { color: theme.headerText, fontSize: 9.5, fontWeight: 'bold' },
  marcatextosContainer: { position: 'absolute', bottom: 100, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, backgroundColor: theme.surface, gap: 15, borderRadius: 30, zIndex: 100, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 8, borderWidth: 1, borderColor: theme.border },
  colorCircle: { width: 26, height: 26, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  colorCircleActive: {
    borderWidth: 3,
    borderColor: theme.isDark ? '#FFFFFF' : '#0f172a',
    transform: [{ scale: 1.2 }]
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: theme.background, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, height: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, borderBottomWidth: 1, borderBottomColor: theme.border, paddingBottom: 15 },
  modalTitle: { color: theme.text, fontSize: 20, fontWeight: 'bold' },
  ecoItem: { padding: 20, borderBottomWidth: 1, borderBottomColor: theme.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ecoItemText: { color: theme.primary, fontSize: 24, fontWeight: 'bold' },
  ecoItemSubtext: { color: theme.textMuted, fontSize: 16 },
  ecoItemClear: { padding: 20, marginTop: 10, backgroundColor: '#FFD1D1', borderRadius: 8, borderWidth: 1, borderColor: '#D2042D' }
});
}

// trigger rebuild 3
// trigger rebuild 4
// trigger rebuild 5
// trigger rebuild 6
// trigger rebuild 7
// trigger rebuild 8
// trigger rebuild 1
