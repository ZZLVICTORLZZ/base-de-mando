import React, { useState, useEffect, useRef } from 'react';
import { useTheme, shareCapturedReportImage } from '../src/theme/ThemeContext';
import { View, Text, Linking, Image, StyleSheet, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform, Modal, Alert, LayoutAnimation, UIManager, Pressable, FlatList } from 'react-native';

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
import { decode } from 'base64-arraybuffer';

let FileSystemLegacy: any = null;
try {
  FileSystemLegacy = require('expo-file-system/legacy');
} catch {
  try {
    FileSystemLegacy = require('expo-file-system');
  } catch {}
}

let ImagePicker: any = null;
try {
  ImagePicker = require('expo-image-picker');
} catch {}

let ImageManipulator: any = null;
try {
  ImageManipulator = require('expo-image-manipulator');
} catch {}

let CameraView: any = View;
let useCameraPermissions: () => [any, () => Promise<any>] = () => [
  { granted: false },
  async () => ({ granted: false }),
];
try {
  const camMod = require('expo-camera');
  if (camMod?.CameraView) CameraView = camMod.CameraView;
  if (camMod?.useCameraPermissions) useCameraPermissions = camMod.useCameraPermissions;
} catch {}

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
        <View style={[styles.modalContent, { height: 'auto', paddingBottom: 30 }, { backgroundColor: theme.surface }]}>
          <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Configurar Frecuencia</Text>
            <TouchableOpacity onPress={onClose}>
              <Feather name="x" size={24} color="#94a3b8" />
            </TouchableOpacity>
          </View>
          
          <TextInput 
            style={{ backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, borderRadius: 12, color: theme.inputText, padding: 18, fontSize: 24, fontWeight: 'bold', marginBottom: 25, textAlign: 'center' }}
            value={val}
            onChangeText={setVal}
            keyboardType="number-pad"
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

export default function EditorTREALScreen() {
  const { theme, themeName } = useTheme();
  const styles = getStyles(theme);
  const { source_rol_id, rol_id, mode, base_chequeo } = useLocalSearchParams();
  const isReadOnly = mode === 'view';
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [plantillaName, setPlantillaName] = useState('');
  const [tipoRolName, setTipoRolName] = useState('');
  const [tableFecha, setTableFecha] = useState<string>(() => getLocalDateISO());
  const [obsGeneral, setObsGeneral] = useState('');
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

  // Estados para Registro Manual (Foto + Justificación Obligatoria en Observaciones)
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [manualTargetRowId, setManualTargetRowId] = useState<string | null>(null);
  const [manualInsertAfterIndex, setManualInsertAfterIndex] = useState<number | null>(null);
  const [manualEcoInput, setManualEcoInput] = useState('');
  const [manualAborxInput, setManualAborxInput] = useState('');
  const [manualPaxInput, setManualPaxInput] = useState('');
  const [manualObsInput, setManualObsInput] = useState('');

  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  
  // Tema oscuro automático acorde al tema elegido en Ajustes
  const isDarkMode = theme.isDark;
  const [searchEco, setSearchEco] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [nfcPaxModalVisible, setNfcPaxModalVisible] = useState(false);
  const [nfcPaxRowId, setNfcPaxRowId] = useState<string | null>(null);
  const [nfcModalStep, setNfcModalStep] = useState<'aborx' | 'pax'>('pax');
  const [nfcAborxValue, setNfcAborxValue] = useState('');
  const [nfcPaxValue, setNfcPaxValue] = useState('');
  const aborxInputRef = useRef<any>(null);
  const paxInputRef = useRef<any>(null);
  useEffect(() => {
    if (nfcPaxModalVisible) {
      setTimeout(() => {
        if (nfcModalStep === 'aborx') aborxInputRef.current?.focus();
        else paxInputRef.current?.focus();
      }, 150);
    }
  }, [nfcPaxModalVisible, nfcModalStep]);
  const [isNfcScanning, setIsNfcScanning] = useState(false);
  const [activeRolId, setActiveRolId] = useState<string | null>((rol_id as string) || null);
  const activeRolIdRef = useRef<string | null>((rol_id as string) || null);
  const [lastSavedTime, setLastSavedTime] = useState<string>('');
  const [unidadesList, setUnidadesList] = useState<any[]>([]);
  const [paxPromedioDia, setPaxPromedioDia] = useState<number>(0);
  const [syncStatus, setSyncStatus] = useState<'online'|'offline'|'syncing'>('online');
  const [userAccessLevel, setUserAccessLevel] = useState(0);
  const [isAllowedToEdit, setIsAllowedToEdit] = useState(true);
  const [matchedOtpId, setMatchedOtpId] = useState<string | null>(null);
  
  // Camara
  const [permission, requestPermission] = useCameraPermissions();
  const [isCameraVisible, setIsCameraVisible] = useState(false);
  const [photoViewerVisible, setPhotoViewerVisible] = useState(false);
  const [photoViewerUrl, setPhotoViewerUrl] = useState('');
  const [photoViewerFallbackUrl, setPhotoViewerFallbackUrl] = useState('');
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoLoadError, setPhotoLoadError] = useState(false);
  const [qrCooldown, setQrCooldown] = useState(false);
  
  
  useEffect(() => {
    AsyncStorage.getItem('apolo11_user_level').then(val => setUserAccessLevel(val ? parseInt(val) : 0));
    
    SyncManager.setOnSyncStatusChange((status) => {
      setSyncStatus(status);
    });

    // Subscripción Realtime
    const targetId = activeRolId || rol_id;
    let channel: any;
    if (targetId) {
      channel = supabase.channel(`public:tablas_treal:${targetId}`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'tablas_treal', filter: `id=eq.${targetId}` }, (payload) => {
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

  const syncToOTP = async (currentRows: any[], targetOtpId: string | null = matchedOtpId) => {
    if (!targetOtpId) return;
    try {
      const otpRows = currentRows.map(r => {
        const rowCopy = { ...r };
        delete rowCopy.isGhost;
        delete rowCopy.es_manual;
        return rowCopy;
      });
      await SyncManager.queueOTPUpdate(targetOtpId, otpRows);
    } catch(e) {
      console.log(e);
    }
  };

  const openCamera = async () => {
    if (isReadOnly || !isAllowedToEdit) return;
    if (!permission?.granted) {
      const { granted } = await requestPermission();
      if (!granted) {
        Alert.alert("Permiso Denegado", "Se requiere acceso a la cámara para escanear los códigos QR de Saturno V.");
        return;
      }
    }
    setIsCameraVisible(true);
  };


  const isUploadingPhotoQueueRef = useRef(false);

  // Verifica si la red tiene señal fuerte midiendo latencia real contra Supabase (< 1800ms)
  const checkStrongNetworkSignal = async (): Promise<boolean> => {
    try {
      const start = Date.now();
      const timeoutPromise = new Promise<{ error: any }>((resolve) =>
        setTimeout(() => resolve({ error: 'timeout' }), 1800)
      );
      const pingPromise = supabase.from('unidades').select('id', { head: true }).limit(1);
      const res: any = await Promise.race([pingPromise, timeoutPromise]);
      const latency = Date.now() - start;
      return !res?.error && latency < 1800;
    } catch {
      return false;
    }
  };

  const uploadSingleRowPhoto = async (targetIdRow: string, localUri: string, currentRowsSnapshot: any[], isPaxModal: boolean, base64Data?: string) => {
    try {
      const strongSignal = await checkStrongNetworkSignal();
      if (!strongSignal) {
        // Señal débil: dejar en estado 'pending' para que el monitor de señal la suba cuando mejore
        setRows(prev => {
          const next = prev.map(r => r.id === targetIdRow ? { ...r, localPhotoUri: localUri, photoUploadStatus: 'pending' } : r);
          const targetId = activeRolId || (rol_id as string);
          if (targetId) SyncManager.queueTREALUpdate(targetId, next);
          return next;
        });
        showToast("Señal débil: foto en cola, se subirá al detectar buena red ⏳");
        return false;
      }

      const fileName = `treal_${targetIdRow}_${Date.now()}.jpg`;
      let uploadBody: ArrayBuffer;

      if (base64Data) {
        uploadBody = decode(base64Data);
      } else if (Platform.OS !== 'web' && FileSystemLegacy?.readAsStringAsync) {
        const b64 = await FileSystemLegacy.readAsStringAsync(localUri, {
          encoding: FileSystemLegacy.EncodingType?.Base64 || 'base64',
        });
        uploadBody = decode(b64);
      } else {
        const response = await fetch(localUri);
        uploadBody = await response.arrayBuffer();
      }

      const { error } = await supabase.storage.from('checkin_photos').upload(fileName, uploadBody, { contentType: 'image/jpeg', upsert: true });
      if (error) {
        throw error;
      }

      const finalPhotoUrl = supabase.storage.from('checkin_photos').getPublicUrl(fileName).data.publicUrl;

      setRows(prev => {
        const baseList = prev.length > 0 ? prev : currentRowsSnapshot;
        const finalRows = baseList.map(r => r.id === targetIdRow ? { ...r, photoUrl: finalPhotoUrl, localPhotoUri: localUri, photoUploadStatus: 'uploaded' } : r);
        const targetId = activeRolId || (rol_id as string);
        if (targetId) {
          SyncManager.queueTREALUpdate(targetId, finalRows);
          syncToOTP(finalRows);
        }
        if (isPaxModal && targetId) {
          const row = finalRows.find(r => r.id === targetIdRow);
          if (row) {
            supabase.from('firmas_operativas').insert([{
              treal_id: targetId,
              treal_row_id: row.id,
              fecha: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`,
              base: plantillaName,
              checador: creadorName || 'Desconocido',
              horario: row.horario,
              eco: row.eco,
              pax: row.pax,
              photo_url: finalPhotoUrl
            }]).then();
          }
        }
        return finalRows;
      });

      showToast("Evidencia respaldada en la nube ✅");
      return true;
    } catch (err) {
      console.log('Photo upload deferred due to weak signal:', err);
      setRows(prev => prev.map(r => r.id === targetIdRow ? { ...r, localPhotoUri: localUri, photoUploadStatus: 'pending' } : r));
      showToast("Señal inestable: foto guardada, subiendo en cuanto mejore la red ⏳");
      return false;
    }
  };

  // Monitor automático en segundo plano: sube las fotos pendientes cuando detecta señal fuerte
  useEffect(() => {
    const pendingRows = rows.filter(r => !r.isGhost && r.localPhotoUri && !r.photoUrl && (r.photoUploadStatus === 'pending' || r.photoUploadStatus === 'uploading'));
    if (pendingRows.length === 0) return;

    const timer = setInterval(async () => {
      if (isUploadingPhotoQueueRef.current) return;
      const strong = await checkStrongNetworkSignal();
      if (!strong) return;

      isUploadingPhotoQueueRef.current = true;
      try {
        for (const pRow of pendingRows) {
          await uploadSingleRowPhoto(pRow.id, pRow.localPhotoUri, rows, false);
        }
      } finally {
        isUploadingPhotoQueueRef.current = false;
      }
    }, 8000);

    return () => clearInterval(timer);
  }, [rows, activeRolId, rol_id]);

  const handleMandatoryPhoto = async (targetIdRow: string, updatedRowsArg: any[], isPaxModal: boolean) => {
    try {
      const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert("Permiso Denegado", "Se requiere acceso a la cámara para tomar la foto obligatoria.");
        return false;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: false,
        quality: 0.5,
      });

      if (result.canceled) {
        Alert.alert("Foto Obligatoria", "Debes tomar la fotografía de la unidad para registrar la checada.");
        return false;
      }

      const manipResult = await ImageManipulator.manipulateAsync(
        result.assets[0].uri,
        [{ resize: { width: 800 } }],
        { compress: 0.45, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );

      // Guardar inmediatamente la foto local y poner estado 'uploading' sin bloquear al checador
      const initialRows = updatedRowsArg.map(r =>
        r.id === targetIdRow ? { ...r, localPhotoUri: manipResult.uri, photoUploadStatus: 'uploading' } : r
      );
      setRows(initialRows);

      const targetId = activeRolId || (rol_id as string);
      if (targetId) {
        SyncManager.queueTREALUpdate(targetId, initialRows);
        syncToOTP(initialRows);
      }

      // Intentar subida verificando señal fuerte usando base64 nativo
      uploadSingleRowPhoto(targetIdRow, manipResult.uri, initialRows, isPaxModal, manipResult.base64);
      return true;

    } catch (e) {
      console.error('Camera error', e);
      Alert.alert("Error", "No se pudo procesar la foto.");
      return false;
    }
  };

  // Busca si la misma unidad (ECO) ya fue checada hace menos de 15 minutos en la misma tabla
  const findRecentDuplicateEco = (targetEco: string, targetHorarioStr: string, excludeRowId?: string) => {
    const cleanTarget = String(targetEco || '').replace(/[^0-9]/g, '');
    if (!cleanTarget || !targetHorarioStr || !targetHorarioStr.includes(':')) return null;

    const [tH, tM] = targetHorarioStr.split(':').map(Number);
    if (isNaN(tH) || isNaN(tM)) return null;
    const targetTotalMins = tH * 60 + tM;

    return rows.find((r: any) => {
      if (!r || r.isGhost || (excludeRowId && r.id === excludeRowId)) return false;
      const rEco = String(r.eco || '').replace(/[^0-9]/g, '');
      if (rEco !== cleanTarget || !r.horario || !r.horario.includes(':')) return false;
      const [rH, rM] = r.horario.split(':').map(Number);
      if (isNaN(rH) || isNaN(rM)) return false;
      const diff = Math.abs(targetTotalMins - (rH * 60 + rM));
      return diff <= 15;
    });
  };

  const proceedWithQrCheckin = (eco: string, horarioStr: string) => {
    const isScannedBus = isAutobusEco(eco, autobusEcosSet);
    const hc: string | null = isScannedBus ? AUTO_BUS_HIGHLIGHT_COLOR : null;
    const ghostIndex = rows.findIndex((r: any) => r.isGhost);
    let newData = [...rows];
    const lowerCurrentBase = plantillaName.toLowerCase();
    const currentIsIndios = lowerCurrentBase.includes('indios');
    const currentIsLagos = lowerCurrentBase.includes('lagos') || lowerCurrentBase.includes('lago');
    const currentIsJardines = lowerCurrentBase.includes('jardines') || lowerCurrentBase.includes('jardin');
    const currentIsPuente = lowerCurrentBase.includes('puente') || lowerCurrentBase.includes('mexiquense');
    const currentShowPax = currentIsIndios || currentIsLagos || currentIsJardines || currentIsPuente;
    const currentShowAborx = currentIsLagos || currentIsJardines || currentIsPuente;
    
    if (ghostIndex !== -1) {
      newData[ghostIndex] = {
        ...newData[ghostIndex],
        eco: eco,
        horario: horarioStr,
        isGhost: false,
        es_manual: false,
        highlightColor: hc
      };
      
      const recalculatedRows = calculateTimes(newData, ghostIndex, 'horario');
      setRows(recalculatedRows);
      
      if (!currentShowPax) {
        handleMandatoryPhoto(newData[ghostIndex].id, recalculatedRows, false);
      }
    } else {
      const lastRow = rows[rows.length - 1];
      const prevFrec = lastRow?.frec || '';
      const newRow = { 
        id: Date.now().toString(), 
        no: (lastRow?.no || 0) + 1, 
        frec: prevFrec, 
        horario: horarioStr, 
        eco: eco, 
        ruta: 'MEX', 
        observaciones: '', 
        pax: '',
        aborx: '',
        es_manual: false,
        highlightColor: hc,
        isGhost: false
      };
      newData.push(newRow);
      
      const recalculatedRows = calculateTimes(newData, newData.length - 1, 'horario');
      setRows(recalculatedRows);
      
      if (!currentShowPax) {
        handleMandatoryPhoto(newRow.id, recalculatedRows, false);
      }
    }

    // Solicitar ABORX -> PAX (en Lagos 2, Jardines, Puente Mexiquense) o solo PAX (en Indios Verdes) antes de la foto
    const targetRowId = ghostIndex !== -1 ? newData[ghostIndex].id : newData[newData.length - 1].id;

    if (currentShowPax) {
      setNfcPaxRowId(targetRowId);
      setNfcAborxValue('');
      setNfcPaxValue('');
      setNfcModalStep(currentShowAborx ? 'aborx' : 'pax');
      setTimeout(() => setNfcPaxModalVisible(true), 300);
    } else {
      if (activeRolId || rol_id) {
        supabase.from('firmas_operativas').insert([{
          treal_id: activeRolId || rol_id,
          treal_row_id: targetRowId,
          fecha: new Date().toISOString().split('T')[0],
          base: plantillaName,
          checador: creadorName || 'Desconocido',
          horario: horarioStr,
          eco: eco,
          pax: null
        }]).then();
      }
    }
  };

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (qrCooldown) return;
    
    // Ignorar códigos que no sean de Saturno V
    if (!data.includes('saturnov://checkin/unit?token=')) return;
    
    setQrCooldown(true);
    setTimeout(() => setQrCooldown(false), 2000);
    
    const token = data.split('token=')[1];
    if (!token) return;

    const unidad = unidadesList.find(u => u.qr_token === token);
    
    if (!unidad) {
      Alert.alert("Unidad No Encontrada", "El código QR pertenece a una unidad que no está registrada en el sistema o su código fue revocado.");
      setIsCameraVisible(false);
      return;
    }

    const eco = String(unidad.numero);
    const now = new Date();
    const horas = String(now.getHours()).padStart(2, '0');
    const minutos = String(now.getMinutes()).padStart(2, '0');
    const horarioStr = `${horas}:${minutos}`;

    setIsCameraVisible(false);

    const dupRow = findRecentDuplicateEco(eco, horarioStr);
    if (dupRow) {
      Alert.alert(
        "Posible Checada Duplicada",
        `La unidad ${eco} ya fue checada a las ${dupRow.horario}. ¿Deseas registrarla nuevamente?`,
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Registrar de nuevo", onPress: () => proceedWithQrCheckin(eco, horarioStr) }
        ]
      );
      return;
    }

    proceedWithQrCheckin(eco, horarioStr);
  };

  const handleSaveNfcPax = () => {
    if (showAborx && nfcModalStep === 'aborx') {
      setNfcModalStep('pax');
      return;
    }

    if (showAborx) {
      const aborxStr = nfcAborxValue.trim();
      const paxStr = nfcPaxValue.trim();
      const aborxNum = aborxStr !== '' ? parseInt(aborxStr, 10) : 0;
      const paxNum = paxStr !== '' ? parseInt(paxStr, 10) : NaN;
      if (aborxNum > 0 && (isNaN(paxNum) || paxNum < aborxNum)) {
        Alert.alert(
          'Seguro PAX ≥ ABORX',
          `El total de PAX (${paxStr || 'vacío'}) nunca puede ser menor que ABORX (${aborxNum}). Ingresa un valor igual o mayor a ${aborxNum}.`
        );
        return;
      }
    }

    if (nfcPaxRowId) {
      let updatedRows = [...rows];
      const rowIndex = updatedRows.findIndex(r => r.id === nfcPaxRowId);
      if (rowIndex !== -1) {
         updatedRows[rowIndex] = {
           ...updatedRows[rowIndex],
           ...(showAborx ? { aborx: nfcAborxValue.trim() } : {}),
           pax: nfcPaxValue.trim(),
         };
         setRows(updatedRows);
         setNfcPaxModalVisible(false); // Cerrar Inmediatamente
         
         // Timeout pequeño para no encimar la animacion del modal cerrando con la camara abriendo
         setTimeout(async () => {
             await handleMandatoryPhoto(nfcPaxRowId, updatedRows, true);
         }, 300);
         return;
      }
    }
    setNfcPaxModalVisible(false);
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
    
    // Las 5 bases TREAL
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

  const getExportTheme = (name: string) => {
      const lower = (name || '').toLowerCase();
      if (lower.includes('indios')) return { bg: '#fca5a5', border: '#ef4444', text: '#ef4444', emoji: '🗿' };
      if (lower.includes('nuevos') || lower.includes('paseos')) return { bg: '#fed7aa', border: '#f97316', text: '#ea580c', emoji: '🏙️' };
      if (lower.includes('lago')) return { bg: '#fef08a', border: '#eab308', text: '#ca8a04', emoji: '🏞️' };
      if (lower.includes('jardines') || lower.includes('jardin')) return { bg: '#ddd6fe', border: '#6D28D9', text: '#6D28D9', emoji: '🌳' };
      if (lower.includes('puente') || lower.includes('mexiquense')) return { bg: '#fecdd3', border: '#9F1239', text: '#9F1239', emoji: '🌉' };
      return { bg: '#fca5a5', border: '#ef4444', text: '#ef4444', emoji: '🚌' };
    };
    const exportTheme = getExportTheme(plantillaName);

  useEffect(() => {
    const init = async () => {
      const loadedUnidades = await fetchUnidades();
      if (rol_id) {
        // Viendo o editando un TREAL existente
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
        currentUser = 'Emiliano';
      }
      const targetId = activeRolIdRef.current || activeRolId || (rol_id as string);
      if (targetId) {
        const success = await SyncManager.queueTREALUpdate(targetId, rows);
        await syncToOTP(rows);
        setLastSavedTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      } else if (source_rol_id) {
        if (saving || savingRef.current) return;
        savingRef.current = true;
        try {
          // Primera vez que se autoguarda un nuevo TREAL
          let finalPlantillaId = null;
          if (source_rol_id !== 'empty') {
            const { data: sourceData } = await supabase.from('roles_del_dia').select('plantilla_base_id').eq('id', source_rol_id).single();
            finalPlantillaId = sourceData?.plantilla_base_id || null;
          }
          if (base_chequeo) {
            const { data: bData } = await supabase.from('plantillas_predeterminadas').select('id').ilike('name', `%${base_chequeo}%`).limit(1).single();
            if (bData) finalPlantillaId = bData.id;
          }
          
          const newTREAL = {
            fecha: getLocalDateISO(),
            plantilla_base_id: finalPlantillaId,
            creado_por: `[TREAL] ${currentUser} | ${plantillaName} | ${tipoRolName}` + (obsGeneral ? ` | OBS: ${obsGeneral}` : ''),
            rows: rows
          };
          const { data: inserted, error } = await supabase.from('tablas_treal').insert([newTREAL]).select('id').single();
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
    const { data, error } = await supabase.from('tablas_treal').select('*, plantillas_predeterminadas(name)').eq('id', rol_id).single();
    if (error || !data) {
      alert('Esta proyección ya no existe o fue eliminada.');
      router.back();
      return;
    }
    
    const parts = data.creado_por?.split('|') || [];
    const savedName = parts.length > 1 ? parts[1].trim() : '';
    const savedTipoRol = parts.length > 2 ? parts[2].trim() : ((data.plantillas_predeterminadas as any)?.name || '');
    const baseToUse = savedName || (data.plantillas_predeterminadas as any)?.name || 'Proyección Sin Nombre';
    
    setPlantillaName(baseToUse);
    setTipoRolName(savedTipoRol);
    if (data.fecha) setTableFecha(data.fecha);
    
    let rawCreador = parts[0]?.replace('[TREAL]', '').trim() || '';
    if (!rawCreador || rawCreador.toLowerCase() === 'tablerista') {
      rawCreador = 'Emiliano';
    }
    setCreadorName(`[TREAL] ${rawCreador}`);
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
    
    try {
      const otpCreador = `[OTP] ${rawCreador} | ${baseToUse} | ${savedTipoRol}`;
      const { data: otpMatch } = await supabase.from('roles_del_dia').select('id').eq('fecha', data.fecha).eq('creado_por', otpCreador).maybeSingle();
      if (otpMatch) {
        setMatchedOtpId(otpMatch.id);
      } else if (savedTipoRol.toLowerCase() !== 'vacío' && savedTipoRol.toLowerCase() !== 'vacio') {
        const { data: otpDayList } = await supabase
          .from('roles_del_dia')
          .select('id, creado_por')
          .eq('fecha', data.fecha)
          .ilike('creado_por', '[OTP]%');
        const targetLower = baseToUse.toLowerCase();
        const found = (otpDayList || []).find((o: any) => {
          const b = String(o.creado_por || '').split('|')[1]?.trim().toLowerCase() || '';
          return b && (b.includes(targetLower) || targetLower.includes(b));
        });
        if (found) setMatchedOtpId(found.id);
      }
    } catch (e) {
      console.log('No se encontro OTP vinculado:', e);
    }

    setLoading(false);
  };

  const fetchSourceRol = async (loadedUnidades: any[]) => {
    if (source_rol_id === 'empty') {
      const effectiveBase = base_chequeo ? (base_chequeo as string) : 'Base Desconocida';
      setTipoRolName('Vacío');
      setPlantillaName(effectiveBase);
      let currentUser = await AsyncStorage.getItem('apolo11_user_name');
      if (!currentUser || currentUser.toLowerCase() === 'tablerista') {
        currentUser = 'Emiliano';
      }
      setCreadorName(`[TREAL] ${currentUser}`);
      setRows([]);
      setLoading(false);
      return;
    }

    // Change to query from roles_del_dia instead of tablas_treal
    const { data, error } = await supabase.from('roles_del_dia').select('*, plantillas_predeterminadas(name)').eq('id', source_rol_id).single();
    if (error || !data) {
      alert('El rol oficial origen ya no existe.');
      router.back();
      return;
    }
    
    const baseName = (data.plantillas_predeterminadas as any)?.name || '';
    setTipoRolName(baseName);
    // Usar la base_chequeo si existe (para nueva proyeccion), de lo contrario la baseName original
    const effectiveBase = base_chequeo ? (base_chequeo as string) : baseName;
    setPlantillaName(effectiveBase);
    let currentUser = await AsyncStorage.getItem('apolo11_user_name');
    if (!currentUser || currentUser.toLowerCase() === 'tablerista') {
      currentUser = 'Emiliano';
    }
    setCreadorName(`[TREAL] ${currentUser}`);
    setMatchedOtpId(source_rol_id as string);
    
    let processedRows = (data.rows || []).filter((r: any) => r && !r.__rolMeta).map((r: any) => ({ ...r, isGhost: true, pax: '', aborx: '' }));
    const lowerEffBase = effectiveBase.toLowerCase();
    const sourceCreadorLower = (data.creado_por || '').toLowerCase();

    const shiftRowsTime = (list: any[], minsToAdd: number, clearRuta: boolean) =>
      list.map((r: any) => {
        let newTime = r.horario;
        if (r.horario && r.horario.includes(':')) {
          const [h, m] = r.horario.split(':').map(Number);
          if (!isNaN(h) && !isNaN(m)) {
            const date = new Date(2000, 0, 1, h, m);
            date.setMinutes(date.getMinutes() + minsToAdd);
            const newH = String(date.getHours()).padStart(2, '0');
            const newM = String(date.getMinutes()).padStart(2, '0');
            newTime = `${newH}:${newM}`;
          }
        }
        return clearRuta ? { ...r, horario: newTime, ruta: '' } : { ...r, horario: newTime };
      });
    
    if (lowerEffBase.includes('indios')) {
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

      if (!sourceCreadorLower.includes('indios')) {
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
      } else {
        processedRows = processedRows.map((r: any) => ({ ...r, ruta: '' }));
      }
    } else if (lowerEffBase.includes('jardines') || lowerEffBase.includes('jardin')) {
      // Jardines: +12 mins si el origen no era ya un OTP de Jardines (conserva RUTA)
      if (!sourceCreadorLower.includes('jardines') && !sourceCreadorLower.includes('jardin')) {
        processedRows = shiftRowsTime(processedRows, 12, false);
      }
    } else if (lowerEffBase.includes('lagos') || lowerEffBase.includes('lago')) {
      // Lagos 2: +20 mins si el origen no era ya un OTP de Lagos 2
      if (!sourceCreadorLower.includes('lagos') && !sourceCreadorLower.includes('lago')) {
        processedRows = shiftRowsTime(processedRows, 20, true);
      } else {
        processedRows = processedRows.map((r: any) => ({ ...r, ruta: '' }));
      }
    } else if (lowerEffBase.includes('puente') || lowerEffBase.includes('mexiquense')) {
      // Puente Mexiquense: +50 mins si el origen no era ya un OTP de Puente Mexiquense
      if (!sourceCreadorLower.includes('puente') && !sourceCreadorLower.includes('mexiquense')) {
        processedRows = shiftRowsTime(processedRows, 50, true);
      } else {
        processedRows = processedRows.map((r: any) => ({ ...r, ruta: '' }));
      }
    } else {
      // Nuevos Paseos y otros: Carga exactamente igual
      processedRows = processedRows.map((r: any) => ({ ...r, ruta: '' }));
    }

    // Re-indexar y limpiar
    processedRows.forEach((r: any, idx: number) => {
      r.no = idx + 1;
      if (!r.ruta) r.ruta = 'MEX';
      if (r.observaciones === undefined) r.observaciones = '';
      if (r.pax === undefined) r.pax = '';
      if (r.aborx === undefined) r.aborx = '';
      
      // Solo borrar marcatextos si la base es Indios Verdes; en el resto marcar autobuses automáticamente
      if (lowerEffBase.includes('indios')) {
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
        let [hPrev, mPrev] = prevTime.split(':').map(Number);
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
    setRows(prevRows => {
      const rowIndex = prevRows.findIndex(r => r.id === id);
      if (rowIndex === -1) return prevRows;
      
      let newRows = prevRows.map(r => ({ ...r }));
      const r = newRows[rowIndex];
      
      if (r.ruta === 'MEX') {
        newRows[rowIndex] = { ...r, ruta: 'REY', frec: 'S.F.' };
      } else {
        newRows[rowIndex] = { ...r, ruta: 'MEX', frec: '' }; // Valor por defecto al regresar a MEX
      }
      
      return calculateTimes(newRows, rowIndex, 'horario');
    });
  };

  const handleOpenFrecSelector = (rowId: string, currentFrec: string) => {
    if (isReadOnly || !isAllowedToEdit) return;
    const currentRow = rows.find(r => r.id === rowId);
    if (currentRow && !currentRow.es_manual && userAccessLevel < 9) {
      Alert.alert('Registro Protegido', 'No puedes alterar la frecuencia de un registro ingresado por QR.');
      return;
    }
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

    const currentRow = rows.find(r => r.id === id);
    if (currentRow && !currentRow.es_manual && userAccessLevel < 9) {
      if (field !== 'observaciones' && field !== 'pax' && field !== 'aborx') {
        Alert.alert('Registro Protegido', 'Los registros escaneados por QR son de solo lectura y no pueden modificarse. Solo se pueden agregar observaciones o pasajeros.');
        return;
      }
    }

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
    
    if (!currentRow.es_manual && userAccessLevel < 9) {
      Alert.alert('Registro Protegido', 'Los registros escaneados por QR son de solo lectura.');
      return;
    }
    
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
    setManualTargetRowId(null);
    setManualInsertAfterIndex(index);
    setManualEcoInput('');
    setManualAborxInput('');
    setManualPaxInput('');
    setManualObsInput('');
    setManualModalVisible(true);
  };

  const handleConfirmManualRegistration = () => {
    const cleanEco = manualEcoInput.replace(/[^0-9]/g, '').trim();
    const cleanObs = manualObsInput.trim();
    const cleanAborx = manualAborxInput.replace(/[^0-9]/g, '').slice(0, 2).trim();
    const cleanPax = manualPaxInput.replace(/[^0-9]/g, '').slice(0, 2).trim();
    const markAsManual = userAccessLevel < 9;

    if (!cleanEco) {
      Alert.alert('Unidad Requerida', 'Debes ingresar el número económico (ECO) de la unidad.');
      return;
    }
    if (showAborx && cleanAborx !== '') {
      const aborxNum = parseInt(cleanAborx, 10);
      const paxNum = cleanPax !== '' ? parseInt(cleanPax, 10) : NaN;
      if (!isNaN(aborxNum) && aborxNum > 0 && (isNaN(paxNum) || paxNum < aborxNum)) {
        Alert.alert(
          'Seguro PAX ≥ ABORX',
          `El total de PAX (${cleanPax || 'vacío'}) nunca puede ser menor que ABORX (${aborxNum}).`
        );
        return;
      }
    }
    if (userAccessLevel < 9 && cleanObs.length < 3) {
      Alert.alert(
        'Justificación Obligatoria',
        'Debes escribir en Observaciones la justificación del porqué se realiza este registro de forma manual.'
      );
      return;
    }

    const now = new Date();
    const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const executeManualCommit = async () => {
      const previousRowsSnapshot = [...rows];
      let updatedRows = [...rows];
      let targetRowId = '';

      if (manualTargetRowId) {
        // Editando una fila existente
        const idx = updatedRows.findIndex(r => r.id === manualTargetRowId);
        if (idx !== -1) {
          targetRowId = manualTargetRowId;
          const horarioToUse =
            updatedRows[idx].horario && updatedRows[idx].horario !== '--:--'
              ? updatedRows[idx].horario
              : currentTimeStr;
          updatedRows[idx] = {
            ...updatedRows[idx],
            eco: cleanEco,
            horario: horarioToUse,
            aborx: showAborx ? (cleanAborx || updatedRows[idx].aborx || '') : (updatedRows[idx].aborx || ''),
            pax: showPax ? (cleanPax || updatedRows[idx].pax || '') : updatedRows[idx].pax,
            observaciones: cleanObs,
            es_manual: markAsManual,
            isGhost: false,
            highlightColor: resolveEcoHighlight(updatedRows[idx].eco, cleanEco, updatedRows[idx].highlightColor, autobusEcosSet),
          };
          updatedRows = calculateTimes(updatedRows, idx, 'horario');
        }
      } else if (manualInsertAfterIndex !== null) {
        // Insertando fila en posición específica
        const index = manualInsertAfterIndex;
        const prevFrec = updatedRows[index] ? updatedRows[index].frec : '15';
        targetRowId = Date.now().toString();
        const newRow = {
          id: targetRowId,
          no: 0,
          frec: prevFrec,
          horario: currentTimeStr,
          eco: cleanEco,
          ruta: 'MEX',
          observaciones: cleanObs,
          aborx: showAborx ? cleanAborx : '',
          pax: showPax ? cleanPax : '',
          es_manual: markAsManual,
          isGhost: false,
          highlightColor: isAutobusEco(cleanEco, autobusEcosSet) ? AUTO_BUS_HIGHLIGHT_COLOR : null,
        };
        updatedRows.splice(index + 1, 0, newRow);
        updatedRows = calculateTimes(updatedRows, index + 1, 'horario');
      } else {
        // Botón "+ Registro Manual": usar primer ghost o agregar al final
        const ghostIndex = updatedRows.findIndex((r: any) => r.isGhost);
        if (ghostIndex !== -1) {
          targetRowId = updatedRows[ghostIndex].id;
          updatedRows[ghostIndex] = {
            ...updatedRows[ghostIndex],
            eco: cleanEco,
            horario: currentTimeStr,
            aborx: showAborx ? cleanAborx : '',
            pax: showPax ? cleanPax : '',
            observaciones: cleanObs,
            isGhost: false,
            es_manual: markAsManual,
            highlightColor: isAutobusEco(cleanEco, autobusEcosSet) ? AUTO_BUS_HIGHLIGHT_COLOR : null,
          };
          updatedRows = calculateTimes(updatedRows, ghostIndex, 'horario');
        } else {
          const lastRow = updatedRows[updatedRows.length - 1];
          const prevFrec = lastRow ? lastRow.frec : '15';
          targetRowId = Date.now().toString();
          const newRow = {
            id: targetRowId,
            no: (lastRow?.no || 0) + 1,
            frec: prevFrec,
            horario: currentTimeStr,
            eco: cleanEco,
            ruta: 'MEX',
            observaciones: cleanObs,
            aborx: showAborx ? cleanAborx : '',
            pax: showPax ? cleanPax : '',
            es_manual: markAsManual,
            isGhost: false,
            highlightColor: isAutobusEco(cleanEco, autobusEcosSet) ? AUTO_BUS_HIGHLIGHT_COLOR : null,
          };
          updatedRows.push(newRow);
          updatedRows = calculateTimes(updatedRows, updatedRows.length - 1, 'horario');
        }
      }

      setManualModalVisible(false);
      setManualTargetRowId(null);
      setManualInsertAfterIndex(null);

      // Abrir cámara para tomar la foto obligatoria de la unidad
      setTimeout(async () => {
        const photoTaken = await handleMandatoryPhoto(targetRowId, updatedRows, true);
        if (!photoTaken) {
          // Si canceló la foto, revertir porque la foto es obligatoria en registro manual
          setRows(previousRowsSnapshot);
          Alert.alert(
            'Registro Cancelado',
            'El registro manual requiere obligatoriamente tomar la fotografía de la unidad.'
          );
        }
      }, 300);
    };

    const dupRow = findRecentDuplicateEco(cleanEco, currentTimeStr, manualTargetRowId || undefined);
    if (dupRow) {
      Alert.alert(
        '⚠️ Posible Checada Duplicada',
        `La unidad ECO ${cleanEco} ya fue checada a las ${dupRow.horario}.\n\n¿Deseas continuar con el registro manual?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Sí, Continuar', style: 'destructive', onPress: executeManualCommit },
        ]
      );
      return;
    }

    executeManualCommit();
  };

  
  const handleSimulateNFC = () => {
    Alert.prompt('Nueva Firma', 'Ingresa el ECO detectado por el tag NFC (ej. 101):', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Firmar', onPress: (eco: any) => {
          if (!eco) return;
          const now = new Date();
          const horas = String(now.getHours()).padStart(2, '0');
          const minutos = String(now.getMinutes()).padStart(2, '0');
          const horarioStr = `${horas}:${minutos}`;
          
          let hc = null;
          let ecoNum = parseInt(eco);
          if (!isNaN(ecoNum) && ecoNum >= 1000) {
            const count = rows.filter((r: any) => r.eco === eco).length;
            if (count === 0) hc = '#a855f7'; 
            else hc = '#14b8a6'; 
          }
          
          const ghostIndex = rows.findIndex((r: any) => r.isGhost);
          let newData = [...rows];
          
          if (ghostIndex !== -1) {
            newData[ghostIndex] = {
              ...newData[ghostIndex],
              eco: eco,
              isGhost: false,
              es_manual: false,
              highlightColor: hc !== null ? hc : (newData[ghostIndex].highlightColor === '#cbd5e1' ? null : newData[ghostIndex].highlightColor)
            };
            setRows(newData);
          } else {
            const lastRow = rows[rows.length - 1];
            const prevFrec = lastRow?.frec || '';
            const newRow = { 
              id: Date.now().toString(), 
              no: (lastRow?.no || 0) + 1, 
              frec: prevFrec, 
              horario: horarioStr, 
              eco: eco, 
              ruta: 'MEX', 
              observaciones: '', 
              pax: '',
              es_manual: false,
              highlightColor: hc,
              isGhost: false
            };
            newData.push(newRow);
            setRows(newData);
          }
          
          const targetId = activeRolId || (rol_id as string);
          if (targetId) {
            SyncManager.queueTREALUpdate(targetId, newData);
          }
      }}
    ], 'plain-text');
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

    const lastRoundFrec = currentRows[currentRows.length - 1].frec;

    const newRows = rowsToClone.map((r, index) => {
      const isStartOfRound = (index === 0);
      return {
        ...r,
        id: Date.now().toString() + index,
        no: currentRows.length + index + 1,
        frec: lastRoundFrec,
        horario: '--:--',
        observaciones: isStartOfRound ? `Vuelta ${roundNumber}` : '',
        pax: '',
        aborx: '',
        highlightColor: null
      };
    });

    const combinedRows = [...currentRows, ...newRows];
    setRows(calculateTimes(combinedRows, currentRows.length - 1, 'frec'));
  };

  const handleAddRow = () => {
    if (isReadOnly || !isAllowedToEdit) return;
    setManualTargetRowId(null);
    setManualInsertAfterIndex(null);
    setManualEcoInput('');
    setManualAborxInput('');
    setManualPaxInput('');
    setManualObsInput('');
    setManualModalVisible(true);
  };

  const handleSaveTREAL = async () => {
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
      const { error } = await supabase.from('tablas_treal').update({ rows: rows }).eq('id', targetId);
      errorObj = error;
      await syncToOTP(rows);
    } else {
      // Creando nuevo TREAL
      let finalPlantillaId = null;
      if (source_rol_id && source_rol_id !== 'empty') {
        const { data: sourceData } = await supabase.from('roles_del_dia').select('plantilla_base_id').eq('id', source_rol_id).single();
        finalPlantillaId = sourceData?.plantilla_base_id || null;
      }
      if (base_chequeo) {
        const { data: bData } = await supabase.from('plantillas_predeterminadas').select('id').ilike('name', `%${base_chequeo}%`).limit(1).single();
        if (bData) finalPlantillaId = bData.id;
      }

      let currentUser = await AsyncStorage.getItem('apolo11_user_name');
      if (!currentUser || currentUser.toLowerCase() === 'tablerista') {
        currentUser = 'Emiliano';
      }

      const localDateString = getLocalDateISO();

      const newTREAL = {
        fecha: localDateString,
        plantilla_base_id: finalPlantillaId,
        creado_por: `[TREAL] ${currentUser} | ${plantillaName} | ${tipoRolName}` + (obsGeneral ? ` | OBS: ${obsGeneral}` : ''), // Guardar nombre y tipo de rol para que isIndios funcione
        rows: rows
      };

      const { data: newRowData, error } = await supabase.from('tablas_treal').insert([newTREAL]).select('id').single();
      errorObj = error;

      if (newRowData && newRowData.id) {
         activeRolIdRef.current = newRowData.id;
         setActiveRolId(newRowData.id);
         // Guardar retroactivamente en firmas_operativas las checadas previas a guardar
         const firmasToInsert = rows.filter(r => !r.isGhost && (!r.es_manual || r.photoUrl)).map(r => ({
              treal_id: newRowData.id,
              treal_row_id: r.id,
              fecha: localDateString,
              base: plantillaName,
              checador: `${currentUser}`,
              horario: r.horario,
              eco: r.eco,
              pax: r.pax,
              photo_url: r.photoUrl || null
         }));
         if (firmasToInsert.length > 0) {
             supabase.from('firmas_operativas').insert(firmasToInsert).then();
         }
      }
    }

    savingRef.current = false;
    setSaving(false);
    if (errorObj) {
      Alert.alert('Error al guardar', errorObj.message);
    } else {
      router.replace('/(tabs)/ctr');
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
    let cleanTablerista = creadorName.replace('[TREAL] ', '').trim();
    if (!cleanTablerista || cleanTablerista.toLowerCase() === 'tablerista') {
      cleanTablerista = 'Emiliano';
    }
    const webPayload = {
      type: 'TREAL' as const,
      title: 'TABLA EN TIEMPO REAL',
      baseName: plantillaName,
      rolName: tipoRolName,
      tablerista: cleanTablerista,
      fechaStr: new Date().toLocaleDateString('es-MX'),
      baseColor,
      obsGeneral,
      isIndios,
      isLagos,
      showRuta,
      showPax,
      showAborx,
      unidadesMap,
      rows,
    };

    if (Platform.OS === 'web') {
      await shareCapturedReportImage('', 'Compartir Tabla TREAL', webPayload);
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
        await shareCapturedReportImage(uri, 'Compartir Tabla TREAL');
      } catch (error) {
        console.error('Error generando imagen TREAL:', error);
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

    // 1. Calcular Pasajeros Totales (suma de todos los pax escritos en las unidades)
    const totalPax = rows.reduce((acc, r) => {
      if (r.isGhost) return acc;
      const p = parseInt(String(r.pax || '').replace(/[^0-9]/g, ''));
      return acc + (!isNaN(p) ? p : 0);
    }, 0);

    // 1b. Calcular Total ABORX (pasajeros que abordan en esta parada, campo independiente)
    const sumAborx = rows.reduce((acc, r) => {
      if (r.isGhost) return acc;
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
        <View style={[styles.header, { borderBottomWidth: 4, borderBottomColor: '#ef4444', backgroundColor: theme.surface }]}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Feather name="arrow-left" size={24} color="#ef4444" />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={[styles.title, { color: theme.danger || '#ef4444' }]}>🔴 TREAL - {plantillaName}</Text>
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
          <View style={{ paddingHorizontal: 10, paddingTop: 0, paddingBottom: 2 }}>
            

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

              {/* Hilera 2: Proyección y Cierre (Promedio del Día vs Capacidad Proyectada) */}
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
        
        {/* Barra de Incidencias del Día (Siempre visible debajo de la tabla verde) */}
        {!isExporting && (
          <View style={{ paddingHorizontal: 10, paddingBottom: 6, paddingTop: 4 }}>
            <TextInput
              style={{ backgroundColor: theme.surface, borderColor: theme.border, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, color: theme.text, fontSize: 13 }}
              placeholder="📝 Añadir incidencias del día..."
              placeholderTextColor={isDarkMode ? '#888' : '#94a3b8'}
              value={obsGeneral}
              onChangeText={setObsGeneral}
              multiline={false}
            />
          </View>
        )}

        {!isExporting && (
          <View style={{ flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 6, backgroundColor: theme.surface, borderBottomWidth: 1, borderBottomColor: theme.border, alignItems: 'center' }}>
            <View style={{ flex: showRuta && showAborx ? 0.34 : 0.4 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.textMuted}]}>NO.</Text></View>
            <View style={{ flex: showRuta && showAborx ? 0.48 : 0.55, paddingHorizontal: 1 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.textMuted}]}>FREC</Text></View>
            <View style={{ flex: showRuta && showAborx ? 0.78 : 0.85, paddingHorizontal: 1 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.textMuted}]}>HORA</Text></View>
            <View style={{ flex: showRuta && showAborx ? 0.75 : 0.85, paddingHorizontal: 1 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.text}]}>ECO</Text></View>
            {showRuta && <View style={{ flex: showAborx ? 0.62 : 0.75, paddingHorizontal: 1 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.textMuted}]}>RUTA</Text></View>}
            {showAborx && <View style={{ flex: showRuta ? 0.52 : 0.58, paddingHorizontal: 1 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.primary}]}>ABORX</Text></View>}
            {showPax && <View style={{ flex: showRuta && showAborx ? 0.52 : 0.58, paddingHorizontal: 1 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.textMuted}]}>PAX</Text></View>}
            <View style={{ flex: showRuta && showAborx ? 0.68 : 0.8, paddingHorizontal: 1 }}><Text style={[styles.th, {fontSize: 7.5, color: theme.textMuted}]}>OBS</Text></View>
          </View>
        )}

        
        {isExporting ? (
          <ScrollView horizontal style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={undefined} onScrollBeginDrag={() => setExpandedRowId(null)}>
              <ViewShot ref={viewShotRef} options={{ format: 'png', quality: 0.95, result: 'tmpfile', useRenderInContext: true }} style={{ width: 900, backgroundColor: '#FFFFFF' }}>
                <View style={{ width: 900, backgroundColor: '#FFFFFF', padding: 30 }}>
                    {/* Header de Exportación TREAL */}
                    <View style={{ flexDirection: 'column', borderBottomWidth: 2, borderColor: baseColor, paddingBottom: 15, marginBottom: 20 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: tipoRolName ? 5 : 10 }}>
                        <Text style={{ color: exportTheme.text, fontSize: 22, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1, marginRight: 15 }}>
                          TABLA EN TIEMPO REAL
                        </Text>
                        <View style={{ backgroundColor: baseColor, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 25 }}>
                          <Text style={{ color: '#ffffff', fontSize: 24, fontWeight: '900', letterSpacing: 0.5 }}>{plantillaName?.toUpperCase()}</Text>
                        </View>
                      </View>
                      {tipoRolName ? (
                        <Text style={{ color: '#475569', fontSize: 16, fontWeight: 'bold', textAlign: 'center', marginBottom: 12 }}>
                          Rol: {tipoRolName}
                        </Text>
                      ) : null}
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ color: '#0f172a', fontSize: 16, fontWeight: 'bold' }}>
                          Sistema Saturno V | Tablerista: {(() => {
                            let name = creadorName.replace('[TREAL] ', '').trim();
                            if (!name || name.toLowerCase() === 'tablerista') return 'Emiliano';
                            return name;
                          })()}
                        </Text>
                        <Text style={{ color: baseColor, fontSize: 16, fontWeight: 'bold' }}>Fecha: {new Date().toLocaleDateString()}</Text>
                      </View>
                    </View>
                        {obsGeneral ? (
                          <View style={{ marginBottom: 15, padding: 10, backgroundColor: '#fef3c7', borderRadius: 8, borderWidth: 1, borderColor: '#fde047' }}>
                            <Text style={{ color: '#92400e', fontSize: 14, fontWeight: 'bold' }}>Observaciones: <Text style={{ fontWeight: 'normal' }}>{obsGeneral}</Text></Text>
                          </View>
                        ) : null}
                      {/* Tabla de Exportación 2 Columnas */}
                    <View style={{ flexDirection: 'row', gap: 40 }}>
                      
                      {/* Columna Izquierda */}
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', backgroundColor: exportTheme.bg, borderBottomWidth: 2, borderColor: exportTheme.border, paddingVertical: 8, marginBottom: 8, alignItems: 'flex-end' }}>
                          <Text style={{ flex: 0.4, color: '#0f172a', fontWeight: 'bold', fontSize: 11, textAlign: 'center' }}>NO.</Text>
                          <Text style={{ flex: 0.5, color: '#0f172a', fontWeight: 'bold', fontSize: 11, textAlign: 'center' }}>FREC</Text>
                          <Text style={{ flex: 0.8, color: '#0f172a', fontWeight: 'bold', fontSize: 11, textAlign: 'center' }}>HORA</Text>
                          <Text style={{ flex: 0.8, color: '#0f172a', fontWeight: 'bold', fontSize: 11, textAlign: 'center' }}>ECO</Text>
                          {showRuta && <Text style={{ flex: 0.7, color: '#0f172a', fontWeight: 'bold', fontSize: 11, textAlign: 'center' }}>RUTA</Text>}
                          {showAborx && <Text style={{ flex: 0.65, color: '#0f172a', fontWeight: '900', fontSize: 10, textAlign: 'center' }}>ABORX</Text>}
                          {showPax && <Text style={{ flex: 0.5, color: '#0f172a', fontWeight: 'bold', fontSize: 11, textAlign: 'center' }}>PAX</Text>}
                          <Text style={{ flex: showRuta && showAborx ? 1.3 : showAborx ? 1.6 : 2.2, color: '#0f172a', fontWeight: 'bold', fontSize: 11, textAlign: 'center' }}>OBS</Text>
                        </View>
                        {rows.slice(0, Math.ceil(rows.length / 2)).map((row) => (
                          <View key={row.id} style={[{ flexDirection: 'row', backgroundColor: row.highlightColor ? row.highlightColor : 'transparent', borderBottomWidth: 1, borderColor: baseColor, paddingVertical: 10, alignItems: 'center' }, row.es_manual && { borderWidth: 2, borderColor: '#ef4444', borderStyle: 'dashed', borderRadius: 4, marginVertical: 2 }, row.isGhost && { opacity: 0.35 }]}>
                            {renderTurnoIndicator(row, false, true)}
                            <Text style={{ flex: 0.5, color: baseColor, fontSize: 13, textAlign: 'center', fontWeight: '900' }}>{row.frec}</Text>
                            <Text style={{ flex: 0.8, color: '#000000', fontSize: 13, textAlign: 'center', fontWeight: '900' }}>{row.horario}</Text>
                            <Text style={{ flex: 0.8, color: '#000000', fontSize: 13, textAlign: 'center', fontWeight: '900' }}>{row.isGhost ? '-' : (row.eco || '-')}</Text>
                            {showRuta && <Text style={{ flex: 0.7, color: row.highlightColor ? '#0f172a' : (row.ruta === 'MEX' ? '#008000' : row.ruta === 'REY' ? '#D22B2B' : '#4B0082'), fontSize: 11, textAlign: 'center', fontWeight: 'bold' }}>{row.ruta || '-'}</Text>}
                            {showAborx && (
                              <View style={{ flex: 0.65, alignItems: 'center', justifyContent: 'center' }}>
                                <Text style={{ color: baseColor, fontSize: 13, textAlign: 'center', fontWeight: '900' }}>
                                  {row.isGhost ? '-' : (row.aborx || '-')}
                                </Text>
                              </View>
                            )}
                            {showPax && (
                              <View style={{ flex: 0.5, alignItems: 'center', justifyContent: 'center' }}>
                                <Text style={{ color: '#0f172a', fontSize: 13, textAlign: 'center', fontWeight: '900' }}>
                                  {row.isGhost ? '-' : (row.pax || '-')}
                                </Text>
                              </View>
                            )}
                            <View style={{ flex: showRuta && showAborx ? 1.3 : showAborx ? 1.6 : 2.2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
                              {row.observaciones ? (
                                <Text style={{ color: '#0f172a', fontSize: 11, textAlign: 'center', fontWeight: '900', flexShrink: 1, flexWrap: 'wrap' }}>
                                  {row.observaciones}
                                </Text>
                              ) : null}
                              {showPax && !row.isGhost && (() => {
                                const ecoClean = String(row.eco || '').replace(/[^0-9]/g, '');
                                const unitCap = ecoClean ? (unidadesMap[ecoClean] || 0) : 0;
                                const hasWrittenPax = row.pax !== undefined && row.pax !== null && String(row.pax).trim() !== '';
                                const numPax = hasWrittenPax ? parseInt(String(row.pax).replace(/[^0-9]/g, '')) : 0;
                                const progress = unitCap > 0 ? Math.min(100, Math.round((numPax / unitCap) * 100)) : 0;
                                const extra = unitCap > 0 && numPax > unitCap ? numPax - unitCap : 0;
                                if (!hasWrittenPax || unitCap <= 0) return null;
                                return (
                                  <View style={{ marginTop: row.observaciones ? 3 : 0, width: '92%', alignItems: 'center' }}>
                                    <Text style={{ fontSize: 7.5, color: row.highlightColor ? '#0f172a' : '#475569', marginBottom: 1, fontWeight: '900' }}>{numPax} de {unitCap}</Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
                                      <View style={{ flex: 1, height: 3, backgroundColor: row.highlightColor ? 'rgba(0,0,0,0.2)' : '#e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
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
                          <View style={{ flexDirection: 'row', backgroundColor: exportTheme.bg, borderBottomWidth: 2, borderColor: exportTheme.border, paddingVertical: 8, marginBottom: 8, alignItems: 'flex-end' }}>
                            <Text style={{ flex: 0.4, color: '#0f172a', fontWeight: 'bold', fontSize: 11, textAlign: 'center' }}>NO.</Text>
                            <Text style={{ flex: 0.5, color: '#0f172a', fontWeight: 'bold', fontSize: 11, textAlign: 'center' }}>FREC</Text>
                            <Text style={{ flex: 0.8, color: '#0f172a', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>HORA</Text>
                            <Text style={{ flex: 0.8, color: '#0f172a', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>ECO</Text>
                            {showRuta && <Text style={{ flex: 0.7, color: '#0f172a', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>RUTA</Text>}
                            {showAborx && <Text style={{ flex: 0.65, color: '#0f172a', fontWeight: '900', fontSize: 10, textAlign: 'center' }}>ABORX</Text>}
                            {showPax && <Text style={{ flex: 0.5, color: '#0f172a', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>PAX</Text>}
                            <Text style={{ flex: showRuta && showAborx ? 1.3 : showAborx ? 1.6 : 2.2, color: '#0f172a', fontWeight: '900', fontSize: 11, textAlign: 'center' }}>OBS</Text>
                          </View>
                          {rows.slice(Math.ceil(rows.length / 2)).map((row) => (
                            <View key={row.id} style={[{ flexDirection: 'row', backgroundColor: row.highlightColor ? row.highlightColor : 'transparent', borderBottomWidth: 1, borderColor: baseColor, paddingVertical: 10, alignItems: 'center' }, row.es_manual && { borderWidth: 2, borderColor: '#ef4444', borderStyle: 'dashed', borderRadius: 4, marginVertical: 2 }, row.isGhost && { opacity: 0.35 }]}>
                              {renderTurnoIndicator(row, false, true)}
                              <Text style={{ flex: 0.5, color: baseColor, fontSize: 13, textAlign: 'center', fontWeight: '900' }}>{row.frec}</Text>
                              <Text style={{ flex: 0.8, color: '#000000', fontSize: 13, textAlign: 'center', fontWeight: '900' }}>{row.horario}</Text>
                              <Text style={{ flex: 0.8, color: '#000000', fontSize: 13, textAlign: 'center', fontWeight: '900' }}>{row.isGhost ? '-' : (row.eco || '-')}</Text>
                              {showRuta && <Text style={{ flex: 0.7, color: row.highlightColor ? '#0f172a' : (row.ruta === 'MEX' ? '#008000' : row.ruta === 'REY' ? '#D22B2B' : '#4B0082'), fontSize: 11, textAlign: 'center', fontWeight: '900' }}>{row.ruta || '-'}</Text>}
                              {showAborx && (
                              <View style={{ flex: 0.65, alignItems: 'center', justifyContent: 'center' }}>
                                <Text style={{ color: baseColor, fontSize: 13, textAlign: 'center', fontWeight: '900' }}>
                                  {row.isGhost ? '-' : (row.aborx || '-')}
                                </Text>
                              </View>
                              )}
                              {showPax && (
                              <View style={{ flex: 0.5, alignItems: 'center', justifyContent: 'center' }}>
                                <Text style={{ color: '#0f172a', fontSize: 13, textAlign: 'center', fontWeight: '900' }}>
                                  {row.isGhost ? '-' : (row.pax || '-')}
                                </Text>
                              </View>
                            )}
                              <View style={{ flex: showRuta && showAborx ? 1.3 : showAborx ? 1.6 : 2.2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}>
                                {row.observaciones ? (
                                  <Text style={{ color: '#0f172a', fontSize: 11, textAlign: 'center', fontWeight: '900', flexShrink: 1, flexWrap: 'wrap' }}>
                                    {row.observaciones}
                                  </Text>
                                ) : null}
                                {showPax && !row.isGhost && (() => {
                                  const ecoClean = String(row.eco || '').replace(/[^0-9]/g, '');
                                  const unitCap = ecoClean ? (unidadesMap[ecoClean] || 0) : 0;
                                  const hasWrittenPax = row.pax !== undefined && row.pax !== null && String(row.pax).trim() !== '';
                                  const numPax = hasWrittenPax ? parseInt(String(row.pax).replace(/[^0-9]/g, '')) : 0;
                                  const progress = unitCap > 0 ? Math.min(100, Math.round((numPax / unitCap) * 100)) : 0;
                                  const extra = unitCap > 0 && numPax > unitCap ? numPax - unitCap : 0;
                                  if (!hasWrittenPax || unitCap <= 0) return null;
                                  return (
                                    <View style={{ marginTop: row.observaciones ? 3 : 0, width: '92%', alignItems: 'center' }}>
                                      <Text style={{ fontSize: 7.5, color: row.highlightColor ? '#0f172a' : '#475569', marginBottom: 1, fontWeight: '900' }}>{numPax} de {unitCap}</Text>
                                      <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
                                        <View style={{ flex: 1, height: 3, backgroundColor: row.highlightColor ? 'rgba(0,0,0,0.2)' : '#e2e8f0', borderRadius: 2, overflow: 'hidden' }}>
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
          <>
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
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: '900', marginTop: 2 }}>Insertar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity activeOpacity={0.65} style={{ backgroundColor: '#ef4444', justifyContent: 'center', alignItems: 'center', width: 62, height: '90%', borderRadius: 8 }} onPress={() => handleRemoveRow(row.id)}>
                    <Feather name="trash-2" size={20} color="#fff" />
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: '900', marginTop: 2 }}>Borrar</Text>
                  </TouchableOpacity>
                </View>
              );

              return (
              <View pointerEvents={row.isGhost ? 'none' : 'auto'}>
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
                  row.highlightColor && { backgroundColor: row.highlightColor },
                  row.es_manual && { borderWidth: 2, borderColor: '#ef4444', borderStyle: 'dashed' },
                  row.isGhost && { opacity: 0.35, backgroundColor: theme.isDark ? theme.inputBg : '#f8fafc' },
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
                  style={{ flex: showRuta && showAborx ? 0.34 : 0.4, alignItems: 'center', justifyContent: 'center' }}
                >
                  {renderTurnoIndicator(row, isDarkMode)}
                </TouchableOpacity>
                
                <View style={{ flex: showRuta && showAborx ? 0.48 : 0.55, paddingHorizontal: 2 }}>
                  <TouchableOpacity 
                    activeOpacity={0.65}
                    hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                    style={[styles.inputCell, row.highlightColor ? { backgroundColor: 'transparent', borderColor: 'transparent' } : { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }, { justifyContent: 'center', paddingVertical: 9 }, isReadOnly && { opacity: 0.8, borderColor: 'transparent' }]}
                    onPress={() => {
                      handleOpenFrecSelector(row.id, row.frec);
                    }}
                    disabled={isReadOnly}
                  >
                    <Text style={[{ color: theme.inputText, fontWeight: '900', textAlign: 'center', fontSize: showRuta && showAborx ? 11.5 : 13 }, row.highlightColor && { color: '#0f172a' }]}>
                      {row.frec || '---'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={{ flex: showRuta && showAborx ? 0.78 : 0.85, paddingHorizontal: 2, justifyContent: 'center' }}>
                  <ControlledCellInput
                    style={[styles.inputCell, { flex: 1, color: theme.inputText, fontWeight: '900', paddingVertical: 9, fontSize: showRuta && showAborx ? 11.5 : 13, textAlign: 'center' }, row.highlightColor ? { backgroundColor: 'transparent', borderColor: 'transparent', color: '#0f172a' } : { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.inputText }, (isReadOnly || (!row.es_manual && userAccessLevel < 9)) && { opacity: 0.8, borderColor: 'transparent' }]}
                    value={row.horario}
                    autoFormatTime={true}
                    onChangeText={(t: string) => handleUpdateField(row.id, 'horario', t)}
                    onFocus={() => {
                      if (!row.es_manual && userAccessLevel < 9) {
                        Alert.alert('Registro Protegido', 'Solo un Administrador (Nivel 9 o 10) puede modificar la hora de un registro QR.');
                      } else {
                        toggleExpand(null);
                      }
                    }}
                    editable={!isReadOnly && (row.es_manual || userAccessLevel >= 9)}
                    keyboardType="number-pad"
                    maxLength={5}
                  />
                </View>
                
                <View style={{ flex: showRuta && showAborx ? 0.75 : 0.85, paddingHorizontal: 2, justifyContent: 'center' }}>
                  {(row.isGhost || !row.eco) ? (
                    <TouchableOpacity 
                      activeOpacity={0.65}
                      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                      style={[styles.inputCell, { justifyContent: 'center', paddingVertical: 9 }, row.highlightColor ? { backgroundColor: 'transparent', borderColor: 'transparent' } : { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }, isReadOnly && { opacity: 0.8, borderColor: 'transparent' }]}
                      onPress={() => {
                        if (isReadOnly || !isAllowedToEdit) return;
                        setManualTargetRowId(row.id);
                        setManualInsertAfterIndex(null);
                        setManualEcoInput(String(row.eco || ''));
                        setManualAborxInput(String(row.aborx || ''));
                        setManualPaxInput(String(row.pax || ''));
                        setManualObsInput(String(row.observaciones || ''));
                        setManualModalVisible(true);
                      }}
                      disabled={isReadOnly}
                    >
                      <Text style={[{ color: theme.placeholderText, fontWeight: '900', textAlign: 'center', fontSize: 13 }, row.highlightColor && { color: '#0f172a' }]}>
                        --
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <ControlledCellInput
                      style={[styles.inputCell, { flex: 1, color: theme.inputText, fontWeight: '900', paddingVertical: 9, fontSize: showRuta && showAborx ? 11.5 : 13, textAlign: 'center' }, row.highlightColor ? { backgroundColor: 'transparent', borderColor: 'transparent', color: '#0f172a' } : { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.inputText }, (isReadOnly || (!row.es_manual && userAccessLevel < 9)) && { opacity: 0.8, borderColor: 'transparent' }]}
                      value={row.eco ? String(row.eco) : ''}
                      onChangeText={(t: string) => handleUpdateField(row.id, 'eco', t)}
                      onFocus={() => {
                        if (!row.es_manual && userAccessLevel < 9) {
                          Alert.alert('Registro Protegido', 'Solo un Administrador (Nivel 9 o 10) puede modificar el número económico de un registro QR.');
                        } else {
                          toggleExpand(null);
                        }
                      }}
                      editable={!isReadOnly && isAllowedToEdit && (row.es_manual || userAccessLevel >= 9)}
                      keyboardType="number-pad"
                      maxLength={4}
                      placeholder="--"
                      placeholderTextColor={theme.placeholderText}
                    />
                  )}
                </View>

                {showRuta && (
                  <View style={{ flex: showAborx ? 0.62 : 0.75, paddingHorizontal: 2 }}>
                    <TouchableOpacity 
                      activeOpacity={0.65}
                      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                      style={[
                        styles.inputCell, 
                        { justifyContent: 'center', paddingVertical: 9, backgroundColor: row.highlightColor ? 'transparent' : theme.inputBg }, 
                        row.ruta === 'MEX' ? { borderColor: '#10b981' } : row.ruta === 'REY' ? { borderColor: '#ef4444' } : { borderColor: '#a855f7' },
                        isReadOnly && { opacity: 0.8, borderColor: 'transparent' }
                      ]}
                      onPress={() => {
                        handleToggleRuta(row.id);
                      }}
                      disabled={isReadOnly}
                    >
                      <Text style={[
                        { fontWeight: '900', textAlign: 'center', fontSize: showAborx ? 11 : 13 },
                        row.highlightColor ? { color: '#0f172a' } : (row.ruta === 'MEX' ? { color: '#10b981' } : row.ruta === 'REY' ? { color: '#ef4444' } : { color: theme.textMuted })
                      ]}>
                        {row.ruta || '---'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {showAborx && (
                  <View style={{ flex: showRuta ? 0.52 : 0.58, paddingHorizontal: 2, alignItems: 'center' }}>
                    <ControlledCellInput 
                      style={[
                        styles.inputCell, 
                        { paddingVertical: 9, fontSize: showRuta ? 12 : 13, width: '100%', textAlign: 'center', fontWeight: '900' },
                        row.highlightColor ? { backgroundColor: 'transparent', borderColor: 'transparent', color: '#0f172a' } : { backgroundColor: theme.inputBg, borderColor: theme.primary, color: theme.inputText },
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
                  <View style={{ flex: showRuta && showAborx ? 0.52 : 0.58, paddingHorizontal: 2, alignItems: 'center' }}>
                    {(() => {
                      const ecoClean = String(row.eco || '').replace(/[^0-9]/g, '');
                      const unitCap = ecoClean ? (unidadesMap[ecoClean] || 0) : 0;
                      const hasWrittenPax = row.pax !== undefined && row.pax !== null && String(row.pax).trim() !== '';
                      const aborxNum = row.aborx !== undefined && row.aborx !== null && String(row.aborx).trim() !== '' ? parseInt(String(row.aborx), 10) : 0;
                      const paxNum = hasWrittenPax ? parseInt(String(row.pax), 10) : NaN;
                      const isInvalidPax = showAborx && aborxNum > 0 && hasWrittenPax && !isNaN(paxNum) && paxNum < aborxNum;
                      
                      return (
                        <View style={{ width: '100%', alignItems: 'center' }}>
                          <ControlledCellInput 
                            style={[
                              styles.inputCell, 
                              { paddingVertical: 9, fontSize: showRuta && showAborx ? 12 : 13, width: '100%', textAlign: 'center' },
                              hasWrittenPax ? { color: theme.inputText, fontWeight: '900' } : { color: theme.placeholderText, fontStyle: 'italic', opacity: unitCap > 0 ? 0.9 : 1 },
                              row.highlightColor ? { backgroundColor: 'transparent', borderColor: 'transparent', color: '#0f172a' } : { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: hasWrittenPax ? theme.inputText : theme.placeholderText },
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
                        </View>
                      );
                    })()}
                  </View>
                )}

                <View style={{ flex: showRuta && showAborx ? 0.68 : 0.8, paddingHorizontal: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                    <TouchableOpacity 
                      activeOpacity={0.65}
                      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                      style={{ padding: 6, backgroundColor: row.observaciones ? '#eab30820' : 'transparent', borderRadius: 8 }}
                      onPress={() => {
                        handleOpenObsModal(row.id, row.observaciones);
                      }}
                    >
                      <Feather name="message-square" size={16} color={row.observaciones ? '#eab308' : theme.textMuted} />
                    </TouchableOpacity>
                    {(row.photoUrl || row.localPhotoUri) ? (
                      <TouchableOpacity 
                        activeOpacity={0.65}
                        hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                        style={{ padding: 6, backgroundColor: row.photoUrl ? '#10b98120' : '#f59e0b20', borderRadius: 8, marginLeft: 3, position: 'relative', flexDirection: 'row', alignItems: 'center', gap: 2 }}
                        onPress={() => {
                          setPhotoLoadError(false);
                          setPhotoLoading(true);
                          setPhotoViewerUrl(row.photoUrl || row.localPhotoUri);
                          setPhotoViewerFallbackUrl(row.localPhotoUri || '');
                          setPhotoViewerVisible(true);
                        }}
                      >
                        <Feather name="camera" size={16} color={row.photoUrl ? '#10b981' : '#f59e0b'} />
                        {row.photoUrl ? (
                          <View style={{ position: 'absolute', top: -3, right: -3, backgroundColor: '#10b981', borderRadius: 7, width: 13, height: 13, alignItems: 'center', justifyContent: 'center' }}>
                            <Feather name="check" size={9} color="#ffffff" />
                          </View>
                        ) : (
                          <ActivityIndicator size="small" color="#f59e0b" style={{ transform: [{ scale: 0.55 }], marginLeft: -2 }} />
                        )}
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  {showPax && !row.isGhost && (() => {
                    const ecoClean = String(row.eco || '').replace(/[^0-9]/g, '');
                    const unitCap = ecoClean ? (unidadesMap[ecoClean] || 0) : 0;
                    const hasWrittenPax = row.pax !== undefined && row.pax !== null && String(row.pax).trim() !== '';
                    const numPax = hasWrittenPax ? parseInt(String(row.pax).replace(/[^0-9]/g, '')) : 0;
                    const progress = unitCap > 0 ? Math.min(100, Math.round((numPax / unitCap) * 100)) : 0;
                    const extra = unitCap > 0 && numPax > unitCap ? numPax - unitCap : 0;
                    if (!hasWrittenPax || unitCap <= 0) return null;
                    return (
                      <View style={{ marginTop: 2, width: '94%', alignItems: 'center' }}>
                        <Text style={{ fontSize: 7, color: row.highlightColor ? '#0f172a' : theme.textMuted, marginBottom: 1, fontWeight: '900' }}>
                          {numPax} de {unitCap}
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
                          <View style={{ flex: 1, height: 3, backgroundColor: row.highlightColor ? 'rgba(0,0,0,0.2)' : theme.border, borderRadius: 2, overflow: 'hidden' }}>
                            <View style={{ width: `${progress}%`, height: '100%', backgroundColor: progress >= 100 ? '#10b981' : '#3b82f6', borderRadius: 2 }} />
                          </View>
                          {extra > 0 && (
                            <Text style={{ fontSize: 7.5, color: '#eab308', fontWeight: '900', marginLeft: 3 }}>+{extra}</Text>
                          )}
                        </View>
                      </View>
                    );
                  })()}
                </View>
              </Pressable>
              </Swipeable>
              </View>
              );
            }}
            ListFooterComponent={<View style={{ height: 140 }} />}
          />
          {!isReadOnly && (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 8, backgroundColor: theme.surface, borderTopWidth: 1, borderTopColor: theme.border }}>
              {/* Izquierda: 3 Marcatextos (Azul, Amarillo, Rojo) */}
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 8 }}>
                <TouchableOpacity 
                  style={[styles.colorCircle, { backgroundColor: 'transparent', borderWidth: 1, borderColor: theme.textMuted }, activeColor === null && styles.colorCircleActive]} 
                  onPress={() => setActiveColor(null)}
                >
                  <Feather name="slash" size={14} color={theme.textMuted} />
                </TouchableOpacity>
                {COLORS.map(c => (
                  <TouchableOpacity 
                    key={c}
                    style={[styles.colorCircle, { backgroundColor: c }, activeColor === c && styles.colorCircleActive]}
                    onPress={() => setActiveColor(c)}
                  />
                ))}
              </View>

              {/* Centro: Botón QR destacado y elevado */}
              <View style={{ alignItems: 'center', justifyContent: 'center', marginHorizontal: 8 }}>
                <TouchableOpacity 
                  activeOpacity={0.8}
                  style={{
                    backgroundColor: '#2563EB',
                    borderColor: theme.isDark ? '#60A5FA' : '#FFFFFF',
                    borderWidth: 3,
                    width: 66,
                    height: 66,
                    borderRadius: 33,
                    marginTop: -26,
                    justifyContent: 'center',
                    alignItems: 'center',
                    shadowColor: '#2563EB',
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.45,
                    shadowRadius: 8,
                    elevation: 10,
                  }} 
                  onPress={openCamera}
                >
                  <Feather name="camera" size={26} color="#ffffff" />
                  <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '900', marginTop: 1, letterSpacing: 0.5 }}>QR</Text>
                </TouchableOpacity>
              </View>

              {/* Derecha: Registro Manual */}
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' }}>
                <TouchableOpacity 
                  activeOpacity={0.75}
                  style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#f9731618', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: '#f97316' }} 
                  onPress={handleAddRow}
                >
                  <Feather name="plus" size={15} color="#f97316" />
                  <Text style={{ color: '#f97316', marginLeft: 4, fontSize: 11, fontWeight: '900' }}>Manual</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          </>
        )}

        <View style={[styles.footer, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
          <TouchableOpacity style={styles.btnShare} onPress={exportToWhatsApp}>
            <Feather name="share-2" size={20} color={theme.headerText} />
          </TouchableOpacity>
          {(!isReadOnly && isAllowedToEdit) && (
            <TouchableOpacity style={[styles.btnGuardar, saving && { opacity: 0.7 }]} onPress={handleSaveTREAL} disabled={saving}>
              {saving ? <ActivityIndicator color={theme.headerText} size="small" /> : <Text style={styles.btnGuardarText}>{saving ? 'Guardando...' : 'Guardar'}</Text>}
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
                autoFocus={true}
              />

              <TouchableOpacity style={{ backgroundColor: theme.primary, padding: 18, borderRadius: 12 }} onPress={() => {
                const targetId = selectedRowIdForEco;
                const val = ecoInputValue.trim();
                const commitEco = () => {
                  if (targetId) {
                    handleUpdateField(targetId, 'eco', val);
                  }
                  setEcoModalVisible(false);
                  setSelectedRowIdForEco(null);
                };

                if (targetId && val) {
                  const targetRow = rows.find(r => r.id === targetId);
                  const now = new Date();
                  const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                  const refTime = (targetRow?.horario && targetRow.horario !== '--:--') ? targetRow.horario : currentTimeStr;
                  const dup = findRecentDuplicateEco(val, refTime, targetId);
                  if (dup) {
                    Alert.alert(
                      '⚠️ Posible Checada Duplicada',
                      `La unidad ECO ${val} ya fue registrada a las ${dup.horario}.\n\n¿Deseas asignar este ECO de todas formas?`,
                      [
                        { text: 'Cancelar', style: 'cancel' },
                        { text: 'Sí, Registrar', style: 'destructive', onPress: commitEco }
                      ]
                    );
                    return;
                  }
                }
                commitEco();
              }}>
                <Text style={{ color: theme.headerText, textAlign: 'center', fontWeight: 'bold', fontSize: 16 }}>Aceptar</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* Modal Registro Manual (Justificación Obligatoria + Foto de Unidad) */}
        <Modal visible={manualModalVisible} animationType="slide" transparent={true} onRequestClose={() => setManualModalVisible(false)}>
          <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}>
            <View style={[styles.modalContent, { height: 'auto', paddingBottom: 28, backgroundColor: theme.surface }]}>
              <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Feather name="edit-3" size={20} color="#f97316" />
                  <Text style={[styles.modalTitle, { color: theme.text }]}>Registro Manual de Unidad</Text>
                </View>
                <TouchableOpacity onPress={() => setManualModalVisible(false)}>
                  <Feather name="x" size={24} color="#94a3b8" />
                </TouchableOpacity>
              </View>

              {userAccessLevel < 9 && (
                <View style={{ backgroundColor: '#f9731618', borderWidth: 1, borderColor: '#f97316', borderRadius: 10, padding: 10, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Feather name="camera" size={18} color="#f97316" />
                  <Text style={{ flex: 1, fontSize: 12, color: theme.text, fontWeight: '700' }}>
                    Todo registro manual requiere justificación obligatoria en Observaciones y fotografía de la unidad.
                  </Text>
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: theme.textMuted, marginBottom: 6 }}>UNIDAD (ECO) *</Text>
                  <TextInput
                    style={{ backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, borderRadius: 12, color: theme.inputText, padding: 14, fontSize: 20, fontWeight: '900', textAlign: 'center' }}
                    value={manualEcoInput}
                    onChangeText={setManualEcoInput}
                    placeholder="Ej. 1320"
                    placeholderTextColor={theme.placeholderText}
                    keyboardType="number-pad"
                    autoFocus={true}
                  />
                </View>
                {showAborx && (
                  <View style={{ flex: 0.85 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary, marginBottom: 6 }}>ABORX</Text>
                    <TextInput
                      style={{ backgroundColor: theme.inputBg, borderWidth: 1.5, borderColor: theme.primary, borderRadius: 12, color: theme.inputText, padding: 14, fontSize: 20, fontWeight: '900', textAlign: 'center' }}
                      value={manualAborxInput}
                      onChangeText={(t: string) => {
                        let clean = t.replace(/[^0-9]/g, '').slice(0, 2);
                        if (clean && parseInt(clean, 10) >= 60) clean = clean.slice(0, 1);
                        setManualAborxInput(clean);
                      }}
                      placeholder="Ej. 6"
                      placeholderTextColor={theme.placeholderText}
                      keyboardType="number-pad"
                      maxLength={2}
                    />
                  </View>
                )}
                {showPax && (
                  <View style={{ flex: 0.85 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.textMuted, marginBottom: 6 }}>PAX</Text>
                    <TextInput
                      style={{ backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, borderRadius: 12, color: theme.inputText, padding: 14, fontSize: 20, fontWeight: '900', textAlign: 'center' }}
                      value={manualPaxInput}
                      onChangeText={(t: string) => {
                        let clean = t.replace(/[^0-9]/g, '').slice(0, 2);
                        if (clean && parseInt(clean, 10) >= 60) clean = clean.slice(0, 1);
                        setManualPaxInput(clean);
                      }}
                      placeholder="Ej. 18"
                      placeholderTextColor={theme.placeholderText}
                      keyboardType="number-pad"
                      maxLength={2}
                    />
                  </View>
                )}
              </View>

              <Text style={{ fontSize: 12, fontWeight: '800', color: userAccessLevel >= 9 ? theme.textMuted : '#f97316', marginBottom: 6 }}>
                {userAccessLevel >= 9 ? 'OBSERVACIONES (OPCIONAL)' : 'JUSTIFICACIÓN EN OBSERVACIONES (OBLIGATORIA) *'}
              </Text>
              <TextInput
                style={{ backgroundColor: theme.inputBg, borderWidth: 1.5, borderColor: userAccessLevel >= 9 ? theme.inputBorder : '#f97316', borderRadius: 12, color: theme.inputText, padding: 14, fontSize: 15, marginBottom: 18, minHeight: 80, textAlignVertical: 'top' }}
                value={manualObsInput}
                onChangeText={setManualObsInput}
                placeholder={userAccessLevel >= 9 ? 'Notas u observaciones (opcional)...' : 'Explica por qué se realiza el registro manual (ej. QR dañado, unidad sin etiqueta)...'}
                placeholderTextColor={theme.placeholderText}
                multiline={true}
                numberOfLines={3}
              />

              <TouchableOpacity
                style={{ backgroundColor: '#f97316', padding: 16, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}
                onPress={handleConfirmManualRegistration}
              >
                <Feather name="camera" size={20} color="#ffffff" />
                <Text style={{ color: '#ffffff', textAlign: 'center', fontWeight: '900', fontSize: 15 }}>
                  Tomar Foto de Unidad y Registrar
                </Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </Modal>

  
  

      
      {/* Visor de Fotos */}
      <Modal visible={photoViewerVisible} transparent={true} animationType="fade" onRequestClose={() => setPhotoViewerVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center', padding: 16 }}>
          <View style={{ position: 'absolute', top: 44, left: 16, right: 16, zIndex: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: '900' }}>Foto de Evidencia</Text>
            <TouchableOpacity
              style={{ backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 20, padding: 8 }}
              onPress={() => setPhotoViewerVisible(false)}
            >
              <Feather name="x" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          {photoLoading && !photoLoadError && (
            <ActivityIndicator size="large" color="#10b981" style={{ position: 'absolute', zIndex: 10 }} />
          )}

          {photoViewerUrl && !photoLoadError ? (
            <Image
              source={{ uri: photoViewerUrl }}
              style={{ width: '96%', height: '74%', borderRadius: 12 }}
              resizeMode="contain"
              onLoadStart={() => setPhotoLoading(true)}
              onLoadEnd={() => setPhotoLoading(false)}
              onError={() => {
                if (photoViewerFallbackUrl && photoViewerUrl !== photoViewerFallbackUrl) {
                  setPhotoViewerUrl(photoViewerFallbackUrl);
                } else {
                  setPhotoLoading(false);
                  setPhotoLoadError(true);
                }
              }}
            />
          ) : (
            <View style={{ alignItems: 'center', padding: 24 }}>
              <Feather name="image" size={44} color="#94a3b8" />
              <Text style={{ color: '#e2e8f0', fontSize: 15, fontWeight: 'bold', marginTop: 12, textAlign: 'center' }}>
                No se pudo cargar la fotografía
              </Text>
              <Text style={{ color: '#94a3b8', fontSize: 12, marginTop: 6, textAlign: 'center' }}>
                Verifica tu conexión o vuelve a capturar la evidencia.
              </Text>
            </View>
          )}
        </View>
      </Modal>

      {/* Modal QR: Paso 1 ABORX (en bases con ABORX) -> Paso 2 PAX (>= ABORX) -> Foto */}
      <Modal 
        visible={nfcPaxModalVisible} 
        transparent={true} 
        animationType="fade"
        onShow={() => setTimeout(() => {
          if (nfcModalStep === 'aborx') aborxInputRef.current?.focus();
          else paxInputRef.current?.focus();
        }, 100)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: theme.surface, padding: 25, borderRadius: 20, width: '82%', alignItems: 'center' }}>
            {showAborx && nfcModalStep === 'aborx' ? (
              <>
                <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: `${theme.primary}20`, justifyContent: 'center', alignItems: 'center', marginBottom: 14 }}>
                  <Feather name="user-plus" size={28} color={theme.primary} />
                </View>
                <Text style={{ fontSize: 11, fontWeight: '800', color: theme.primary, letterSpacing: 0.6, marginBottom: 4 }}>PASO 1 DE 2</Text>
                <Text style={{ fontSize: 21, fontWeight: 'bold', color: theme.text, marginBottom: 8, textAlign: 'center' }}>Abordaje (ABORX)</Text>
                <Text style={{ fontSize: 13, color: theme.textMuted, marginBottom: 18, textAlign: 'center' }}>
                  ¿Cuántos pasajeros subieron en esta parada?
                </Text>
                
                <TextInput
                  style={{ width: '100%', height: 60, backgroundColor: theme.inputBg, borderWidth: 1.5, borderColor: theme.primary, borderRadius: 12, textAlign: 'center', fontSize: 28, fontWeight: 'bold', color: theme.inputText, marginBottom: 20 }}
                  keyboardType="number-pad"
                  ref={aborxInputRef}
                  value={nfcAborxValue}
                  maxLength={2}
                  placeholder="0"
                  placeholderTextColor={theme.placeholderText}
                  onChangeText={(t: string) => {
                    let clean = t.replace(/[^0-9]/g, '').slice(0, 2);
                    if (clean && parseInt(clean, 10) >= 60) clean = clean.slice(0, 1);
                    setNfcAborxValue(clean);
                  }}
                  autoFocus={true}
                />
                
                <TouchableOpacity 
                  style={{ width: '100%', padding: 15, backgroundColor: theme.primary, borderRadius: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}
                  onPress={handleSaveNfcPax}
                >
                  <Text style={{ color: '#fff', fontSize: 17, fontWeight: 'bold' }}>Siguiente: Total PAX</Text>
                  <Feather name="arrow-right" size={18} color="#fff" />
                </TouchableOpacity>
              </>
            ) : (
              <>
                <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: '#10b98120', justifyContent: 'center', alignItems: 'center', marginBottom: 14 }}>
                  <Feather name="users" size={30} color="#10b981" />
                </View>
                {showAborx && (
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#10b981', letterSpacing: 0.6, marginBottom: 4 }}>PASO 2 DE 2</Text>
                )}
                <Text style={{ fontSize: 21, fontWeight: 'bold', color: theme.text, marginBottom: 8, textAlign: 'center' }}>Total de Pasajeros (PAX)</Text>
                <Text style={{ fontSize: 13, color: theme.textMuted, marginBottom: showAborx ? 10 : 18, textAlign: 'center' }}>
                  Ingresa el total de pasajeros a bordo de la unidad
                </Text>
                {showAborx && (
                  <View style={{ backgroundColor: `${theme.primary}15`, borderWidth: 1, borderColor: `${theme.primary}50`, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 16 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.primary, textAlign: 'center' }}>
                      ABORX: {nfcAborxValue || '0'} · PAX debe ser ≥ {nfcAborxValue || '0'}
                    </Text>
                  </View>
                )}
                
                <TextInput
                  style={{ width: '100%', height: 60, backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, borderRadius: 12, textAlign: 'center', fontSize: 28, fontWeight: 'bold', color: theme.inputText, marginBottom: 18 }}
                  keyboardType="number-pad"
                  ref={paxInputRef}
                  value={nfcPaxValue}
                  maxLength={2}
                  placeholder={showAborx && nfcAborxValue ? `≥ ${nfcAborxValue}` : '0'}
                  placeholderTextColor={theme.placeholderText}
                  onChangeText={(t: string) => {
                    let clean = t.replace(/[^0-9]/g, '').slice(0, 2);
                    if (clean && parseInt(clean, 10) >= 60) clean = clean.slice(0, 1);
                    setNfcPaxValue(clean);
                  }}
                  autoFocus={true}
                />
                
                <TouchableOpacity 
                  style={{ width: '100%', padding: 15, backgroundColor: '#10b981', borderRadius: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}
                  onPress={handleSaveNfcPax}
                >
                  <Feather name="camera" size={18} color="#fff" />
                  <Text style={{ color: '#fff', fontSize: 17, fontWeight: 'bold' }}>Confirmar y Tomar Foto</Text>
                </TouchableOpacity>

                {showAborx && (
                  <TouchableOpacity
                    style={{ marginTop: 12, paddingVertical: 6 }}
                    onPress={() => setNfcModalStep('aborx')}
                  >
                    <Text style={{ color: theme.textMuted, fontSize: 13, fontWeight: '700' }}>← Corregir ABORX</Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Camera QR Modal */}
      <Modal visible={isCameraVisible} animationType="slide" transparent={false} onRequestClose={() => setIsCameraVisible(false)}>
        <View style={{ flex: 1, backgroundColor: '#000' }}>
          <View style={{ paddingTop: 50, paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 }}>
            <TouchableOpacity onPress={() => setIsCameraVisible(false)} style={{ padding: 10, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20 }}>
              <Feather name="x" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: 'bold', textShadowColor: 'rgba(0,0,0,0.8)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 3 }}>
              Escanear Unidad (QR Saturno V)
            </Text>
            <View style={{ width: 44 }} />
          </View>
          
          {isCameraVisible && (
            <CameraView 
              style={{ flex: 1 }} 
              facing="back"
              barcodeScannerSettings={{
                barcodeTypes: ['qr'],
              }}
              onBarcodeScanned={handleBarcodeScanned}
            />
          )}

          <View style={{ position: 'absolute', bottom: 50, left: 0, right: 0, alignItems: 'center' }}>
            <View style={{ backgroundColor: 'rgba(0,0,0,0.7)', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 }}>
              <Text style={{ color: '#fff', fontSize: 14 }}>Apunta al código QR de la unidad para registrar su checada</Text>
            </View>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
      <IncidenciasBubble
        baseName={plantillaName}
        fechaISO={tableFecha}
        enabled={Boolean(matchedOtpId) && !isExporting}
        unidadesList={unidadesList}
        canEdit={!isReadOnly && isAllowedToEdit}
      />
      {toastMsg ? (
        <View style={{ position: 'absolute', bottom: 50, alignSelf: 'center', backgroundColor: '#0f172a', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 25, shadowColor: '#000', shadowOffset: {width:0, height: 4}, shadowOpacity: 0.3, shadowRadius: 5, elevation: 10 }}>
          <Text style={{ color: theme.headerText, fontSize: 9.5, fontWeight: 'bold' }}>{toastMsg}</Text>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

function getStyles(theme: any) { return StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: theme.border },
  backBtn: { padding: 4 },
  title: { fontSize: 16, fontWeight: '600', color: theme.text },
  th: { color: theme.text, fontSize: 7.5, fontWeight: '600', textAlign: 'center' },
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
// trigger rebuild 8
// trigger rebuild 9
// trigger rebuild 10
// trigger rebuild 11
// trigger rebuild 1

// trigger rebuild 2
