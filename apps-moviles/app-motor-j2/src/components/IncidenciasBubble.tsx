import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
  Animated,
  PanResponder,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../services/supabaseClient';
import { useTheme } from '../theme/ThemeContext';

const TIPOS_INCIDENCIA = [
  'Incorporación',
  'Falla Mecánica',
  'Retraso',
  'Pérdida de Turno',
  'Sustitución',
  'Desenrolado',
  'Otro',
];

function normalizeBaseKey(name?: string): string {
  const l = String(name || '').toLowerCase();
  if (l.includes('puente') || l.includes('mexiquense')) return 'puente';
  if (l.includes('jardin')) return 'jardines';
  if (l.includes('lago')) return 'lagos';
  if (l.includes('indios')) return 'indios';
  if (l.includes('nuevos') || l.includes('paseos')) return 'nuevos';
  return l.trim();
}

function normalizeFechaToISO(raw?: string): string {
  if (!raw) {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [dd, mm, yyyy] = s.split('/');
    return `${yyyy}-${mm}-${dd}`;
  }
  return s;
}

function formatTime(isoStr?: string): string {
  if (!isoStr) return '--:--';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

interface IncidenciasBubbleProps {
  baseName: string;
  fechaISO?: string;
  enabled?: boolean;
  unidadesList?: any[];
  canEdit?: boolean;
}

export default function IncidenciasBubble({
  baseName,
  fechaISO,
  enabled = true,
  unidadesList = [],
  canEdit = true,
}: IncidenciasBubbleProps) {
  const { theme } = useTheme();
  const [linkedHoja, setLinkedHoja] = useState<any | null>(null);
  const [incidencias, setIncidencias] = useState<any[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [activeTab, setActiveTab] = useState<'nueva' | 'lista'>('nueva');

  // Formulario rápido de incidencia
  const [eco, setEco] = useState('');
  const [tipo, setTipo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Selector ECO
  const [ecoPickerVisible, setEcoPickerVisible] = useState(false);
  const [searchEco, setSearchEco] = useState('');
  const [localUnidades, setLocalUnidades] = useState<any[]>([]);

  const unidades = unidadesList && unidadesList.length > 0 ? unidadesList : localUnidades;

  const targetBaseKey = normalizeBaseKey(baseName);
  const targetFechaISO = normalizeFechaToISO(fechaISO);

  // Posición arrastrable estilo burbuja de Messenger
  const { width: screenW, height: screenH } = Dimensions.get('window');
  const bubbleSize = 56;
  const initialX = Math.max(12, screenW - bubbleSize - 14);
  const initialY = Math.max(110, screenH - 230);

  const pan = useRef(new Animated.ValueXY({ x: initialX, y: initialY })).current;
  const currentPosRef = useRef({ x: initialX, y: initialY });

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 4 || Math.abs(gesture.dy) > 4,
      onPanResponderGrant: () => {
        pan.setOffset({ x: currentPosRef.current.x, y: currentPosRef.current.y });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_, gesture) => {
        pan.flattenOffset();
        const moved = Math.hypot(gesture.dx, gesture.dy);
        const rawX = currentPosRef.current.x + gesture.dx;
        const rawY = currentPosRef.current.y + gesture.dy;

        // Mantener dentro de la pantalla y pegar suavemente al borde izquierdo o derecho
        const clampedY = Math.max(85, Math.min(screenH - bubbleSize - 115, rawY));
        const snappedX = rawX + bubbleSize / 2 < screenW / 2 ? 12 : screenW - bubbleSize - 14;

        currentPosRef.current = { x: snappedX, y: clampedY };
        Animated.spring(pan, {
          toValue: { x: snappedX, y: clampedY },
          useNativeDriver: false,
          friction: 7,
          tension: 80,
        }).start();

        // Si fue toque (sin arrastre real), abrir el chat/panel de incidencias
        if (moved < 8) {
          setModalVisible(true);
        }
      },
    })
  ).current;

  const fetchLinkedHojaAndItems = useCallback(async () => {
    if (!enabled || !targetBaseKey) {
      setLinkedHoja(null);
      setIncidencias([]);
      return;
    }

    try {
      const { data: hojasData } = await supabase
        .from('hojas_incidencias')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(60);

      if (!hojasData || hojasData.length === 0) {
        setLinkedHoja(null);
        setIncidencias([]);
        return;
      }

      // Buscar hoja de incidencias que coincida con la misma base y la misma fecha
      const matches = hojasData.filter((h: any) => {
        const hBase = normalizeBaseKey(h.base);
        const hDate = normalizeFechaToISO(h.fecha);
        return hBase === targetBaseKey && hDate === targetFechaISO;
      });

      const matched =
        matches.find((h: any) => (h.estado || 'Abierta') !== 'Cerrada') || matches[0] || null;

      setLinkedHoja(matched);

      if (matched?.id) {
        const { data: incData } = await supabase
          .from('incidencias')
          .select('*')
          .eq('hoja_id', matched.id)
          .order('created_at', { ascending: true });
        setIncidencias(incData || []);
      } else {
        setIncidencias([]);
      }
    } catch (e) {
      console.log('Error buscando hoja de incidencias vinculada:', e);
    }
  }, [enabled, targetBaseKey, targetFechaISO]);

  // Refrescar cada vez que la pantalla vuelve a enfocarse (ej. si el usuario fue a crear su hoja y regresó)
  useFocusEffect(
    useCallback(() => {
      fetchLinkedHojaAndItems();
    }, [fetchLinkedHojaAndItems])
  );

  // Suscripción Realtime a hojas_incidencias e incidencias
  useEffect(() => {
    if (!enabled || !targetBaseKey) return;
    fetchLinkedHojaAndItems();

    const channel = supabase
      .channel(`bubble_incidencias:${targetBaseKey}:${targetFechaISO}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hojas_incidencias' },
        () => {
          fetchLinkedHojaAndItems();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'incidencias' },
        () => {
          fetchLinkedHojaAndItems();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled, targetBaseKey, targetFechaISO, fetchLinkedHojaAndItems]);

  // Cargar unidades solo si el padre no las pasó
  useEffect(() => {
    if (modalVisible && unidades.length === 0) {
      supabase
        .from('unidades')
        .select('numero, tipo')
        .eq('activo', true)
        .then(({ data }) => {
          if (data) {
            setLocalUnidades(data.sort((a, b) => parseInt(a.numero, 10) - parseInt(b.numero, 10)));
          }
        });
    }
  }, [modalVisible, unidades.length]);

  const resetForm = () => {
    setEco('');
    setTipo('');
    setDescripcion('');
    setEditingId(null);
  };

  const handleSaveReporte = async () => {
    if (!linkedHoja?.id) return;
    if (!eco.trim() || !tipo.trim()) {
      Alert.alert('Faltan Datos', 'Selecciona el económico (o Nota General) y el tipo de incidencia.');
      return;
    }

    setSaving(true);
    try {
      const currentUser = (await AsyncStorage.getItem('apolo11_user_name')) || 'Tablerista';
      if (editingId) {
        const { data, error } = await supabase
          .from('incidencias')
          .update({
            eco: eco.trim(),
            tipo: tipo.trim(),
            descripcion: descripcion.trim(),
            reportado_por: currentUser,
          })
          .eq('id', editingId)
          .select();

        if (!error && data && data[0]) {
          setIncidencias((prev) => prev.map((i) => (i.id === editingId ? data[0] : i)));
          resetForm();
          setActiveTab('lista');
        } else {
          Alert.alert('Error', error?.message || 'No se pudo actualizar la incidencia.');
        }
      } else {
        const { data, error } = await supabase
          .from('incidencias')
          .insert([
            {
              hoja_id: linkedHoja.id,
              eco: eco.trim(),
              tipo: tipo.trim(),
              descripcion: descripcion.trim(),
              reportado_por: currentUser,
              fecha: linkedHoja.fecha,
              estado: 'Pendiente',
            },
          ])
          .select();

        if (!error && data && data[0]) {
          setIncidencias((prev) => [...prev, data[0]]);
          resetForm();
          setActiveTab('lista');
        } else {
          Alert.alert('Error', error?.message || 'No se pudo registrar la incidencia.');
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteIncidencia = (incId: string) => {
    Alert.alert('Eliminar Reporte', '¿Deseas eliminar esta incidencia?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('incidencias').delete().eq('id', incId);
          if (!error) {
            setIncidencias((prev) => prev.filter((i) => i.id !== incId));
          }
        },
      },
    ]);
  };

  const handleEditIncidencia = (item: any) => {
    setEditingId(item.id);
    setEco(item.eco || '');
    setTipo(item.tipo || '');
    setDescripcion(item.descripcion || '');
    setActiveTab('nueva');
  };

  // Si no está habilitada o NO se ha generado una Hoja de Incidencias para esta base y fecha, no mostrar nada
  if (!enabled || !linkedHoja) return null;

  return (
    <>
      {/* BURBUJA FLOTANTE ARRASTRABLE ESTILO MESSENGER */}
      <Animated.View
        style={[
          styles.bubbleWrap,
          {
            transform: [{ translateX: pan.x }, { translateY: pan.y }],
          },
        ]}
        {...panResponder.panHandlers}
      >
        <View
          style={[
            styles.bubbleCircle,
            {
              backgroundColor: '#f59e0b',
              borderColor: theme.isDark ? '#fde68a' : '#ffffff',
            },
          ]}
        >
          <Feather name="alert-triangle" size={24} color="#ffffff" />
          <Text style={styles.bubbleMiniLabel}>INC</Text>
        </View>
        <View style={styles.countBadge}>
          <Text style={styles.countBadgeText}>{incidencias.length}</Text>
        </View>
      </Animated.View>

      {/* PANEL FLOTANTE TIPO CHAT MESSENGER (SIN SALIR DE OTP / T.REAL) */}
      <Modal
        visible={modalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View
            style={[
              styles.chatSheet,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            {/* Header del panel */}
            <View style={[styles.chatHeader, { borderBottomColor: theme.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <View style={styles.chatHeaderIcon}>
                  <Feather name="alert-triangle" size={18} color="#ffffff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.chatTitle, { color: theme.text }]} numberOfLines={1}>
                    Incidencias · {linkedHoja.base}
                  </Text>
                  <Text style={{ color: theme.textMuted, fontSize: 11 }}>
                    Hoja del {linkedHoja.fecha} · {incidencias.length}{' '}
                    {incidencias.length === 1 ? 'reporte' : 'reportes'}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.closeBtn, { backgroundColor: theme.background, borderColor: theme.border }]}
                onPress={() => setModalVisible(false)}
              >
                <Feather name="minimize-2" size={18} color={theme.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Pestañas rápidas: Nueva vs Reportes */}
            <View style={[styles.tabRow, { backgroundColor: theme.background, borderColor: theme.border }]}>
              {canEdit && (
                <TouchableOpacity
                  style={[
                    styles.tabBtn,
                    activeTab === 'nueva' && { backgroundColor: '#f59e0b' },
                  ]}
                  onPress={() => setActiveTab('nueva')}
                >
                  <Feather
                    name={editingId ? 'edit-2' : 'plus-circle'}
                    size={15}
                    color={activeTab === 'nueva' ? '#ffffff' : theme.textMuted}
                  />
                  <Text
                    style={[
                      styles.tabBtnText,
                      { color: activeTab === 'nueva' ? '#ffffff' : theme.textMuted },
                    ]}
                  >
                    {editingId ? 'Editar' : 'Nueva Incidencia'}
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[
                  styles.tabBtn,
                  activeTab === 'lista' && { backgroundColor: theme.primary },
                ]}
                onPress={() => setActiveTab('lista')}
              >
                <Feather
                  name="list"
                  size={15}
                  color={activeTab === 'lista' ? '#ffffff' : theme.textMuted}
                />
                <Text
                  style={[
                    styles.tabBtnText,
                    { color: activeTab === 'lista' ? '#ffffff' : theme.textMuted },
                  ]}
                >
                  Reportes ({incidencias.length})
                </Text>
              </TouchableOpacity>
            </View>

            {activeTab === 'nueva' && canEdit ? (
              <ScrollView
                style={{ maxHeight: 420 }}
                contentContainerStyle={{ padding: 16 }}
                keyboardShouldPersistTaps="handled"
              >
                <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>
                  Unidad (ECO) *
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                  <TouchableOpacity
                    style={[
                      styles.selectorBox,
                      { flex: 1, backgroundColor: theme.inputBg, borderColor: theme.inputBorder },
                    ]}
                    onPress={() => setEcoPickerVisible(true)}
                  >
                    <Text
                      style={{
                        color: eco ? theme.inputText : theme.placeholderText,
                        fontWeight: eco ? '700' : '400',
                        fontSize: 15,
                      }}
                    >
                      {eco || 'Seleccionar ECO'}
                    </Text>
                    <Feather name="chevron-down" size={18} color={theme.textMuted} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.notaBtn,
                      eco === 'NOTA' && { backgroundColor: '#3b82f6', borderColor: '#3b82f6' },
                    ]}
                    onPress={() => setEco('NOTA')}
                  >
                    <Text
                      style={{
                        color: eco === 'NOTA' ? '#ffffff' : '#3b82f6',
                        fontWeight: '800',
                        fontSize: 12,
                      }}
                    >
                      NOTA
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.fieldLabel, { color: theme.textMuted }]}>
                  Tipo de Incidencia *
                </Text>
                <View style={styles.typesGrid}>
                  {TIPOS_INCIDENCIA.map((t) => (
                    <TouchableOpacity
                      key={t}
                      style={[
                        styles.typeChip,
                        { backgroundColor: theme.background, borderColor: theme.border },
                        tipo === t && { backgroundColor: '#f59e0b', borderColor: '#f59e0b' },
                      ]}
                      onPress={() => setTipo(t)}
                    >
                      <Text
                        style={{
                          color: tipo === t ? '#ffffff' : theme.text,
                          fontWeight: tipo === t ? '800' : '500',
                          fontSize: 12,
                        }}
                      >
                        {t}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={[styles.fieldLabel, { color: theme.textMuted, marginTop: 12 }]}>
                  Descripción (Opcional)
                </Text>
                <TextInput
                  style={[
                    styles.textArea,
                    {
                      backgroundColor: theme.inputBg,
                      borderColor: theme.inputBorder,
                      color: theme.inputText,
                    },
                  ]}
                  placeholder="Detalles de la incidencia..."
                  placeholderTextColor={theme.placeholderText}
                  multiline
                  numberOfLines={3}
                  value={descripcion}
                  onChangeText={setDescripcion}
                />

                <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                  {editingId && (
                    <TouchableOpacity
                      style={[
                        styles.cancelEditBtn,
                        { backgroundColor: theme.background, borderColor: theme.border },
                      ]}
                      onPress={resetForm}
                    >
                      <Text style={{ color: theme.textMuted, fontWeight: '700' }}>Cancelar</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[styles.saveBtn, { flex: 1, opacity: saving ? 0.7 : 1 }]}
                    onPress={handleSaveReporte}
                    disabled={saving}
                  >
                    {saving ? (
                      <ActivityIndicator color="#ffffff" size="small" />
                    ) : (
                      <>
                        <Feather name="check" size={18} color="#ffffff" />
                        <Text style={styles.saveBtnText}>
                          {editingId ? 'Actualizar Incidencia' : 'Guardar Incidencia'}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </ScrollView>
            ) : (
              <ScrollView style={{ maxHeight: 380 }} contentContainerStyle={{ padding: 14 }}>
                {incidencias.length === 0 ? (
                  <View style={{ alignItems: 'center', paddingVertical: 28 }}>
                    <Feather name="inbox" size={32} color={theme.textMuted} />
                    <Text style={{ color: theme.textMuted, marginTop: 8, fontSize: 13 }}>
                      Aún no hay incidencias en esta hoja.
                    </Text>
                  </View>
                ) : (
                  incidencias.map((item) => (
                    <View
                      key={item.id}
                      style={[
                        styles.incCard,
                        { backgroundColor: theme.background, borderColor: theme.border },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                          <View style={styles.ecoPill}>
                            <Text style={styles.ecoPillText}>{item.eco}</Text>
                          </View>
                          <Text style={{ color: theme.text, fontWeight: '800', fontSize: 13 }}>
                            {item.tipo}
                          </Text>
                          <Text style={{ color: theme.textMuted, fontSize: 11, marginLeft: 'auto' }}>
                            {formatTime(item.created_at)}
                          </Text>
                        </View>
                        {item.descripcion ? (
                          <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                            {item.descripcion}
                          </Text>
                        ) : null}
                      </View>

                      {canEdit && (
                        <View style={{ flexDirection: 'row', gap: 8, marginLeft: 10 }}>
                          <TouchableOpacity onPress={() => handleEditIncidencia(item)}>
                            <Feather name="edit-2" size={16} color="#10b981" />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => handleDeleteIncidencia(item.id)}>
                            <Feather name="trash-2" size={16} color="#ef4444" />
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  ))
                )}

                <TouchableOpacity
                  style={[
                    styles.openFullBtn,
                    { borderColor: theme.border, backgroundColor: theme.background },
                  ]}
                  onPress={() => {
                    setModalVisible(false);
                    router.push(`/editor-incidencias?id=${linkedHoja.id}`);
                  }}
                >
                  <Feather name="external-link" size={14} color={theme.primary} />
                  <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>
                    Abrir Hoja Completa / Exportar WhatsApp
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Selector de ECO */}
      <Modal
        visible={ecoPickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setEcoPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.ecoModalBox,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View style={[styles.chatHeader, { borderBottomColor: theme.border }]}>
              <Text style={[styles.chatTitle, { color: theme.text }]}>Seleccionar ECO</Text>
              <TouchableOpacity onPress={() => setEcoPickerVisible(false)}>
                <Feather name="x" size={22} color={theme.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={{ padding: 14 }}>
              <TextInput
                style={[
                  styles.searchInput,
                  {
                    backgroundColor: theme.inputBg,
                    borderColor: theme.inputBorder,
                    color: theme.inputText,
                  },
                ]}
                placeholder="Buscar económico..."
                placeholderTextColor={theme.placeholderText}
                keyboardType="number-pad"
                value={searchEco}
                onChangeText={setSearchEco}
                autoFocus
              />
            </View>
            <ScrollView style={{ maxHeight: 320, paddingHorizontal: 14 }}>
              {unidades
                .filter((u) => String(u.numero || '').includes(searchEco.trim()))
                .map((item) => (
                  <TouchableOpacity
                    key={String(item.numero)}
                    style={[styles.ecoRow, { borderBottomColor: theme.border }]}
                    onPress={() => {
                      setEco(String(item.numero));
                      setEcoPickerVisible(false);
                      setSearchEco('');
                    }}
                  >
                    <Text style={{ color: theme.text, fontSize: 15, fontWeight: '700' }}>
                      {item.numero}
                      {item.tipo ? ` · ${item.tipo}` : ''}
                    </Text>
                  </TouchableOpacity>
                ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  bubbleWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 999,
    elevation: 15,
  },
  bubbleCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2.5,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 12,
  },
  bubbleMiniLabel: {
    color: '#ffffff',
    fontSize: 8.5,
    fontWeight: '900',
    marginTop: 1,
    letterSpacing: 0.5,
  },
  countBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 5,
    backgroundColor: '#ef4444',
    borderWidth: 2,
    borderColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  countBadgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '900',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  chatSheet: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 14,
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  chatHeaderIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#f59e0b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  chatTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  tabRow: {
    flexDirection: 'row',
    marginHorizontal: 14,
    marginTop: 12,
    padding: 4,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  tabBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  selectorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  notaBtn: {
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#3b82f6',
    backgroundColor: 'rgba(59,130,246,0.1)',
  },
  typesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  typeChip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    minHeight: 74,
    textAlignVertical: 'top',
  },
  saveBtn: {
    backgroundColor: '#f59e0b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  cancelEditBtn: {
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
  },
  incCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  ecoPill: {
    backgroundColor: 'rgba(245,158,11,0.18)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  ecoPillText: {
    color: '#f59e0b',
    fontWeight: '900',
    fontSize: 12,
  },
  openFullBtn: {
    marginTop: 8,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ecoModalBox: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    paddingBottom: 14,
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  ecoRow: {
    paddingVertical: 13,
    borderBottomWidth: 1,
  },
});
