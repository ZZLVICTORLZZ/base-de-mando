import React, { useState, useEffect, useRef } from 'react';
import { useTheme, shareCapturedReportImage } from '../src/theme/ThemeContext';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform, Modal, Alert, LayoutAnimation, UIManager, Pressable, FlatList } from 'react-native';

import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import Swipeable from 'react-native-gesture-handler/Swipeable';
import ViewShot, { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../src/services/supabaseClient';

interface GuardiaItem {
  id: string;
  eco: string;
  ruta: 'MEX' | 'REY';
  nota?: string;
}

interface EspecialItem {
  id: string;
  eco: string;
  horario: string;
  ruta: 'MEX' | 'REY';
  nota?: string;
}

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

const FrecModal = ({ visible, onClose, initialFrec, onSave }: any) => {
  const { theme } = useTheme();
  const [frec, setFrec] = useState(initialFrec);
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 }}>
        <View style={{ backgroundColor: theme.surface, padding: 20, borderRadius: 14, borderWidth: 1, borderColor: theme.border }}>
          <Text style={{ fontSize: 18, fontWeight: 'bold', color: theme.text, marginBottom: 12 }}>Editar Frecuencia (minutos)</Text>
          <TextInput 
            style={{ backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, color: theme.inputText, padding: 12, borderRadius: 10, marginBottom: 20, fontSize: 18, textAlign: 'center', fontWeight: 'bold' }}
            keyboardType="numeric"
            placeholderTextColor={theme.placeholderText}
            value={frec}
            onChangeText={setFrec}
          />
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 18 }}>
            <TouchableOpacity onPress={onClose}><Text style={{ color: theme.textMuted, fontWeight: 'bold' }}>Cancelar</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => onSave(frec)}><Text style={{ fontWeight: 'bold', color: theme.primary }}>Guardar</Text></TouchableOpacity>
          </View>
        </View>
      </View>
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
        if (autoFormatTime && localVal && !String(localVal).includes(':')) {
          const digits = String(localVal).replace(/[^0-9]/g, '');
          if (digits.length === 3) {
            const formatted = `0${digits.substring(0, 1)}:${digits.substring(1, 3)}`;
            setLocalVal(formatted);
            onChangeText(formatted);
          } else if (digits.length === 4) {
            const formatted = `${digits.substring(0, 2)}:${digits.substring(2, 4)}`;
            setLocalVal(formatted);
            onChangeText(formatted);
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

export default function EditorRolScreen() {
  const { theme } = useTheme();
  const styles = getStyles(theme);
  const { plantilla_id, pId, rol_id, fecha, mode } = useLocalSearchParams();
  const rawPId = plantilla_id || pId;
  const actualPId = Array.isArray(rawPId) ? rawPId[0] : rawPId;
  const rId = Array.isArray(rol_id) ? rol_id[0] : rol_id;
  const fechaStr = Array.isArray(fecha) ? fecha[0] : fecha;

  const isReadOnly = mode === 'view';
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [plantillaName, setPlantillaName] = useState('');
  const [rows, setRows] = useState<any[]>([]);
  const swipeableRefs = useRef(new Map());
  const [unidades, setUnidades] = useState<any[]>([]);
  const [ecoModalVisible, setEcoModalVisible] = useState(false);
  const [selectedRowIdForEco, setSelectedRowIdForEco] = useState<string | null>(null);
  const [searchEco, setSearchEco] = useState('');
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const isDarkMode = theme.isDark;
  const [lastSavedTime, setLastSavedTime] = useState<string>('');
  const [activeRolId, setActiveRolId] = useState<string | null>((rId as string) || null);

  // Notas flotantes: Guardias y Horarios Especiales
  const [guardias, setGuardias] = useState<GuardiaItem[]>([]);
  const [especiales, setEspeciales] = useState<EspecialItem[]>([]);
  const [notasModalVisible, setNotasModalVisible] = useState(false);
  const [notasTab, setNotasTab] = useState<'guardias' | 'especiales'>('guardias');
  const [newGuardiaEco, setNewGuardiaEco] = useState('');
  const [newGuardiaRuta, setNewGuardiaRuta] = useState<'MEX' | 'REY'>('MEX');
  const [newGuardiaNota, setNewGuardiaNota] = useState('');
  const [newEspecialEco, setNewEspecialEco] = useState('');
  const [newEspecialHora, setNewEspecialHora] = useState('');
  const [newEspecialRuta, setNewEspecialRuta] = useState<'MEX' | 'REY'>('MEX');
  const [newEspecialNota, setNewEspecialNota] = useState('');

  const buildPersistRows = (turnRows: any[], gList: GuardiaItem[], eList: EspecialItem[]) => {
    const cleanTurns = (turnRows || []).filter((r) => r && !r.__rolMeta);
    if (gList.length === 0 && eList.length === 0) return cleanTurns;
    return [...cleanTurns, { __rolMeta: true, guardias: gList, especiales: eList }];
  };

  // Novedades RD: Clonación
  const [cloneModalVisible, setCloneModalVisible] = useState(false);
  const [pastRoles, setPastRoles] = useState<any[]>([]);
  const [loadingRoles, setLoadingRoles] = useState(false);

  const fetchPastRoles = async () => {
    setLoadingRoles(true);
    const { data, error } = await supabase
      .from('j2_tablas_operativas')
      .select('id, fecha, base_operativa, tipo_tabla')
      .eq('tipo_tabla', 'RD')
      .order('fecha', { ascending: false })
      .limit(10);
    if (!error && data) setPastRoles(data);
    setLoadingRoles(false);
  };

  const handleCloneRole = async (tablaId: number) => {
    setCloneModalVisible(false);
    setLoading(true);
    const { data: filas, error } = await supabase
      .from('j2_filas_operativas')
      .select('*')
      .eq('tabla_id', tablaId)
      .order('orden_no', { ascending: true });
    
    if (!error && filas && filas.length > 0) {
      const clonedRows = filas.map((f, idx) => ({
        id: Math.random().toString(),
        no: idx + 1,
        frec: f.frecuencia || '',
        horario: f.hora_paso ? f.hora_paso.substring(0,5) : '',
        eco: '', // Limpiar ECOs para el nuevo día
        ruta: 'MEX',
        highlightColor: f.row_color_hex || null
      }));
      setRows(clonedRows);
      Alert.alert('Plantilla Clonada', `Se copiaron ${clonedRows.length} turnos. Todos los ECOs están listos para ser asignados.`);
    } else {
      Alert.alert('Error', 'No se pudieron clonar los turnos de ese día.');
    }
    setLoading(false);
  };

  const toggleExpand = (id: string | null) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedRowId(expandedRowId === id ? null : id);
  };

  // Marcatextos (solo 3 colores: Azul, Amarillo, Rojo)
  const [activeColor, setActiveColor] = useState<string | null>(null);
  const COLORS = ['#3B82F6', '#FACC15', '#EF4444'];

  // Exportación
  const [isExporting, setIsExporting] = useState(false);
  const viewShotRef = React.useRef<any>(null);

  useEffect(() => {
    fetchUnidades();
    if (rId) {
      fetchRol();
    } else if (actualPId) {
      fetchPlantilla();
    }
  }, [actualPId, rId]);

  useEffect(() => {
    if (isReadOnly || loading || rows.length === 0) return;
    const timer = setTimeout(async () => {
      await performAutoSave();
    }, 2500);
    return () => clearTimeout(timer);
  }, [rows, guardias, especiales]);

  const performAutoSave = async () => {
    if (isReadOnly || loading || rows.length === 0) return;
    try {
      let currentUser = await AsyncStorage.getItem('apolo11_user_name');
      if (!currentUser || currentUser.toLowerCase() === 'tablerista') {
        currentUser = 'Emiliano';
      }
      const rowsToSave = buildPersistRows(rows, guardias, especiales);
      const targetId = activeRolId || (rId as string);
      if (targetId) {
        await supabase.from('roles_del_dia').update({ rows: rowsToSave }).eq('id', targetId);
        setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      } else if (actualPId) {
        let fechaBd = fechaStr || getLocalDateISO();
        if (fechaStr && typeof fechaStr === 'string' && fechaStr.includes('/')) {
          const parts = fechaStr.split('/');
          if (parts.length === 3) fechaBd = `${parts[2]}-${parts[1]}-${parts[0]}`;
        }
        const newRol = {
          plantilla_base_id: actualPId,
          rows: rowsToSave,
          creado_por: `[ROL] ${currentUser}`,
          fecha: fechaBd
        };
        const { data: inserted, error } = await supabase.from('roles_del_dia').insert([newRol]).select('id').single();
        if (inserted && !error) {
          setActiveRolId(inserted.id);
          setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        }
      }
    } catch (e) {
      console.log('Error en autoguardado rol:', e);
    }
  };

  const fetchUnidades = async () => {
    // La columna del número económico se llama 'numero' y el estado 'activo'
    const { data } = await supabase.from('unidades').select('id, numero, tipo').eq('activo', true);
    if (data) setUnidades(data);
  };

  const fetchRol = async () => {
    const { data, error } = await supabase.from('roles_del_dia').select('*, plantillas_predeterminadas(name)').eq('id', rId).single();
    if (error || !data) {
      alert('Este rol ya no existe o fue eliminado.');
      router.back();
      return;
    }
    setPlantillaName(data.plantillas_predeterminadas?.name || 'Rol Sin Plantilla');
    const rawRows = Array.isArray(data.rows) ? data.rows : [];
    const meta = rawRows.find((r: any) => r && r.__rolMeta);
    const turnRows = rawRows
      .filter((r: any) => r && !r.__rolMeta)
      .map((r: any) => ({ ...r, ruta: r.ruta === 'REY' ? 'REY' : 'MEX' }));
    setRows(turnRows);
    setGuardias(Array.isArray(meta?.guardias) ? meta.guardias : []);
    setEspeciales(Array.isArray(meta?.especiales) ? meta.especiales : []);
    setLoading(false);
  };

  const fetchPlantilla = async () => {
    const { data, error } = await supabase.from('plantillas_predeterminadas').select('*').eq('id', actualPId).single();
    if (error || !data) {
      alert('La plantilla seleccionada ya no existe o fue eliminada por un administrador.');
      router.back();
      return;
    }
    setPlantillaName(data.name);
    const turnRows = (Array.isArray(data.rows) ? data.rows : [])
      .filter((r: any) => r && !r.__rolMeta)
      .map((r: any) => ({ ...r, ruta: r.ruta === 'REY' ? 'REY' : 'MEX' }));
    setRows(turnRows);
    setGuardias([]);
    setEspeciales([]);
    setLoading(false);
  };

  const calculateTimes = (currentRows: any[], startIndex: number, fieldChanged: 'frec' | 'horario') => {
    let newRows = currentRows.map((r, idx) => ({ ...r, no: idx + 1 }));

    if (fieldChanged === 'horario' && startIndex > 0) {
      const prevTime = newRows[startIndex - 1].horario;
      const newTime = newRows[startIndex].horario;
      
      if (prevTime && prevTime.includes(':') && newTime && newTime.includes(':')) {
        const [hPrev, mPrev] = prevTime.split(':').map(Number);
        const [hNew, mNew] = newTime.split(':').map(Number);
        
        if (!isNaN(hPrev) && !isNaN(hNew) && !isNaN(mPrev) && !isNaN(mNew)) {
          let diff = (hNew * 60 + mNew) - (hPrev * 60 + mPrev);
          if (diff < 0) diff += 24 * 60;
          newRows[startIndex] = { ...newRows[startIndex], frec: diff.toString() };
        }
      }
    }

    const startIndexForCascade = fieldChanged === 'horario' ? startIndex + 1 : startIndex;
    
    for (let i = Math.max(1, startIndexForCascade); i < newRows.length; i++) {
      const prevTime = newRows[i - 1].horario;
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
    if (isReadOnly) return;
    const clean = text.replace(/[^0-9]/g, '');
    setRows(prev => prev.map(r => r.id === id ? { ...r, eco: clean } : r));
  };

  const handleToggleRuta = (id: string) => {
    if (isReadOnly) return;
    setRows(prev => prev.map(r => r.id === id ? { ...r, ruta: r.ruta === 'REY' ? 'MEX' : 'REY' } : r));
  };

  const handleAddGuardia = () => {
    const cleanEco = newGuardiaEco.replace(/[^0-9]/g, '').trim();
    if (!cleanEco) {
      Alert.alert('ECO requerido', 'Ingresa el número económico de la unidad de guardia.');
      return;
    }
    setGuardias(prev => [
      ...prev,
      {
        id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
        eco: cleanEco,
        ruta: newGuardiaRuta,
        nota: newGuardiaNota.trim() || undefined,
      },
    ]);
    setNewGuardiaEco('');
    setNewGuardiaNota('');
  };

  const handleAddEspecial = () => {
    const cleanEco = newEspecialEco.replace(/[^0-9]/g, '').trim();
    let horaFormatted = newEspecialHora.trim();
    const digits = horaFormatted.replace(/[^0-9]/g, '');
    if (!horaFormatted.includes(':') && digits.length === 4) {
      horaFormatted = `${digits.slice(0, 2)}:${digits.slice(2, 4)}`;
    } else if (!horaFormatted.includes(':') && digits.length === 3) {
      horaFormatted = `0${digits.slice(0, 1)}:${digits.slice(1, 3)}`;
    }
    if (!cleanEco || !horaFormatted) {
      Alert.alert('Datos requeridos', 'Ingresa el horario especial y el número económico (ECO).');
      return;
    }
    setEspeciales(prev => [
      ...prev,
      {
        id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
        eco: cleanEco,
        horario: horaFormatted,
        ruta: newEspecialRuta,
        nota: newEspecialNota.trim() || undefined,
      },
    ]);
    setNewEspecialEco('');
    setNewEspecialHora('');
    setNewEspecialNota('');
  };

  const handleUpdateField = (id: string, field: 'frec' | 'horario', text: string) => {
    if (isReadOnly) return;
    
    // Auto format time from 0530 to 05:30
    let formattedText = text;
    if (field === 'horario' && text.length === 4 && !text.includes(':')) {
      formattedText = `${text.substring(0, 2)}:${text.substring(2, 4)}`;
    }

    setRows(prevRows => {
      const rowIndex = prevRows.findIndex(r => r.id === id);
      if (rowIndex === -1) return prevRows;
      const updatedRows = prevRows.map(r => r.id === id ? { ...r, [field]: formattedText } : { ...r });
      return calculateTimes(updatedRows, rowIndex, field);
    });
  };

  const handleAdjustTime = (id: string, minutesToAdd: number) => {
    if (isReadOnly) return;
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

  const handleOpenEcoSelector = (rowId: string) => {
    if (isReadOnly) return;
    setSelectedRowIdForEco(rowId);
    setSearchEco('');
    setEcoModalVisible(true);
  };

  const handleSelectEco = (ecoNum: string) => {
    if (selectedRowIdForEco) {
      handleUpdateECO(selectedRowIdForEco, ecoNum);
    }
    setEcoModalVisible(false);
    setSelectedRowIdForEco(null);
  };

  const handleRemoveRow = (id: string) => {
    if (isReadOnly) return;
    swipeableRefs.current.get(id)?.close();
    Alert.alert('Confirmar', '¿Estás seguro de borrar este turno?', [
      { text: 'Cancelar', style: 'cancel' },
      { 
        text: 'Borrar', 
        style: 'destructive',
        onPress: () => {
          setRows(prevRows => {
            const index = prevRows.findIndex(r => r.id === id);
            if (index === -1) return prevRows;
            const newRows = prevRows.filter(r => r.id !== id);
            return calculateTimes(newRows, Math.max(0, index - 1), 'frec');
          });
        }
      }
    ]);
  };

  const handleApplyColor = (id: string) => {
    if (isReadOnly || !activeColor) return;
    if (activeColor === 'eraser') {
      setRows(prev => prev.map(r => r.id === id ? { ...r, highlightColor: null } : r));
      return;
    }
    setRows(prev => prev.map(r => r.id === id ? { ...r, highlightColor: r.highlightColor === activeColor ? null : activeColor } : r));
  };

  const handleInsertRow = (index: number) => {
    if (isReadOnly) return;
    setRows(prevRows => {
      const prevFrec = prevRows[index] ? prevRows[index].frec : '15';
      const newRow = {
        id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
        no: 0,
        frec: prevFrec,
        horario: '--:--', 
        eco: '',
        ruta: 'MEX'
      };
      const newRows = [...prevRows];
      newRows.splice(index + 1, 0, newRow);
      return calculateTimes(newRows, index, 'frec');
    });
  };

  const handleAddRow = () => {
    if (isReadOnly) return;
    setRows(prevRows => {
      const lastRow = prevRows[prevRows.length - 1];
      const prevFrec = lastRow ? lastRow.frec : '15';
      const newRow = {
        id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
        no: (lastRow?.no || 0) + 1,
        frec: prevFrec,
        horario: '--:--', 
        eco: '',
        ruta: 'MEX'
      };
      return calculateTimes([...prevRows, newRow], Math.max(0, prevRows.length - 1), 'frec');
    });
  };

  const handleSaveRol = async () => {
    setSaving(true);
    let errorObj = null;
    const rowsToSave = buildPersistRows(rows, guardias, especiales);
    const targetId = activeRolId || (rId as string);

    if (targetId) {
      // Estamos editando un rol existente
      const { error } = await supabase.from('roles_del_dia').update({ rows: rowsToSave }).eq('id', targetId);
      errorObj = error;
    } else {
      let fechaBd = fechaStr || getLocalDateISO();
      if (fechaStr && fechaStr.includes('/')) {
        const parts = fechaStr.split('/');
        if (parts.length === 3) {
           fechaBd = `${parts[2]}-${parts[1]}-${parts[0]}`;
        }
      }

      const newRol = {
        plantilla_base_id: actualPId,
        rows: rowsToSave,
        creado_por: 'Tablerista (Motor J2)',
        fecha: fechaBd
      };
      const { error } = await supabase.from('roles_del_dia').insert([newRol]);
      errorObj = error;
    }

    setSaving(false);

    if (errorObj) {
      Alert.alert('Error al guardar el rol', errorObj.message);
    } else {
      Alert.alert('Éxito', '¡Rol guardado con éxito!');
      router.replace('/(tabs)/rd');
    }
  };

  const getNextDayTitle = () => {
    let baseDate = new Date();
    if (fechaStr && typeof fechaStr === 'string') {
      if (fechaStr.includes('-')) {
        const parts = fechaStr.split('-');
        if (parts.length === 3) baseDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      } else if (fechaStr.includes('/')) {
        const parts = fechaStr.split('/');
        if (parts.length === 3) baseDate = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
      }
    }
    const nextDate = new Date(baseDate);
    nextDate.setDate(nextDate.getDate() + 1);

    const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
    const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

    const diaNombre = dias[nextDate.getDay()];
    const diaNum = nextDate.getDate();
    const mesNombre = meses[nextDate.getMonth()];
    const anio = nextDate.getFullYear();

    return `ROL DESPEGUE ${diaNombre.toUpperCase()} ${diaNum} DE ${mesNombre.toUpperCase()} ${anio}`;
  };

  const exportToWhatsApp = async () => {
    const webPayload = {
      type: 'ROL' as const,
      title: getNextDayTitle(),
      baseName: plantillaName ? plantillaName.toUpperCase() : 'ENTRE SEMANA',
      tablerista: 'Emiliano',
      fechaStr: new Date().toLocaleDateString('es-MX'),
      baseColor: '#0033A0',
      rows,
      guardias,
      especiales,
    };

    if (Platform.OS === 'web') {
      await shareCapturedReportImage('', 'Compartir Rol del Día', webPayload);
      return;
    }

    setIsExporting(true);
    setTimeout(async () => {
      try {
        if (!viewShotRef.current) {
          setIsExporting(false);
          return;
        }
        const uri = await captureRef(viewShotRef, {
          format: 'png',
          quality: 0.95,
          result: 'tmpfile',
          useRenderInContext: true,
        });
        setIsExporting(false);
        await shareCapturedReportImage(uri, 'Compartir Rol del Día');
      } catch (e: any) {
        setIsExporting(false);
        Alert.alert('Error', 'No se pudo generar la imagen del rol: ' + e.message);
      }
    }, 600);
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={{ color: '#94a3b8', marginTop: 10 }}>Descargando plantilla...</Text>
      </SafeAreaView>
    );
  }

  return (
    <KeyboardAvoidingView 
      style={{ flex: 1 }} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Feather name="arrow-left" size={24} color={theme.primary} />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={[styles.title, { color: theme.text }]}>ROL - {plantillaName}</Text>
            {lastSavedTime ? <Text style={{ fontSize: 10, color: '#10b981', fontWeight: 'bold' }}>⚡ Guardado {lastSavedTime}</Text> : null}
            <View style={{ backgroundColor: theme.primary, paddingHorizontal: 12, paddingVertical: 2, borderRadius: 12, marginTop: 4 }}>
              <Text style={{ color: theme.headerText, fontSize: 10, fontWeight: 'bold' }}>Salidas Proyectadas: {rows.length}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 15 }}>
            {!isReadOnly && (
              <TouchableOpacity onPress={() => { fetchPastRoles(); setCloneModalVisible(true); }}>
                <Feather name="copy" size={24} color={theme.primary} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {!isExporting && (
          <View style={[styles.tableHeader, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
            <Text style={[styles.th, { flex: 0.38, color: theme.textMuted }]}>NO.</Text>
            <Text style={[styles.th, { flex: 0.72, color: theme.textMuted }]}>FREC.</Text>
            <Text style={[styles.th, { flex: 1.2, color: theme.textMuted }]}>HORARIO</Text>
            <Text style={[styles.th, { flex: 0.95, color: theme.text }]}>ECO</Text>
            <Text style={[styles.th, { flex: 0.78, color: theme.textMuted }]}>RUTA</Text>
          </View>
        )}
        {isExporting ? (
          <ScrollView horizontal style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={undefined}>
              <ViewShot ref={viewShotRef} options={{ format: 'png', quality: 0.95, result: 'tmpfile', useRenderInContext: true }} style={{ width: 900, backgroundColor: '#FFFFFF' }}>
                <View style={{ width: 900, backgroundColor: '#FFFFFF', padding: 30 }}>
                      {/* Header de Exportación */}
                      <View style={{ flexDirection: 'column', borderBottomWidth: 2, borderColor: '#0033A0', paddingBottom: 15, marginBottom: 20 }}>
                        <Text style={{ color: '#0033A0', fontSize: 26, fontWeight: 'bold', textAlign: 'center', marginBottom: 6 }}>
                          {getNextDayTitle()}
                        </Text>
                        <Text style={{ color: '#475569', fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginBottom: 12 }}>
                          PLANTILLA: {plantillaName ? plantillaName.toUpperCase() : 'ENTRE SEMANA'}
                        </Text>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={{ color: '#0f172a', fontSize: 16, fontWeight: 'bold' }}>Tablerista: Emiliano</Text>
                          <Text style={{ color: theme.textMuted, fontSize: 16, fontWeight: 'bold' }}>
                            Fecha elaboración: {new Date().toLocaleDateString('es-MX')}
                          </Text>
                        </View>
                      </View>

                      {/* Bloque reutilizable de Guardias + Horarios Especiales justo debajo de la última unidad */}
                      {(() => {
                        const renderGuardiasYEspecialesExport = () => (
                          <>
                            {guardias.length > 0 && (
                              <View style={{ marginTop: 18, borderWidth: 1.5, borderColor: '#0033A0', borderRadius: 8, overflow: 'hidden' }}>
                                <View style={{ backgroundColor: '#0033A0', paddingVertical: 7, paddingHorizontal: 12 }}>
                                  <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 15, textAlign: 'center', letterSpacing: 0.8 }}>
                                    GUARDIAS
                                  </Text>
                                </View>
                                {guardias.map((g, idx) => (
                                  <View
                                    key={g.id}
                                    style={{
                                      flexDirection: 'row',
                                      alignItems: 'center',
                                      paddingVertical: 8,
                                      paddingHorizontal: 10,
                                      borderBottomWidth: idx < guardias.length - 1 ? 1 : 0,
                                      borderBottomColor: '#CBD5E1',
                                      backgroundColor: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF',
                                    }}
                                  >
                                    <Text style={{ width: 42, color: '#475569', fontWeight: '900', fontSize: 15, textAlign: 'center' }}>
                                      G{idx + 1}
                                    </Text>
                                    <Text style={{ width: 88, color: '#0F172A', fontWeight: '900', fontSize: 18, textAlign: 'center' }}>
                                      {g.eco}
                                    </Text>
                                    <Text
                                      style={{
                                        width: 68,
                                        color: g.ruta === 'REY' ? '#D22B2B' : '#008000',
                                        fontWeight: '900',
                                        fontSize: 15,
                                        textAlign: 'center',
                                      }}
                                    >
                                      {g.ruta}
                                    </Text>
                                    <Text style={{ flex: 1, color: '#334155', fontSize: 13.5, fontWeight: '600', paddingLeft: 6 }}>
                                      {g.nota || ''}
                                    </Text>
                                  </View>
                                ))}
                              </View>
                            )}

                            {especiales.length > 0 && (
                              <View style={{ marginTop: 14, borderWidth: 1.5, borderColor: '#1E293B', borderRadius: 8, overflow: 'hidden' }}>
                                <View style={{ backgroundColor: '#1E293B', paddingVertical: 7, paddingHorizontal: 12 }}>
                                  <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 15, textAlign: 'center', letterSpacing: 0.8 }}>
                                    HORARIOS ESPECIALES
                                  </Text>
                                </View>
                                {especiales.map((esp, idx) => (
                                  <View
                                    key={esp.id}
                                    style={{
                                      flexDirection: 'row',
                                      alignItems: 'center',
                                      paddingVertical: 8,
                                      paddingHorizontal: 10,
                                      borderBottomWidth: idx < especiales.length - 1 ? 1 : 0,
                                      borderBottomColor: '#CBD5E1',
                                      backgroundColor: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF',
                                    }}
                                  >
                                    <Text style={{ width: 72, color: '#000080', fontWeight: '900', fontSize: 16, textAlign: 'center' }}>
                                      {esp.horario}
                                    </Text>
                                    <Text style={{ width: 82, color: '#0F172A', fontWeight: '900', fontSize: 18, textAlign: 'center' }}>
                                      {esp.eco}
                                    </Text>
                                    <Text
                                      style={{
                                        width: 64,
                                        color: esp.ruta === 'REY' ? '#D22B2B' : '#008000',
                                        fontWeight: '900',
                                        fontSize: 15,
                                        textAlign: 'center',
                                      }}
                                    >
                                      {esp.ruta}
                                    </Text>
                                    <Text style={{ flex: 1, color: '#334155', fontSize: 13.5, fontWeight: '600', paddingLeft: 6 }}>
                                      {esp.nota || ''}
                                    </Text>
                                  </View>
                                ))}
                              </View>
                            )}
                          </>
                        );

                        return (
                          <View style={{ flexDirection: 'row', gap: 36 }}>
                            {/* Columna Izquierda (1-25) */}
                            <View style={{ flex: 1 }}>
                              <View style={{ flexDirection: 'row', backgroundColor: '#88D8C0', borderBottomWidth: 2, borderColor: '#0f172a', paddingVertical: 8, marginBottom: 8 }}>
                                <Text style={{ flex: 0.45, color: '#0f172a', fontWeight: 'bold', fontSize: 16, textAlign: 'center' }}>NO.</Text>
                                <Text style={{ flex: 0.8, color: '#0f172a', fontWeight: 'bold', fontSize: 16, textAlign: 'center' }}>FREC.</Text>
                                <Text style={{ flex: 1.15, color: '#0f172a', fontWeight: 'bold', fontSize: 16, textAlign: 'center' }}>HORARIO</Text>
                                <Text style={{ flex: 1.1, color: '#0f172a', fontWeight: 'bold', fontSize: 16, textAlign: 'center' }}>ECO</Text>
                                <Text style={{ flex: 0.85, color: '#0f172a', fontWeight: 'bold', fontSize: 16, textAlign: 'center' }}>RUTA</Text>
                              </View>
                              {rows.slice(0, 25).map((row) => (
                                <View key={row.id} style={{ flexDirection: 'row', backgroundColor: row.highlightColor ? `${row.highlightColor}60` : 'transparent', borderBottomWidth: 1, borderColor: '#CBD5E1', paddingVertical: 9, alignItems: 'center' }}>
                                  <Text style={{ flex: 0.45, color: '#0f172a', fontWeight: 'bold', fontSize: 17, textAlign: 'center', borderRightWidth: 1, borderColor: '#CBD5E1' }}>{row.no}</Text>
                                  <Text style={{ flex: 0.8, color: '#000080', fontSize: 17, textAlign: 'center', fontWeight: 'bold' }}>{row.frec}</Text>
                                  <Text style={{ flex: 1.15, color: '#000080', fontSize: 18, textAlign: 'center', fontWeight: 'bold' }}>{row.horario}</Text>
                                  <Text style={{ flex: 1.1, color: '#0f172a', fontSize: 18, textAlign: 'center', fontWeight: 'bold' }}>{row.eco || '-'}</Text>
                                  <Text style={{ flex: 0.85, color: row.ruta === 'REY' ? '#D22B2B' : '#008000', fontSize: 15, textAlign: 'center', fontWeight: '900' }}>{row.ruta || 'MEX'}</Text>
                                </View>
                              ))}
                              {rows.length <= 25 && renderGuardiasYEspecialesExport()}
                            </View>

                            {/* Columna Derecha (26 en adelante) */}
                            {rows.length > 25 && (
                              <View style={{ flex: 1 }}>
                                <View style={{ flexDirection: 'row', backgroundColor: '#88D8C0', borderBottomWidth: 2, borderColor: '#0f172a', paddingVertical: 8, marginBottom: 8 }}>
                                  <Text style={{ flex: 0.45, color: '#0f172a', fontWeight: 'bold', fontSize: 16, textAlign: 'center' }}>NO.</Text>
                                  <Text style={{ flex: 0.8, color: '#0f172a', fontWeight: 'bold', fontSize: 16, textAlign: 'center' }}>FREC.</Text>
                                  <Text style={{ flex: 1.15, color: '#0f172a', fontWeight: 'bold', fontSize: 16, textAlign: 'center' }}>HORARIO</Text>
                                  <Text style={{ flex: 1.1, color: '#0f172a', fontWeight: 'bold', fontSize: 16, textAlign: 'center' }}>ECO</Text>
                                  <Text style={{ flex: 0.85, color: '#0f172a', fontWeight: 'bold', fontSize: 16, textAlign: 'center' }}>RUTA</Text>
                                </View>
                                {rows.slice(25).map((row) => (
                                  <View key={row.id} style={{ flexDirection: 'row', backgroundColor: row.highlightColor ? `${row.highlightColor}60` : 'transparent', borderBottomWidth: 1, borderColor: '#CBD5E1', paddingVertical: 9, alignItems: 'center' }}>
                                    <Text style={{ flex: 0.45, color: '#0f172a', fontWeight: 'bold', fontSize: 17, textAlign: 'center', borderRightWidth: 1, borderColor: '#CBD5E1' }}>{row.no}</Text>
                                    <Text style={{ flex: 0.8, color: '#000080', fontSize: 17, textAlign: 'center', fontWeight: 'bold' }}>{row.frec}</Text>
                                    <Text style={{ flex: 1.15, color: '#000080', fontSize: 18, textAlign: 'center', fontWeight: 'bold' }}>{row.horario}</Text>
                                    <Text style={{ flex: 1.1, color: '#0f172a', fontSize: 18, textAlign: 'center', fontWeight: 'bold' }}>{row.eco || '-'}</Text>
                                    <Text style={{ flex: 0.85, color: row.ruta === 'REY' ? '#D22B2B' : '#008000', fontSize: 15, textAlign: 'center', fontWeight: '900' }}>{row.ruta || 'MEX'}</Text>
                                  </View>
                                ))}
                                {renderGuardiasYEspecialesExport()}
                              </View>
                            )}
                          </View>
                        );
                      })()}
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

              // Novedades RD: Anti-Choques y Anti-Huecos
              let isChoque = false;
              let isHueco = false;
              if (index > 0 && row.horario && row.horario.includes(':') && rows[index-1].horario && rows[index-1].horario.includes(':')) {
                const prevRow = rows[index-1];
                if (prevRow.horario === row.horario && row.horario !== '00:00') {
                   isChoque = true;
                } else if (row.frec) {
                   const [hPrev, mPrev] = prevRow.horario.split(':').map(Number);
                   const [hNew, mNew] = row.horario.split(':').map(Number);
                   let diff = (hNew * 60 + mNew) - (hPrev * 60 + mPrev);
                   if (diff < 0) diff += 24 * 60;
                   if (!isNaN(diff) && diff !== parseInt(row.frec)) {
                     isHueco = true;
                   }
                }
              }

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
                      if (activeColor && !isReadOnly) {
                        handleApplyColor(row.id);
                      }
                    }}
                    style={[
                      styles.tableRow,
                      { backgroundColor: theme.surface, borderBottomColor: theme.border },
                      row.highlightColor && { backgroundColor: `${row.highlightColor}40` }
                    ]}
                  >
                    <TouchableOpacity
                      activeOpacity={0.65}
                      disabled={!activeColor}
                      onPress={() => {
                        if (activeColor) handleApplyColor(row.id);
                      }}
                      style={{ flex: 0.38, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Text style={[styles.td, { fontWeight: 'bold', color: theme.text }]}>{row.no}</Text>
                    </TouchableOpacity>
                    
                    <View style={{ flex: 0.72, paddingHorizontal: 2 }}>
                      <ControlledCellInput 
                        style={[styles.inputCell, isReadOnly && { opacity: 0.8, borderColor: 'transparent' }]}
                        value={row.frec}
                        onChangeText={(t: string) => handleUpdateField(row.id, 'frec', t)}
                        onFocus={() => toggleExpand(null)}
                        editable={!isReadOnly}
                        keyboardType="number-pad"
                        maxLength={4}
                      />
                    </View>

                    <View style={{ flex: 1.2, paddingHorizontal: 1, justifyContent: 'center' }}>
                      <ControlledCellInput 
                        style={[styles.inputCell, { flex: 1, paddingHorizontal: 2, textAlign: 'center' }, isReadOnly && { opacity: 0.8, borderColor: 'transparent' }, isChoque && { borderColor: '#ef4444', borderWidth: 2, color: '#ef4444', fontWeight: 'bold' }, isHueco && { borderColor: '#f59e0b', borderWidth: 2, color: '#f59e0b', fontWeight: 'bold' }]}
                        value={row.horario}
                        autoFormatTime={true}
                        onChangeText={(t: string) => handleUpdateField(row.id, 'horario', t)}
                        onFocus={() => toggleExpand(null)}
                        editable={!isReadOnly}
                        keyboardType="number-pad"
                        maxLength={5}
                      />
                    </View>
                    
                    <View style={{ flex: 0.95, paddingHorizontal: 2 }}>
                      <ControlledCellInput
                        style={[styles.inputCell, { fontWeight: 'bold', textAlign: 'center' }, isReadOnly && { opacity: 0.8, borderColor: 'transparent' }]}
                        value={row.eco ? String(row.eco) : ''}
                        onChangeText={(t: string) => handleUpdateECO(row.id, t)}
                        onFocus={() => toggleExpand(null)}
                        editable={!isReadOnly}
                        keyboardType="number-pad"
                        maxLength={4}
                        placeholder="---"
                        placeholderTextColor={theme.placeholderText}
                      />
                    </View>

                    <View style={{ flex: 0.78, paddingHorizontal: 2 }}>
                      <TouchableOpacity
                        activeOpacity={0.65}
                        disabled={isReadOnly}
                        onPress={() => handleToggleRuta(row.id)}
                        style={[
                          styles.inputCell,
                          { justifyContent: 'center', paddingVertical: 8 },
                          row.ruta === 'REY' ? { borderColor: '#ef4444' } : { borderColor: '#10b981' },
                          isReadOnly && { opacity: 0.8, borderColor: 'transparent' },
                        ]}
                      >
                        <Text
                          style={{
                            fontWeight: '900',
                            textAlign: 'center',
                            fontSize: 12,
                            color: row.ruta === 'REY' ? '#ef4444' : '#10b981',
                          }}
                        >
                          {row.ruta === 'REY' ? 'REY' : 'MEX'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </Pressable>
                </Swipeable>
              );
            }}
            ListFooterComponent={() => (
              !isReadOnly && !isExporting ? (
                <TouchableOpacity style={styles.btnAddRow} onPress={handleAddRow}>
                  <Feather name="plus" size={20} color="#006847" />
                  <Text style={{ color: theme.primary, marginLeft: 8, fontWeight: 'bold' }}>+ Agregar Turno al Final</Text>
                </TouchableOpacity>
              ) : null
            )}
          />
        )}

      {/* Pestaña flotante tipo Nota de Guardias y Horarios Especiales */}
      {!isExporting && (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setNotasModalVisible(true)}
          style={styles.guardiasNoteTab}
        >
          <Feather name="clipboard" size={18} color="#0F172A" />
          <Text style={styles.guardiasNoteTabText}>Guardias</Text>
          {(guardias.length + especiales.length) > 0 && (
            <View style={styles.guardiasNoteBadge}>
              <Text style={styles.guardiasNoteBadgeText}>{guardias.length + especiales.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      )}

      {!isReadOnly && !isExporting && (
        <View style={styles.marcatextosContainer}>
          <TouchableOpacity 
            style={[styles.colorCircle, { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#64748b', marginRight: 4 }, activeColor === null && styles.colorCircleActive]} 
            onPress={() => setActiveColor(null)}
          >
            <Feather name="slash" size={16} color="#64748b" />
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

      <View style={styles.footer}>
        <TouchableOpacity style={styles.btnShare} onPress={exportToWhatsApp}>
          <Feather name="share-2" size={20} color="#fff" />
        </TouchableOpacity>
        {!isReadOnly && (
          <TouchableOpacity style={[styles.btnGuardar, saving && { opacity: 0.7 }]} onPress={handleSaveRol} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.btnGuardarText}>{saving ? 'Guardando...' : 'Guardar'}</Text>}
          </TouchableOpacity>
        )}
      </View>

      {/* Selector de Unidades (ECO Modal) */}
      <Modal visible={ecoModalVisible} animationType="slide" transparent={true} onRequestClose={() => setEcoModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar Unidad (ECO)</Text>
              <TouchableOpacity onPress={() => setEcoModalVisible(false)}>
                <Feather name="x" size={24} color="#94a3b8" />
              </TouchableOpacity>
            </View>
            
            {(() => {
              const assignedEcos = rows.map(r => String(r.eco)).filter(Boolean);
              const availableUnidades = unidades
                .filter(u => u && u.numero && !assignedEcos.includes(String(u.numero)))
                .filter(u => String(u.numero).toLowerCase().includes((searchEco || '').toLowerCase()))
                .sort((a, b) => parseInt(String(a.numero)) - parseInt(String(b.numero)));
                
              const autobuses = availableUnidades.filter(u => u.tipo?.toLowerCase() === 'autobús' || u.tipo?.toLowerCase() === 'autobus');
              const otrasUnidades = availableUnidades.filter(u => u.tipo?.toLowerCase() !== 'autobús' && u.tipo?.toLowerCase() !== 'autobus');

              return (
                <>
                  <TextInput
                    style={{ backgroundColor: theme.inputBg, color: theme.inputText, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: theme.inputBorder, marginBottom: 10, fontSize: 16 }}
                    placeholder="Buscar económico..."
                    placeholderTextColor={theme.placeholderText}
                    keyboardType="number-pad"
                    value={searchEco}
                    onChangeText={setSearchEco}
                  />
                  <ScrollView style={{ marginTop: 10, marginBottom: 15 }}>
                  {unidades.length === 0 ? (
                    <Text style={{ color: '#94a3b8', textAlign: 'center', marginTop: 20 }}>No hay unidades activas en la Base de Mando.</Text>
                  ) : (
                    <>
                      {autobuses.length > 0 && (
                        <View style={{ marginBottom: 20 }}>
                          <Text style={{ color: '#10b981', fontWeight: 'bold', marginBottom: 10, fontSize: 16 }}>Autobuses Disponibles</Text>
                          {autobuses.map(item => (
                            <TouchableOpacity key={item.id} style={styles.ecoItem} onPress={() => handleSelectEco(item.numero)}>
                              <Text style={styles.ecoItemText}>{item.numero}</Text>
                              <Text style={styles.ecoItemSubtext}>{item.tipo || 'Vehículo'}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}
                      {otrasUnidades.length > 0 && (
                        <View>
                          <Text style={{ color: '#f59e0b', fontWeight: 'bold', marginBottom: 10, fontSize: 16 }}>Vagonetas y Otras Unidades</Text>
                          {otrasUnidades.map(item => (
                            <TouchableOpacity key={item.id} style={styles.ecoItem} onPress={() => handleSelectEco(item.numero)}>
                              <Text style={styles.ecoItemText}>{item.numero}</Text>
                              <Text style={styles.ecoItemSubtext}>{item.tipo || 'Vehículo'}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}
                      {autobuses.length === 0 && otrasUnidades.length === 0 && (
                        <Text style={{ color: '#ef4444', textAlign: 'center', marginTop: 20 }}>Todos los vehículos ya han sido asignados a este rol.</Text>
                      )}
                    </>
                  )}
                </ScrollView>
                </>
              );
            })()}
            
            <TouchableOpacity style={styles.ecoItemClear} onPress={() => handleSelectEco('')}>
              <Text style={{ color: '#ef4444', textAlign: 'center', fontWeight: 'bold' }}>Quitar ECO (Dejar vacío)</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

        {/* Modal Nota Flotante: Guardias y Horarios Especiales */}
        <Modal visible={notasModalVisible} transparent animationType="slide" onRequestClose={() => setNotasModalVisible(false)}>
          <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <View style={[styles.modalContent, { backgroundColor: theme.surface, height: '82%' }]}>
              <View style={styles.modalHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Feather name="clipboard" size={20} color="#F59E0B" />
                  <Text style={[styles.modalTitle, { color: theme.text }]}>Notas de Guardias</Text>
                </View>
                <TouchableOpacity onPress={() => setNotasModalVisible(false)}>
                  <Feather name="x" size={24} color={theme.textMuted} />
                </TouchableOpacity>
              </View>

              {/* Subpestañas: Guardias vs Horarios Especiales */}
              <View style={{ flexDirection: 'row', backgroundColor: theme.background, borderRadius: 12, padding: 4, marginBottom: 14, borderWidth: 1, borderColor: theme.border, gap: 6 }}>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center', backgroundColor: notasTab === 'guardias' ? theme.primary : 'transparent' }}
                  onPress={() => setNotasTab('guardias')}
                >
                  <Text style={{ fontWeight: '800', fontSize: 13, color: notasTab === 'guardias' ? theme.headerText : theme.textMuted }}>
                    Guardias ({guardias.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center', backgroundColor: notasTab === 'especiales' ? theme.primary : 'transparent' }}
                  onPress={() => setNotasTab('especiales')}
                >
                  <Text style={{ fontWeight: '800', fontSize: 13, color: notasTab === 'especiales' ? theme.headerText : theme.textMuted }}>
                    Horario Especial ({especiales.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {notasTab === 'guardias' ? (
                <ScrollView keyboardShouldPersistTaps="handled">
                  {!isReadOnly && (
                    <View style={{ backgroundColor: theme.background, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: theme.border, marginBottom: 14 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted, marginBottom: 8 }}>Agregar unidad de guardia</Text>
                      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                        <TextInput
                          style={{ flex: 1, backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, borderRadius: 10, padding: 11, color: theme.inputText, fontSize: 16, fontWeight: '800', textAlign: 'center' }}
                          placeholder="ECO"
                          placeholderTextColor={theme.placeholderText}
                          keyboardType="number-pad"
                          maxLength={4}
                          value={newGuardiaEco}
                          onChangeText={(t) => setNewGuardiaEco(t.replace(/[^0-9]/g, ''))}
                        />
                        <TouchableOpacity
                          style={{ paddingHorizontal: 14, justifyContent: 'center', borderRadius: 10, borderWidth: 1.5, borderColor: '#10b981', backgroundColor: newGuardiaRuta === 'MEX' ? '#10b981' : 'transparent' }}
                          onPress={() => setNewGuardiaRuta('MEX')}
                        >
                          <Text style={{ fontWeight: '900', color: newGuardiaRuta === 'MEX' ? '#ffffff' : '#10b981' }}>MEX</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={{ paddingHorizontal: 14, justifyContent: 'center', borderRadius: 10, borderWidth: 1.5, borderColor: '#ef4444', backgroundColor: newGuardiaRuta === 'REY' ? '#ef4444' : 'transparent' }}
                          onPress={() => setNewGuardiaRuta('REY')}
                        >
                          <Text style={{ fontWeight: '900', color: newGuardiaRuta === 'REY' ? '#ffffff' : '#ef4444' }}>REY</Text>
                        </TouchableOpacity>
                      </View>
                      <TextInput
                        style={{ backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, borderRadius: 10, padding: 10, color: theme.inputText, fontSize: 14, marginBottom: 10 }}
                        placeholder="Nota opcional (ej. 1ra guardia, apoyo...)"
                        placeholderTextColor={theme.placeholderText}
                        value={newGuardiaNota}
                        onChangeText={setNewGuardiaNota}
                      />
                      <TouchableOpacity
                        style={{ backgroundColor: theme.primary, paddingVertical: 12, borderRadius: 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 }}
                        onPress={handleAddGuardia}
                      >
                        <Feather name="plus" size={18} color={theme.headerText} />
                        <Text style={{ color: theme.headerText, fontWeight: '800', fontSize: 14 }}>Agregar a Guardias</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {guardias.length === 0 ? (
                    <Text style={{ color: theme.textMuted, textAlign: 'center', paddingVertical: 24 }}>
                      No hay guardias anotadas todavía.
                    </Text>
                  ) : (
                    guardias.map((g, idx) => (
                      <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.background, borderWidth: 1, borderColor: theme.border, borderRadius: 10, padding: 12, marginBottom: 8, gap: 10 }}>
                        <Text style={{ color: theme.textMuted, fontWeight: '900', width: 28 }}>G{idx + 1}</Text>
                        <Text style={{ color: theme.text, fontWeight: '900', fontSize: 16, minWidth: 52 }}>{g.eco}</Text>
                        <TouchableOpacity
                          disabled={isReadOnly}
                          onPress={() => setGuardias(prev => prev.map(item => item.id === g.id ? { ...item, ruta: item.ruta === 'REY' ? 'MEX' : 'REY' } : item))}
                          style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1.2, borderColor: g.ruta === 'REY' ? '#ef4444' : '#10b981' }}
                        >
                          <Text style={{ fontWeight: '900', fontSize: 12, color: g.ruta === 'REY' ? '#ef4444' : '#10b981' }}>{g.ruta}</Text>
                        </TouchableOpacity>
                        <Text style={{ flex: 1, color: theme.textMuted, fontSize: 12 }} numberOfLines={2}>{g.nota || ''}</Text>
                        {!isReadOnly && (
                          <TouchableOpacity onPress={() => setGuardias(prev => prev.filter(item => item.id !== g.id))}>
                            <Feather name="trash-2" size={17} color="#ef4444" />
                          </TouchableOpacity>
                        )}
                      </View>
                    ))
                  )}
                </ScrollView>
              ) : (
                <ScrollView keyboardShouldPersistTaps="handled">
                  {!isReadOnly && (
                    <View style={{ backgroundColor: theme.background, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: theme.border, marginBottom: 14 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: theme.textMuted, marginBottom: 8 }}>Agregar unidad en horario especial</Text>
                      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                        <TextInput
                          style={{ flex: 1, backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, borderRadius: 10, padding: 11, color: theme.inputText, fontSize: 15, fontWeight: '800', textAlign: 'center' }}
                          placeholder="Hora (05:15)"
                          placeholderTextColor={theme.placeholderText}
                          keyboardType="number-pad"
                          maxLength={5}
                          value={newEspecialHora}
                          onChangeText={(t) => {
                            const digits = t.replace(/[^0-9]/g, '');
                            if (!t.includes(':') && digits.length === 4) {
                              setNewEspecialHora(`${digits.slice(0, 2)}:${digits.slice(2, 4)}`);
                            } else {
                              setNewEspecialHora(t);
                            }
                          }}
                        />
                        <TextInput
                          style={{ flex: 1, backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, borderRadius: 10, padding: 11, color: theme.inputText, fontSize: 15, fontWeight: '800', textAlign: 'center' }}
                          placeholder="ECO"
                          placeholderTextColor={theme.placeholderText}
                          keyboardType="number-pad"
                          maxLength={4}
                          value={newEspecialEco}
                          onChangeText={(t) => setNewEspecialEco(t.replace(/[^0-9]/g, ''))}
                        />
                      </View>
                      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                        <TouchableOpacity
                          style={{ flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10, borderWidth: 1.5, borderColor: '#10b981', backgroundColor: newEspecialRuta === 'MEX' ? '#10b981' : 'transparent' }}
                          onPress={() => setNewEspecialRuta('MEX')}
                        >
                          <Text style={{ fontWeight: '900', color: newEspecialRuta === 'MEX' ? '#ffffff' : '#10b981' }}>MEX</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={{ flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10, borderWidth: 1.5, borderColor: '#ef4444', backgroundColor: newEspecialRuta === 'REY' ? '#ef4444' : 'transparent' }}
                          onPress={() => setNewEspecialRuta('REY')}
                        >
                          <Text style={{ fontWeight: '900', color: newEspecialRuta === 'REY' ? '#ffffff' : '#ef4444' }}>REY</Text>
                        </TouchableOpacity>
                      </View>
                      <TextInput
                        style={{ backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, borderRadius: 10, padding: 10, color: theme.inputText, fontSize: 14, marginBottom: 10 }}
                        placeholder="Nota opcional (ej. Directo, Refuerzo...)"
                        placeholderTextColor={theme.placeholderText}
                        value={newEspecialNota}
                        onChangeText={setNewEspecialNota}
                      />
                      <TouchableOpacity
                        style={{ backgroundColor: theme.primary, paddingVertical: 12, borderRadius: 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 }}
                        onPress={handleAddEspecial}
                      >
                        <Feather name="plus" size={18} color={theme.headerText} />
                        <Text style={{ color: theme.headerText, fontWeight: '800', fontSize: 14 }}>Agregar Horario Especial</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {especiales.length === 0 ? (
                    <Text style={{ color: theme.textMuted, textAlign: 'center', paddingVertical: 24 }}>
                      No hay horarios especiales anotados.
                    </Text>
                  ) : (
                    especiales.map((esp) => (
                      <View key={esp.id} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.background, borderWidth: 1, borderColor: theme.border, borderRadius: 10, padding: 12, marginBottom: 8, gap: 10 }}>
                        <Text style={{ color: theme.primary, fontWeight: '900', fontSize: 14, width: 48 }}>{esp.horario}</Text>
                        <Text style={{ color: theme.text, fontWeight: '900', fontSize: 16, minWidth: 50 }}>{esp.eco}</Text>
                        <TouchableOpacity
                          disabled={isReadOnly}
                          onPress={() => setEspeciales(prev => prev.map(item => item.id === esp.id ? { ...item, ruta: item.ruta === 'REY' ? 'MEX' : 'REY' } : item))}
                          style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1.2, borderColor: esp.ruta === 'REY' ? '#ef4444' : '#10b981' }}
                        >
                          <Text style={{ fontWeight: '900', fontSize: 12, color: esp.ruta === 'REY' ? '#ef4444' : '#10b981' }}>{esp.ruta}</Text>
                        </TouchableOpacity>
                        <Text style={{ flex: 1, color: theme.textMuted, fontSize: 12 }} numberOfLines={2}>{esp.nota || ''}</Text>
                        {!isReadOnly && (
                          <TouchableOpacity onPress={() => setEspeciales(prev => prev.filter(item => item.id !== esp.id))}>
                            <Feather name="trash-2" size={17} color="#ef4444" />
                          </TouchableOpacity>
                        )}
                      </View>
                    ))
                  )}
                </ScrollView>
              )}
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Novedades RD: Modal Clonar */}
        <Modal visible={cloneModalVisible} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: theme.surface }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>Clonar Plantilla Diaria</Text>
                <TouchableOpacity onPress={() => setCloneModalVisible(false)}><Feather name="x" size={24} color={theme.textMuted} /></TouchableOpacity>
              </View>
              <Text style={{ color: theme.textMuted, marginBottom: 15, fontSize: 14 }}>
                Selecciona un rol anterior. Se copiarán los horarios y frecuencias, pero los ECOs quedarán vacíos.
              </Text>
              {loadingRoles ? (
                <ActivityIndicator size="large" color={theme.primary} />
              ) : (
                <FlatList
                  data={pastRoles}
                  keyExtractor={item => item.id.toString()}
                  renderItem={({ item }) => (
                    <TouchableOpacity 
                      style={{ padding: 15, borderBottomWidth: 1, borderBottomColor: theme.border, flexDirection: 'row', justifyContent: 'space-between' }}
                      onPress={() => handleCloneRole(item.id)}
                    >
                      <Text style={{ fontWeight: 'bold', color: theme.text }}>{item.fecha}</Text>
                      <Text style={{ color: theme.primary }}>{item.base_operativa}</Text>
                    </TouchableOpacity>
                  )}
                  ListEmptyComponent={<Text style={{ color: theme.textMuted, textAlign: 'center', padding: 20 }}>No hay roles anteriores</Text>}
                />
              )}
            </View>
          </View>
        </Modal>

      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

function getStyles(theme: any) { return StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: theme.border
  },
  backBtn: { padding: 4 },
  title: { fontSize: 16, fontWeight: '600', color: theme.text },
  
  tableHeader: {
    flexDirection: 'row',
    paddingHorizontal: 15,
    paddingVertical: 12,
    backgroundColor: theme.background,
    borderBottomWidth: 1,
    borderBottomColor: theme.border
  },
  th: { color: theme.textMuted, fontSize: 12, fontWeight: '600', textAlign: 'center' },
  
  content: { padding: 10, paddingBottom: 40 },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: theme.background
  },
  td: { color: theme.text, fontSize: 14, textAlign: 'center' },
  
  inputCell: {
    backgroundColor: theme.inputBg,
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: theme.inputBorder,
    paddingVertical: 8,
    paddingHorizontal: 8,
    fontSize: 14,
    color: theme.inputText,
    textAlign: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3
  },
  fab: { paddingVertical: 6,
    fontSize: 14
  },

  btnAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    marginTop: 10,
    borderWidth: 1,
    borderColor: theme.border,
    borderStyle: 'dashed',
    borderRadius: 8
  },

  footer: {
    flexDirection: 'row',
    padding: 15,
    borderTopWidth: 1,
    borderTopColor: theme.border,
    backgroundColor: theme.background,
    gap: 15
  },
  btnShare: { flex: 1, backgroundColor: theme.primary, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 6, borderRadius: 6, gap: 4 },
  btnGuardar: { flex: 1, backgroundColor: theme.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 6, borderRadius: 6, gap: 4 },
  btnGuardarText: { color: theme.headerText, fontSize: 13, fontWeight: 'bold' },
  
  guardiasNoteTab: {
    position: 'absolute',
    right: 0,
    bottom: 168,
    backgroundColor: '#FEF08A',
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
    borderWidth: 1.5,
    borderRightWidth: 0,
    borderColor: '#CA8A04',
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    zIndex: 110,
    shadowColor: '#000',
    shadowOffset: { width: -2, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 9,
  },
  guardiasNoteTabText: {
    color: '#0F172A',
    fontSize: 12,
    fontWeight: '900',
  },
  guardiasNoteBadge: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 19,
    height: 19,
    paddingHorizontal: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  guardiasNoteBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },

  marcatextosContainer: {
    position: 'absolute',
    bottom: 100,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: theme.surface,
    gap: 15,
    borderRadius: 30,
    zIndex: 100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 8,
    borderWidth: 1,
    borderColor: theme.border
  },
  colorCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center'
  },
  colorCircleActive: { borderWidth: 3, borderColor: theme.isDark ? '#FFFFFF' : '#0f172a', transform: [{ scale: 1.2 }] },

  // Modal Selector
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
