import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useTheme, shareCapturedReportImage } from '../src/theme/ThemeContext';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Modal,
  ScrollView,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import ViewShot, { captureRef } from 'react-native-view-shot';
import { supabase } from '../src/services/supabaseClient';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TIPOS_INCIDENCIA = [
  'Incorporación',
  'Falla Mecánica',
  'Retraso',
  'Pérdida de Turno',
  'Sustitución',
  'Desenrolado',
  'Otro',
];

function normalizeText(str?: string): string {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function getBaseColor(name?: string): string {
  const lower = normalizeText(name);
  if (lower.includes('indios')) return '#00502A';
  if (lower.includes('lago')) return '#1D4ED8';
  if (lower.includes('nuevos') || lower.includes('paseos')) return '#A04000';
  if (lower.includes('jardin')) return '#6D28D9';
  if (lower.includes('puente') || lower.includes('mexiquense')) return '#9F1239';
  return '#0F172A';
}

function getDayOfWeekFromFecha(fecha?: string): string {
  if (!fecha) return '';
  let d: Date | null = null;
  if (fecha.includes('/')) {
    const [dd, mm, yyyy] = fecha.split('/');
    d = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
  } else if (fecha.includes('-')) {
    const [yyyy, mm, dd] = fecha.split('-');
    d = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
  }
  if (!d || isNaN(d.getTime())) return '';
  return ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][d.getDay()];
}

export default function EditorIncidenciasScreen() {
  const { theme } = useTheme();
  const styles = getStyles(theme);
  const { id } = useLocalSearchParams();
  const [hoja, setHoja] = useState<any>(null);
  const [incidencias, setIncidencias] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalVisible, setModalVisible] = useState(false);
  const [unidades, setUnidades] = useState<any[]>([]);
  const [eco, setEco] = useState('');
  const [tipo, setTipo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [saving, setSaving] = useState(false);

  const [ecoModalVisible, setEcoModalVisible] = useState(false);
  const [searchEco, setSearchEco] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const viewShotRef = useRef<any>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [userName, setUserName] = useState('Tablerista');

  const formatTime = (isoStr: string) => {
    if (!isoStr) return '--:--';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '--:--';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  useEffect(() => {
    const fetchUser = async () => {
      const storedName = await AsyncStorage.getItem('apolo11_user_name');
      if (storedName && storedName.toLowerCase() !== 'tablerista') {
        setUserName(storedName);
        return;
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user?.email) {
        setUserName(session.user.email.split('@')[0]);
      }
    };
    fetchUser();
    if (id) {
      fetchHojaDetails();
      fetchIncidencias();
      fetchUnidades();
    }
  }, [id]);

  const fetchHojaDetails = async () => {
    const { data } = await supabase.from('hojas_incidencias').select('*').eq('id', id).single();
    if (data) setHoja(data);
  };

  const fetchIncidencias = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('incidencias')
      .select('*')
      .eq('hoja_id', id)
      .order('created_at', { ascending: true });
    if (data) setIncidencias(data);
    setLoading(false);
  };

  const fetchUnidades = async () => {
    const { data } = await supabase.from('unidades').select('numero, tipo').eq('activo', true);
    if (data) setUnidades(data.sort((a, b) => parseInt(a.numero, 10) - parseInt(b.numero, 10)));
  };

  // Contadores precisos: Pérdida de Turno, Incorporación, Desenrolado y Otros
  const { countPerdidaTurno, countIncorporacion, countDesenrolado, countOtros } = useMemo(() => {
    let perdida = 0;
    let incorp = 0;
    let desenr = 0;
    let otros = 0;
    (incidencias || []).forEach((inc) => {
      const t = normalizeText(inc.tipo);
      if (t.includes('perdida')) perdida += 1;
      else if (t.includes('incorporacion') || t.includes('alta')) incorp += 1;
      else if (t.includes('desenrolado')) desenr += 1;
      else otros += 1;
    });
    return {
      countPerdidaTurno: perdida,
      countIncorporacion: incorp,
      countDesenrolado: desenr,
      countOtros: otros,
    };
  }, [incidencias]);

  const baseColor = getBaseColor(hoja?.base);

  const handleSaveReporte = async () => {
    if (!eco || !tipo) {
      Alert.alert('Faltan Datos', 'Selecciona económico y tipo.');
      return;
    }
    setSaving(true);
    const currentUser = (await AsyncStorage.getItem('apolo11_user_name')) || userName || 'Tablerista';

    if (editingId) {
      const { data, error } = await supabase
        .from('incidencias')
        .update({
          eco,
          tipo,
          descripcion,
          reportado_por: currentUser,
        })
        .eq('id', editingId)
        .select();

      setSaving(false);
      if (!error && data) {
        setIncidencias(incidencias.map((i) => (i.id === editingId ? data[0] : i)));
        setModalVisible(false);
        setEditingId(null);
        setEco('');
        setTipo('');
        setDescripcion('');
      } else {
        Alert.alert('Error', 'No se pudo actualizar el reporte.');
      }
    } else {
      const { data, error } = await supabase
        .from('incidencias')
        .insert([
          {
            hoja_id: id,
            eco,
            tipo,
            descripcion,
            reportado_por: currentUser,
            fecha: hoja?.fecha,
            estado: 'Pendiente',
          },
        ])
        .select();

      setSaving(false);
      if (!error && data) {
        setIncidencias([...incidencias, data[0]]);
        setModalVisible(false);
        setEco('');
        setTipo('');
        setDescripcion('');
      } else {
        Alert.alert('Error', 'No se pudo guardar el reporte.');
      }
    }
  };

  const handleEdit = (item: any) => {
    setEditingId(item.id);
    setEco(item.eco);
    setTipo(item.tipo);
    setDescripcion(item.descripcion || '');
    setModalVisible(true);
  };

  const handleDelete = (incidenciaId: string) => {
    Alert.alert('Confirmar', '¿Eliminar este reporte?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('incidencias').delete().eq('id', incidenciaId);
          if (!error) {
            setIncidencias(incidencias.filter((i) => i.id !== incidenciaId));
          }
        },
      },
    ]);
  };

  const handleExport = async () => {
    const webPayload = {
      type: 'INCIDENCIAS' as const,
      title: 'HOJA DE INCIDENCIAS',
      baseName: hoja?.base || '',
      tablerista: userName,
      fechaStr: hoja?.fecha || new Date().toLocaleDateString('es-MX'),
      baseColor,
      incidencias: (incidencias || []).map((inc) => ({
        hora: formatTime(inc.created_at),
        eco: inc.eco || '-',
        tipo: inc.tipo || '',
        descripcion: inc.descripcion || '---',
      })),
    };

    if (Platform.OS === 'web') {
      await shareCapturedReportImage('', 'Compartir Hoja de Incidencias', webPayload);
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
        await shareCapturedReportImage(uri, 'Compartir Hoja de Incidencias');
      } catch (error) {
        setIsExporting(false);
        Alert.alert('Error', 'No se pudo generar la imagen.');
      }
    }, 600);
  };

  if (loading && !hoja) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </SafeAreaView>
    );
  }

  // Anillos del cuaderno ajustados dinámicamente a la altura del reporte
  const spiralRingCount = Math.max(10, Math.min(28, 7 + Math.ceil(incidencias.length * 1.15)));
  const dayOfWeekStr = getDayOfWeekFromFecha(hoja?.fecha);

  return (
    <SafeAreaView style={styles.container}>
      {isExporting ? (
        <ScrollView horizontal style={{ flex: 1 }}>
          <ScrollView>
            <ViewShot
              ref={viewShotRef}
              options={{ format: 'png', quality: 0.95, result: 'tmpfile', useRenderInContext: true }}
              style={{ width: 920, backgroundColor: '#EFECE3', padding: 14 }}
            >
              {/* HOJA DE CUADERNO RAYADO */}
              <View
                style={{
                  width: 892,
                  backgroundColor: '#FFFDF5',
                  borderRadius: 12,
                  borderWidth: 1.5,
                  borderColor: '#D6D3C4',
                  flexDirection: 'row',
                  overflow: 'hidden',
                }}
              >
                {/* Franja izquierda: Espiral y perforaciones de cuaderno */}
                <View
                  style={{
                    width: 58,
                    backgroundColor: '#F6F1E3',
                    borderRightWidth: 1,
                    borderRightColor: '#E5DEC9',
                    paddingVertical: 22,
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  {Array.from({ length: spiralRingCount }).map((_, idx) => (
                    <View
                      key={idx}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        marginVertical: 10,
                      }}
                    >
                      <View
                        style={{
                          width: 24,
                          height: 7,
                          borderRadius: 4,
                          backgroundColor: '#475569',
                          marginRight: -6,
                          zIndex: 2,
                        }}
                      />
                      <View
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 9,
                          backgroundColor: '#E2DDD0',
                          borderWidth: 2,
                          borderColor: '#94A3B8',
                        }}
                      />
                    </View>
                  ))}
                </View>

                {/* Doble línea roja vertical de margen de cuaderno */}
                <View style={{ width: 6, flexDirection: 'row' }}>
                  <View style={{ width: 2, backgroundColor: '#F87171' }} />
                  <View style={{ width: 2, backgroundColor: '#FFFDF5' }} />
                  <View style={{ width: 2, backgroundColor: '#FCA5A5' }} />
                </View>

                {/* Contenido principal sobre hojas rayadas */}
                <View style={{ flex: 1, paddingHorizontal: 26, paddingVertical: 24 }}>
                  {/* Encabezado de cuaderno (limpio y sobrio) */}
                  <View
                    style={{
                      borderBottomWidth: 2,
                      borderBottomColor: '#1E293B',
                      paddingBottom: 12,
                      marginBottom: 14,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 8,
                      }}
                    >
                      <View>
                        <Text
                          style={{
                            color: '#64748B',
                            fontSize: 11,
                            fontWeight: '700',
                            letterSpacing: 1.5,
                            textTransform: 'uppercase',
                          }}
                        >
                          SATURNO V · BITÁCORA
                        </Text>
                        <Text
                          style={{
                            color: '#0F172A',
                            fontSize: 25,
                            fontWeight: '900',
                            marginTop: 2,
                          }}
                        >
                          HOJA DE INCIDENCIAS
                        </Text>
                      </View>

                      <View
                        style={{
                          backgroundColor: baseColor,
                          paddingHorizontal: 18,
                          paddingVertical: 8,
                          borderRadius: 8,
                        }}
                      >
                        <Text
                          style={{
                            color: '#FFFFFF',
                            fontSize: 16,
                            fontWeight: '900',
                            letterSpacing: 0.5,
                            textTransform: 'uppercase',
                          }}
                        >
                          {hoja?.base || 'BASE'}
                        </Text>
                      </View>
                    </View>

                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: '#475569', fontSize: 13.5, fontWeight: '700' }}>
                        Tablerista: <Text style={{ color: '#0F172A' }}>{userName}</Text>
                      </Text>
                      <Text style={{ color: '#0F172A', fontSize: 13.5, fontWeight: '800' }}>
                        {hoja?.fecha}
                        {dayOfWeekStr ? ` · ${dayOfWeekStr}` : ''}
                      </Text>
                    </View>
                  </View>

                  {/* Encabezado de columnas sobrio */}
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      borderBottomWidth: 1.8,
                      borderColor: '#94A3B8',
                      paddingVertical: 8,
                      paddingHorizontal: 6,
                    }}
                  >
                    <Text
                      style={{
                        width: 76,
                        fontSize: 12,
                        fontWeight: '900',
                        color: '#475569',
                        textAlign: 'center',
                      }}
                    >
                      HORA
                    </Text>
                    <Text
                      style={{
                        width: 112,
                        fontSize: 12,
                        fontWeight: '900',
                        color: '#475569',
                        textAlign: 'center',
                      }}
                    >
                      UNIDAD
                    </Text>
                    <Text
                      style={{
                        width: 185,
                        fontSize: 12,
                        fontWeight: '900',
                        color: '#475569',
                        paddingLeft: 8,
                      }}
                    >
                      INCIDENCIA
                    </Text>
                    <Text
                      style={{
                        flex: 1,
                        fontSize: 12,
                        fontWeight: '900',
                        color: '#475569',
                        paddingLeft: 8,
                      }}
                    >
                      DESCRIPCIÓN
                    </Text>
                  </View>

                  {/* Filas sobre renglones de cuaderno */}
                  {incidencias.length === 0 ? (
                    <View
                      style={{
                        paddingVertical: 28,
                        borderBottomWidth: 1.2,
                        borderBottomColor: '#BFDBFE',
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: '#64748B', fontSize: 15, fontStyle: 'italic' }}>
                        Sin incidencias reportadas en este día.
                      </Text>
                    </View>
                  ) : (
                    incidencias.map((item, idx) => {
                      const isNota = String(item.eco || '').toUpperCase() === 'NOTA';
                      return (
                        <View
                          key={item.id || idx}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            borderBottomWidth: 1.2,
                            borderBottomColor: '#BFDBFE',
                            paddingVertical: 10,
                            paddingHorizontal: 6,
                          }}
                        >
                          <Text
                            style={{
                              width: 76,
                              fontSize: 14,
                              fontWeight: '700',
                              color: '#475569',
                              textAlign: 'center',
                            }}
                          >
                            {formatTime(item.created_at)}
                          </Text>

                          {/* UNIDAD RESALTADA */}
                          <View style={{ width: 112, alignItems: 'center', justifyContent: 'center' }}>
                            <View
                              style={{
                                backgroundColor: isNota ? '#E2E8F0' : '#FEF08A',
                                borderWidth: 1.5,
                                borderColor: isNota ? '#64748B' : '#CA8A04',
                                paddingHorizontal: 12,
                                paddingVertical: 4,
                                borderRadius: 6,
                                minWidth: 74,
                                alignItems: 'center',
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 16,
                                  fontWeight: '900',
                                  color: '#0F172A',
                                }}
                              >
                                {item.eco}
                              </Text>
                            </View>
                          </View>

                          {/* TIPO DE INCIDENCIA (tinta sobria) */}
                          <Text
                            style={{
                              width: 185,
                              fontSize: 14.5,
                              fontWeight: '800',
                              color: '#0F172A',
                              paddingLeft: 8,
                              paddingRight: 6,
                            }}
                          >
                            {item.tipo}
                          </Text>

                          {/* DESCRIPCIÓN */}
                          <Text
                            style={{
                              flex: 1,
                              fontSize: 14.5,
                              fontWeight: '500',
                              color: '#334155',
                              paddingLeft: 8,
                              lineHeight: 20,
                            }}
                          >
                            {item.descripcion || '---'}
                          </Text>
                        </View>
                      );
                    })
                  )}

                  {/* Renglón extra de cuaderno */}
                  <View
                    style={{
                      height: 20,
                      borderBottomWidth: 1.2,
                      borderBottomColor: '#BFDBFE',
                      marginBottom: 18,
                    }}
                  />

                  {/* CONTADOR FINAL SOBRIO: PÉRDIDAS DE TURNO · INCORPORACIÓN · DESENROLADO · OTROS */}
                  <View
                    style={{
                      backgroundColor: '#F8F6EE',
                      borderWidth: 1.5,
                      borderColor: '#94A3B8',
                      borderRadius: 10,
                      padding: 14,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 10,
                      }}
                    >
                      <Text
                        style={{
                          color: '#0F172A',
                          fontSize: 13,
                          fontWeight: '900',
                          letterSpacing: 0.6,
                        }}
                      >
                        RESUMEN DEL DÍA
                      </Text>
                      <Text style={{ color: '#475569', fontSize: 12.5, fontWeight: '800' }}>
                        TOTAL: {incidencias.length}
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      {[
                        { label: 'PÉRDIDAS DE TURNO', val: countPerdidaTurno },
                        { label: 'INCORPORACIÓN', val: countIncorporacion },
                        { label: 'DESENROLADO', val: countDesenrolado },
                        { label: 'OTROS', val: countOtros },
                      ].map((box) => (
                        <View
                          key={box.label}
                          style={{
                            flex: 1,
                            backgroundColor: '#FFFDF5',
                            borderWidth: 1.2,
                            borderColor: '#CBD5E1',
                            borderRadius: 8,
                            paddingVertical: 10,
                            paddingHorizontal: 8,
                            alignItems: 'center',
                          }}
                        >
                          <Text
                            style={{
                              color: '#475569',
                              fontSize: 10.5,
                              fontWeight: '800',
                              textAlign: 'center',
                            }}
                          >
                            {box.label}
                          </Text>
                          <Text
                            style={{
                              color: '#0F172A',
                              fontSize: 26,
                              fontWeight: '900',
                              marginTop: 2,
                            }}
                          >
                            {box.val}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  <Text
                    style={{
                      textAlign: 'center',
                      marginTop: 14,
                      color: '#64748B',
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    Sistema Saturno V · Motor J2 · Hoja de Incidencias
                  </Text>
                </View>
              </View>
            </ViewShot>
          </ScrollView>
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          {/* Header limpio */}
          <View style={styles.header}>
            <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
              <Feather name="arrow-left" size={22} color={theme.text} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Incidencias · {hoja?.base || 'Base'}</Text>
              <Text style={styles.subtitle}>
                {hoja?.fecha}
                {dayOfWeekStr ? ` · ${dayOfWeekStr}` : ''} · {incidencias.length}{' '}
                {incidencias.length === 1 ? 'reporte' : 'reportes'}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.headerShareBtn, { backgroundColor: theme.primary }]}
              onPress={handleExport}
            >
              <Feather name="share-2" size={18} color={theme.headerText} />
            </TouchableOpacity>
          </View>

          {/* Barra limpia de 4 contadores */}
          <View style={styles.countersStrip}>
            {[
              { label: 'Pérdida', val: countPerdidaTurno },
              { label: 'Incorp.', val: countIncorporacion },
              { label: 'Desenr.', val: countDesenrolado },
              { label: 'Otros', val: countOtros },
            ].map((c) => (
              <View key={c.label} style={styles.counterBox}>
                <Text style={styles.counterVal}>{c.val}</Text>
                <Text style={styles.counterLbl}>{c.label}</Text>
              </View>
            ))}
          </View>

          {/* Lista simple y limpia */}
          <FlatList
            data={incidencias}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 110, paddingTop: 6 }}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Feather name="file-text" size={34} color={theme.textMuted} />
                <Text style={[styles.emptyTitle, { color: theme.text }]}>Sin incidencias aún</Text>
                <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 4 }}>
                  Toca + para registrar una incidencia.
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const isNota = String(item.eco || '').toUpperCase() === 'NOTA';
              return (
                <View style={styles.incCard}>
                  <View style={styles.incCardTop}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                      <View
                        style={[
                          styles.ecoBadge,
                          isNota
                            ? { backgroundColor: theme.background, borderColor: theme.border }
                            : { backgroundColor: '#FEF08A', borderColor: '#CA8A04' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.ecoBadgeText,
                            { color: isNota ? theme.text : '#0F172A' },
                          ]}
                        >
                          {isNota ? 'NOTA' : item.eco}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.tipoPlainText} numberOfLines={1}>
                          {item.tipo}
                        </Text>
                        <Text style={styles.timeText}>{formatTime(item.created_at)}</Text>
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <TouchableOpacity
                        style={styles.cardActionBtn}
                        onPress={() => handleEdit(item)}
                      >
                        <Feather name="edit-2" size={15} color={theme.textMuted} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.cardActionBtn}
                        onPress={() => handleDelete(item.id)}
                      >
                        <Feather name="trash-2" size={15} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {item.descripcion ? (
                    <Text style={styles.descText}>{item.descripcion}</Text>
                  ) : null}
                </View>
              );
            }}
          />
        </View>
      )}

      {!isExporting && (
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: theme.primary }]}
          onPress={() => {
            setEditingId(null);
            setEco('');
            setTipo('');
            setDescripcion('');
            setModalVisible(true);
          }}
        >
          <Feather name="plus" size={26} color={theme.headerText} />
        </TouchableOpacity>
      )}

      {/* Modal Agregar / Editar Incidencia */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingId ? 'Editar Reporte' : 'Agregar Reporte'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setModalVisible(false);
                  setEditingId(null);
                  setEco('');
                  setTipo('');
                  setDescripcion('');
                }}
              >
                <Feather name="x" size={24} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Número Económico (ECO)</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  style={[styles.selector, { flex: 1 }]}
                  onPress={() => setEcoModalVisible(true)}
                >
                  <Text
                    style={{
                      color: eco ? theme.inputText : theme.placeholderText,
                      fontWeight: eco ? '700' : '400',
                    }}
                  >
                    {eco || 'Seleccionar ECO'}
                  </Text>
                  <Feather name="chevron-down" size={20} color={theme.textMuted} />
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    paddingHorizontal: 16,
                    justifyContent: 'center',
                    alignItems: 'center',
                    backgroundColor: eco === 'NOTA' ? '#2563EB' : 'rgba(59, 130, 246, 0.12)',
                    borderRadius: 10,
                    borderWidth: 1.5,
                    borderColor: '#3b82f6',
                  }}
                  onPress={() => setEco('NOTA')}
                >
                  <Text style={{ color: eco === 'NOTA' ? '#ffffff' : '#3b82f6', fontWeight: '800' }}>
                    NOTA
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>Tipo de Incidencia</Text>
              <View style={styles.typesGrid}>
                {TIPOS_INCIDENCIA.map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.typeBtn, tipo === t && styles.typeBtnActive]}
                    onPress={() => setTipo(t)}
                  >
                    <Text style={[styles.typeBtnText, tipo === t && styles.typeBtnTextActive]}>
                      {t}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Descripción (Opcional)</Text>
              <TextInput
                style={styles.textArea}
                placeholder="Detalles de la incidencia..."
                placeholderTextColor={theme.placeholderText}
                multiline
                value={descripcion}
                onChangeText={setDescripcion}
              />

              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: baseColor }]}
                onPress={handleSaveReporte}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.saveBtnText}>
                    {editingId ? 'Actualizar Reporte' : 'Guardar Reporte'}
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal Selector ECO */}
      <Modal visible={ecoModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { flex: 0.8 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar Unidad (ECO)</Text>
              <TouchableOpacity onPress={() => setEcoModalVisible(false)}>
                <Feather name="x" size={24} color={theme.text} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar económico..."
              placeholderTextColor={theme.placeholderText}
              keyboardType="number-pad"
              value={searchEco}
              onChangeText={setSearchEco}
              autoFocus
            />
            <ScrollView style={{ marginTop: 10 }}>
              {unidades
                .filter((u) => (u.numero?.toString() || '').includes(searchEco))
                .map((item) => (
                  <TouchableOpacity
                    key={item.numero?.toString() || Math.random().toString()}
                    style={styles.ecoItem}
                    onPress={() => {
                      setEco(item.numero?.toString() || '');
                      setEcoModalVisible(false);
                      setSearchEco('');
                    }}
                  >
                    <Text style={styles.ecoItemText}>
                      {item.numero} - {item.tipo}
                    </Text>
                  </TouchableOpacity>
                ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function getStyles(theme: any) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 12,
      backgroundColor: theme.surface,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    backBtn: {
      padding: 8,
      marginRight: 10,
      backgroundColor: theme.background,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.border,
    },
    title: { fontSize: 17, fontWeight: '800', color: theme.text },
    basePill: {
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 12,
    },
    basePillText: {
      color: '#ffffff',
      fontSize: 11,
      fontWeight: '800',
    },
    subtitle: { fontSize: 12, color: theme.textMuted, marginTop: 2 },
    headerShareBtn: {
      padding: 10,
      borderRadius: 10,
      marginLeft: 8,
    },

    countersStrip: {
      flexDirection: 'row',
      gap: 8,
      paddingHorizontal: 14,
      paddingTop: 12,
      paddingBottom: 6,
    },
    counterBox: {
      flex: 1,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 10,
      paddingVertical: 8,
      paddingHorizontal: 4,
      alignItems: 'center',
    },
    counterVal: {
      fontSize: 18,
      fontWeight: '900',
      color: theme.text,
    },
    counterLbl: {
      fontSize: 10,
      fontWeight: '700',
      color: theme.textMuted,
      marginTop: 1,
      textAlign: 'center',
    },

    emptyBox: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 48,
      paddingHorizontal: 24,
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: '800',
      marginTop: 12,
    },

    incCard: {
      backgroundColor: theme.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.border,
      padding: 12,
      marginBottom: 8,
    },
    incCardTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    ecoBadge: {
      borderWidth: 1.4,
      borderRadius: 7,
      paddingHorizontal: 10,
      paddingVertical: 4,
      minWidth: 58,
      alignItems: 'center',
    },
    ecoBadgeText: {
      fontSize: 14,
      fontWeight: '900',
    },
    tipoPlainText: {
      fontSize: 14.5,
      fontWeight: '800',
      color: theme.text,
    },
    timeText: {
      fontSize: 11.5,
      fontWeight: '600',
      color: theme.textMuted,
      marginTop: 1,
    },
    cardActionBtn: {
      padding: 6,
      borderRadius: 8,
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
    },
    descText: {
      color: theme.text,
      fontSize: 13.5,
      marginTop: 8,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: theme.border,
      lineHeight: 19,
    },

    fab: {
      position: 'absolute',
      bottom: 26,
      right: 20,
      width: 58,
      height: 58,
      borderRadius: 29,
      justifyContent: 'center',
      alignItems: 'center',
      elevation: 6,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.35,
      shadowRadius: 4,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      justifyContent: 'flex-end',
    },
    modalContent: {
      backgroundColor: theme.surface,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      padding: 20,
      maxHeight: '88%',
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 14,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    modalTitle: { fontSize: 18, fontWeight: '800', color: theme.text },
    label: { fontSize: 13, fontWeight: '700', color: theme.textMuted, marginBottom: 8, marginTop: 14 },
    selector: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: theme.inputBg,
      padding: 14,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.inputBorder,
    },
    typesGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    typeBtn: {
      backgroundColor: theme.inputBg,
      paddingVertical: 9,
      paddingHorizontal: 12,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: theme.inputBorder,
    },
    typeBtnActive: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    typeBtnText: { color: theme.text, fontSize: 13, fontWeight: '600' },
    typeBtnTextActive: { color: theme.headerText, fontWeight: '800' },
    textArea: {
      backgroundColor: theme.inputBg,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      borderRadius: 10,
      padding: 14,
      color: theme.inputText,
      minHeight: 96,
      textAlignVertical: 'top',
      fontSize: 14,
    },
    saveBtn: {
      paddingVertical: 15,
      borderRadius: 12,
      alignItems: 'center',
      marginTop: 20,
      marginBottom: 10,
    },
    saveBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 16 },
    searchInput: {
      backgroundColor: theme.inputBg,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      borderRadius: 10,
      padding: 14,
      color: theme.inputText,
      fontSize: 16,
    },
    ecoItem: {
      padding: 14,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    ecoItemText: { color: theme.text, fontSize: 16, fontWeight: '600' },
  });
}
