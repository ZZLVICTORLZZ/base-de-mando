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
  }, [rows]);

  const performAutoSave = async () => {
    if (isReadOnly || loading || rows.length === 0) return;
    try {
      let currentUser = await AsyncStorage.getItem('apolo11_user_name');
      if (!currentUser || currentUser.toLowerCase() === 'tablerista') {
        currentUser = 'Emiliano';
      }
      const targetId = activeRolId || (rId as string);
      if (targetId) {
        await supabase.from('roles_del_dia').update({ rows: rows }).eq('id', targetId);
        setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      } else if (actualPId) {
        let fechaBd = fechaStr || getLocalDateISO();
        if (fechaStr && typeof fechaStr === 'string' && fechaStr.includes('/')) {
          const parts = fechaStr.split('/');
          if (parts.length === 3) fechaBd = `${parts[2]}-${parts[1]}-${parts[0]}`;
        }
        const newRol = {
          plantilla_base_id: actualPId,
          rows: rows,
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
    setRows(data.rows || []);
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
    setRows(data.rows || []);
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
        eco: ''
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
        eco: ''
      };
      return calculateTimes([...prevRows, newRow], Math.max(0, prevRows.length - 1), 'frec');
    });
  };

  const handleSaveRol = async () => {
    setSaving(true);
    let errorObj = null;
    const targetId = activeRolId || (rId as string);

    if (targetId) {
      // Estamos editando un rol existente
      const { error } = await supabase.from('roles_del_dia').update({ rows: rows }).eq('id', targetId);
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
        rows: rows,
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
            <Text style={[styles.th, { flex: 0.4, color: theme.textMuted }]}>NO.</Text>
            <Text style={[styles.th, { flex: 0.9, color: theme.textMuted }]}>FREC.</Text>
            <Text style={[styles.th, { flex: 1.4, color: theme.textMuted }]}>HORARIO</Text>
            <Text style={[styles.th, { flex: 1.1, color: theme.text }]}>ECO</Text>
            {!isReadOnly && <Text style={[styles.th, { width: 58, color: theme.textMuted }]}>ACC</Text>}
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

                      {/* 2 Columnas (Corte en Turno 25) */}
                      <View style={{ flexDirection: 'row', gap: 40 }}>
                        
                        {/* Columna Izquierda (1-25) */}
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', backgroundColor: '#88D8C0', borderBottomWidth: 2, borderColor: theme.text, paddingVertical: 8, marginBottom: 8 }}>
                            <Text style={{ flex: 0.5, color: '#0f172a', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>NO.</Text>
                            <Text style={{ flex: 1, color: '#0f172a', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>FREC.</Text>
                            <Text style={{ flex: 1.2, color: '#0f172a', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>HORARIO</Text>
                            <Text style={{ flex: 1.5, color: '#0f172a', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>ECO</Text>
                          </View>
                          {rows.slice(0, 25).map((row) => (
                            <View key={row.id} style={{ flexDirection: 'row', backgroundColor: row.highlightColor ? `${row.highlightColor}60` : 'transparent', borderBottomWidth: 1, borderColor: theme.border, paddingVertical: 10 }}>
                              <Text style={{ flex: 0.5, color: '#0f172a', fontWeight: 'bold', fontSize: 18, textAlign: 'center', borderRightWidth: 1, borderColor: theme.border }}>{row.no}</Text>
                              <Text style={{ flex: 1, color: '#000080', fontSize: 18, textAlign: 'center', fontWeight: 'bold' }}>{row.frec}</Text>
                              <Text style={{ flex: 1.2, color: '#000080', fontSize: 20, textAlign: 'center', fontWeight: 'bold' }}>{row.horario}</Text>
                              <Text style={{ flex: 1.5, color: '#0f172a', fontSize: 20, textAlign: 'center', fontWeight: 'bold' }}>{row.eco || '-'}</Text>
                            </View>
                          ))}
                        </View>

                        {/* Columna Derecha (26 en adelante) */}
                        {rows.length > 25 && (
                          <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', backgroundColor: '#88D8C0', borderBottomWidth: 2, borderColor: theme.text, paddingVertical: 8, marginBottom: 8 }}>
                              <Text style={{ flex: 0.5, color: '#0f172a', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>NO.</Text>
                              <Text style={{ flex: 1, color: '#0f172a', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>FREC.</Text>
                              <Text style={{ flex: 1.2, color: '#0f172a', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>HORARIO</Text>
                              <Text style={{ flex: 1.5, color: '#0f172a', fontWeight: 'bold', fontSize: 18, textAlign: 'center' }}>ECO</Text>
                            </View>
                            {rows.slice(25).map((row) => (
                              <View key={row.id} style={{ flexDirection: 'row', backgroundColor: row.highlightColor ? `${row.highlightColor}60` : 'transparent', borderBottomWidth: 1, borderColor: theme.border, paddingVertical: 10 }}>
                                <Text style={{ flex: 0.5, color: '#0f172a', fontWeight: 'bold', fontSize: 20, textAlign: 'center', borderRightWidth: 1, borderColor: theme.border }}>{row.no}</Text>
                                <Text style={{ flex: 1, color: '#000080', fontSize: 20, textAlign: 'center', fontWeight: 'bold' }}>{row.frec}</Text>
                                <Text style={{ flex: 1.2, color: '#000080', fontSize: 20, textAlign: 'center', fontWeight: 'bold' }}>{row.horario}</Text>
                                <Text style={{ flex: 1.5, color: '#0f172a', fontSize: 20, textAlign: 'center', fontWeight: 'bold' }}>{row.eco || '-'}</Text>
                              </View>
                            ))}
                          </View>
                        )}
                        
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
                      style={{ flex: 0.4, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Text style={[styles.td, { fontWeight: 'bold', color: theme.text }]}>{row.no}</Text>
                    </TouchableOpacity>
                    
                    <View style={{ flex: 0.9, paddingHorizontal: 2 }}>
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

                    <View style={{ flex: 1.4, paddingHorizontal: 1, justifyContent: 'center' }}>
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
                    
                    <View style={{ flex: 1.1, paddingHorizontal: 2 }}>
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

                    {!isReadOnly && (
                      <View style={{ width: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
                        <TouchableOpacity
                          activeOpacity={0.65}
                          hitSlop={{ top: 8, bottom: 8, left: 4, right: 2 }}
                          style={{ width: 26, height: 30, borderRadius: 7, backgroundColor: '#10b98120', borderWidth: 1, borderColor: '#10b98160', alignItems: 'center', justifyContent: 'center' }}
                          onPress={() => handleInsertRow(index)}
                        >
                          <Feather name="plus" size={14} color="#10b981" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          activeOpacity={0.65}
                          hitSlop={{ top: 8, bottom: 8, left: 2, right: 4 }}
                          style={{ width: 26, height: 30, borderRadius: 7, backgroundColor: '#ef444420', borderWidth: 1, borderColor: '#ef444460', alignItems: 'center', justifyContent: 'center' }}
                          onPress={() => handleRemoveRow(row.id)}
                        >
                          <Feather name="trash-2" size={14} color="#ef4444" />
                        </TouchableOpacity>
                      </View>
                    )}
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
    backgroundColor: theme.isDark ? theme.inputBg : '#EAE5CE',
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: theme.isDark ? theme.inputBorder : '#C8C0AD',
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
