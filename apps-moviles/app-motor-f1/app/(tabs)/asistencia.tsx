import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CheckCircle2,
  XCircle,
  Shield,
  Calendar,
  Plus,
  Trash2,
  Truck,
  X,
} from 'lucide-react-native';
import { supabase } from '../../lib/supabase';
import { isAdmin } from '../../lib/permissions';
import { useTheme } from '../../src/theme/ThemeContext';

interface AsistenciaRow {
  id: string;
  fecha_operacion: string;
  eco: string;
  operador_id: string | null;
  operador_nombre: string;
  trabaja: boolean;
  motivo: string;
  registrado_por: string;
  updated_at: string;
}

const getMexicoDateISO = (offsetDays = 0): string => {
  const now = new Date();
  const shifted = new Date(now.getTime() + offsetDays * 24 * 60 * 60 * 1000);
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Mexico_City',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(shifted);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {}
  const y = shifted.getFullYear();
  const m = String(shifted.getMonth() + 1).padStart(2, '0');
  const d = String(shifted.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const formatReadableDate = (iso: string): string => {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const meses = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
  ];
  return `${dias[d.getDay()]} ${d.getDate()} de ${meses[d.getMonth()]}`;
};

export default function AsistenciaScreen() {
  const { theme } = useTheme();
  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState('');
  const [userEco, setUserEco] = useState('');
  const [userIsAdmin, setUserIsAdmin] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [asistencias, setAsistencias] = useState<AsistenciaRow[]>([]);

  // Modal Admin para registrar asistencia de cualquier ECO
  const [adminAddModal, setAdminAddModal] = useState(false);
  const [adminEco, setAdminEco] = useState('');
  const [adminOpNombre, setAdminOpNombre] = useState('');
  const [adminTrabaja, setAdminTrabaja] = useState(true);

  const tomorrowISO = useMemo(() => getMexicoDateISO(1), []);

  const loadData = useCallback(
    async (isPull = false) => {
      if (isPull) setRefreshing(true);
      else setLoading(true);

      try {
        const [id, name, eco, adminFlag] = await Promise.all([
          AsyncStorage.getItem('f1_user_id'),
          AsyncStorage.getItem('f1_user_name'),
          AsyncStorage.getItem('f1_user_eco'),
          isAdmin(),
        ]);

        setUserId(id || '');
        setUserName(name || 'Operador');
        setUserEco((eco || '').trim());
        setUserIsAdmin(adminFlag);

        const { data, error } = await supabase
          .from('f1_asistencias')
          .select('*')
          .eq('fecha_operacion', tomorrowISO)
          .order('updated_at', { ascending: false });

        if (!error && data) {
          setAsistencias(data as AsistenciaRow[]);
        }
      } catch (e) {
        console.error('Error cargando asistencia:', e);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [tomorrowISO]
  );

  useEffect(() => {
    loadData(false);

    const ch = supabase
      .channel('f1-asistencia-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'f1_asistencias' }, () => {
        loadData(false);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
  }, [loadData]);

  const myAsistencia = useMemo(() => {
    if (!userEco || userEco === 'ADMIN') return null;
    return asistencias.find((a) => a.eco.trim() === userEco.trim()) || null;
  }, [asistencias, userEco]);

  const handleSaveAsistencia = async (
    targetEco: string,
    trabaja: boolean,
    opNombre?: string,
    opId?: string | null
  ) => {
    const cleanEco = targetEco.trim();
    if (!cleanEco || cleanEco === 'ADMIN') {
      Alert.alert('Unidad requerida', 'No tienes una unidad ECO asignada. Contacta a Recursos Humanos.');
      return false;
    }

    setSaving(true);
    try {
      const payload = {
        fecha_operacion: tomorrowISO,
        eco: cleanEco,
        operador_id: opId !== undefined ? opId : userId || null,
        operador_nombre: (opNombre ?? userName).trim(),
        trabaja,
        motivo: '',
        registrado_por: userName,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('f1_asistencias')
        .upsert(payload, { onConflict: 'fecha_operacion,eco' });

      if (error) {
        Alert.alert('Error al guardar', error.message);
        return false;
      }

      await loadData(false);
      return true;
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'No se pudo registrar la asistencia.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleOperatorAnswer = async (trabaja: boolean) => {
    const ok = await handleSaveAsistencia(userEco, trabaja);
    if (ok) {
      Alert.alert(
        trabaja ? 'Asistencia Confirmada' : 'Aviso Registrado',
        trabaja
          ? `Confirmado: la unidad ECO ${userEco} SÍ trabaja mañana.`
          : `Registrado: la unidad ECO ${userEco} NO trabaja mañana.`
      );
    }
  };

  const handleAdminSave = async () => {
    if (!adminEco.trim()) {
      Alert.alert('Falta ECO', 'Ingresa el número ECO de la unidad.');
      return;
    }
    const ok = await handleSaveAsistencia(
      adminEco,
      adminTrabaja,
      adminOpNombre || `ECO ${adminEco.trim()}`,
      null
    );
    if (ok) {
      setAdminAddModal(false);
      setAdminEco('');
      setAdminOpNombre('');
      setAdminTrabaja(true);
    }
  };

  const handleAdminDelete = (item: AsistenciaRow) => {
    Alert.alert('Eliminar registro', `¿Quitar la respuesta de ECO ${item.eco}?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('f1_asistencias').delete().eq('id', item.id);
          loadData(false);
        },
      },
    ]);
  };

  const stats = useMemo(() => {
    const trabajan = asistencias.filter((a) => a.trabaja).length;
    const noTrabajan = asistencias.filter((a) => !a.trabaja).length;
    return { trabajan, noTrabajan };
  }, [asistencias]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
        <View style={{ flex: 1 }}>
          <View style={styles.titleRow}>
            <Text style={[styles.headerTitle, { color: theme.text }]}>Asistencia</Text>
            {userIsAdmin && (
              <View style={[styles.adminChip, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                <Shield size={11} color={theme.text} />
                <Text style={[styles.adminChipText, { color: theme.text }]}>ADMIN</Text>
              </View>
            )}
          </View>
          <View style={styles.dateRow}>
            <Calendar size={13} color={theme.textMuted} />
            <Text style={[styles.headerSubtitle, { color: theme.textMuted }]}>
              Mañana · {formatReadableDate(tomorrowISO)}
            </Text>
          </View>
        </View>

        {!userIsAdmin && !!userEco && (
          <View style={[styles.ecoPill, { backgroundColor: theme.background, borderColor: theme.border }]}>
            <Truck size={14} color={theme.textMuted} />
            <Text style={[styles.ecoPillText, { color: theme.text }]}>ECO {userEco}</Text>
          </View>
        )}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.centerText, { color: theme.textMuted }]}>Cargando...</Text>
        </View>
      ) : !userIsAdmin ? (
        /* ================= VISTA OPERADOR (ÚNICA PREGUNTA) ================= */
        <ScrollView
          contentContainerStyle={styles.operatorScroll}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadData(true)}
              tintColor={theme.primary}
            />
          }
        >
          <View style={[styles.questionCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.questionDate, { color: theme.textMuted }]}>
              {formatReadableDate(tomorrowISO).toUpperCase()}
            </Text>
            <Text style={[styles.questionTitle, { color: theme.text }]}>
              ¿Se trabaja mañana?
            </Text>
            <Text style={[styles.questionSub, { color: theme.textMuted }]}>
              {userEco ? `Unidad ECO ${userEco}` : 'Confirma tu disponibilidad para mañana'}
            </Text>

            {myAsistencia && (
              <View
                style={[
                  styles.statusBox,
                  {
                    backgroundColor: myAsistencia.trabaja ? theme.okBg : theme.dangerBg,
                    borderColor: myAsistencia.trabaja ? theme.okBorder : theme.dangerBorder,
                  },
                ]}
              >
                {myAsistencia.trabaja ? (
                  <CheckCircle2 size={22} color={theme.okText} />
                ) : (
                  <XCircle size={22} color={theme.dangerText} />
                )}
                <Text
                  style={[
                    styles.statusText,
                    { color: myAsistencia.trabaja ? theme.okText : theme.dangerText },
                  ]}
                >
                  {myAsistencia.trabaja ? 'Confirmado: Sí trabaja mañana' : 'Confirmado: No trabaja mañana'}
                </Text>
              </View>
            )}

            <View style={styles.btnRow}>
              <TouchableOpacity
                style={[
                  styles.choiceBtn,
                  {
                    backgroundColor: myAsistencia?.trabaja === true ? theme.primary : theme.background,
                    borderColor: myAsistencia?.trabaja === true ? theme.primary : theme.border,
                  },
                ]}
                onPress={() => handleOperatorAnswer(true)}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator
                    size="small"
                    color={myAsistencia?.trabaja === true ? theme.primaryText : theme.text}
                  />
                ) : (
                  <>
                    <CheckCircle2
                      size={20}
                      color={myAsistencia?.trabaja === true ? theme.primaryText : theme.okText}
                    />
                    <Text
                      style={[
                        styles.choiceBtnText,
                        { color: myAsistencia?.trabaja === true ? theme.primaryText : theme.text },
                      ]}
                    >
                      Sí
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.choiceBtn,
                  {
                    backgroundColor: myAsistencia?.trabaja === false ? theme.dangerBg : theme.background,
                    borderColor: myAsistencia?.trabaja === false ? theme.dangerBorder : theme.border,
                  },
                ]}
                onPress={() => handleOperatorAnswer(false)}
                disabled={saving}
              >
                <XCircle size={20} color={theme.dangerText} />
                <Text
                  style={[
                    styles.choiceBtnText,
                    { color: myAsistencia?.trabaja === false ? theme.dangerText : theme.text },
                  ]}
                >
                  No
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      ) : (
        /* ================= VISTA ADMIN (NIVEL 9 Y 10) ================= */
        <ScrollView
          contentContainerStyle={styles.adminScroll}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadData(true)}
              tintColor={theme.primary}
            />
          }
        >
          <View style={styles.kpiRow}>
            <View style={[styles.kpiCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.kpiNumber, { color: theme.okText }]}>{stats.trabajan}</Text>
              <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>Sí Trabajan</Text>
            </View>
            <View style={[styles.kpiCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.kpiNumber, { color: theme.dangerText }]}>{stats.noTrabajan}</Text>
              <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>No Trabajan</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.adminAddBtn, { backgroundColor: theme.primary }]}
            onPress={() => setAdminAddModal(true)}
          >
            <Plus size={17} color={theme.primaryText} />
            <Text style={[styles.adminAddBtnText, { color: theme.primaryText }]}>
              Registrar Unidad
            </Text>
          </TouchableOpacity>

          <View style={[styles.listCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Confirmaciones ({asistencias.length})
            </Text>
            {asistencias.length === 0 ? (
              <Text style={[styles.emptySmall, { color: theme.textSubtle }]}>
                Aún no hay respuestas registradas para mañana.
              </Text>
            ) : (
              asistencias.map((item) => (
                <View key={item.id} style={[styles.listItem, { borderTopColor: theme.border }]}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.listItemTop}>
                      <Text style={[styles.listEco, { color: theme.text }]}>ECO {item.eco}</Text>
                      <View
                        style={[
                          styles.badgePill,
                          {
                            backgroundColor: item.trabaja ? theme.okBg : theme.dangerBg,
                            borderColor: item.trabaja ? theme.okBorder : theme.dangerBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.badgeText,
                            { color: item.trabaja ? theme.okText : theme.dangerText },
                          ]}
                        >
                          {item.trabaja ? 'SÍ TRABAJA' : 'NO TRABAJA'}
                        </Text>
                      </View>
                    </View>
                    {!!item.operador_nombre && (
                      <Text style={[styles.listSub, { color: theme.textMuted }]}>
                        {item.operador_nombre}
                      </Text>
                    )}
                  </View>

                  <TouchableOpacity
                    style={[styles.iconBtn, { backgroundColor: theme.background, borderColor: theme.border }]}
                    onPress={() =>
                      handleSaveAsistencia(
                        item.eco,
                        !item.trabaja,
                        item.operador_nombre,
                        item.operador_id
                      )
                    }
                  >
                    {item.trabaja ? (
                      <XCircle size={17} color={theme.dangerText} />
                    ) : (
                      <CheckCircle2 size={17} color={theme.okText} />
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.iconBtn, { backgroundColor: theme.background, borderColor: theme.border }]}
                    onPress={() => handleAdminDelete(item)}
                  >
                    <Trash2 size={16} color={theme.textSubtle} />
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>
        </ScrollView>
      )}

      {/* Modal Admin: Registrar Asistencia */}
      <Modal
        visible={adminAddModal}
        transparent
        animationType="fade"
        onRequestClose={() => setAdminAddModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Registrar Asistencia</Text>
              <TouchableOpacity onPress={() => setAdminAddModal(false)}>
                <X size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalLabel, { color: theme.textMuted }]}>ECO de Unidad</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.text }]}
              placeholder="Ej. 2159"
              placeholderTextColor={theme.placeholder}
              keyboardType="number-pad"
              value={adminEco}
              onChangeText={setAdminEco}
            />

            <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Operador (opcional)</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.text }]}
              placeholder="Nombre del operador"
              placeholderTextColor={theme.placeholder}
              value={adminOpNombre}
              onChangeText={setAdminOpNombre}
            />

            <Text style={[styles.modalLabel, { color: theme.textMuted }]}>¿Trabaja mañana?</Text>
            <View style={styles.btnRow}>
              <TouchableOpacity
                style={[
                  styles.smallToggleBtn,
                  {
                    backgroundColor: adminTrabaja ? theme.okBg : theme.inputBg,
                    borderColor: adminTrabaja ? theme.okBorder : theme.inputBorder,
                  },
                ]}
                onPress={() => setAdminTrabaja(true)}
              >
                <Text style={[styles.smallToggleText, { color: adminTrabaja ? theme.okText : theme.textMuted }]}>
                  Sí
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.smallToggleBtn,
                  {
                    backgroundColor: !adminTrabaja ? theme.dangerBg : theme.inputBg,
                    borderColor: !adminTrabaja ? theme.dangerBorder : theme.inputBorder,
                  },
                ]}
                onPress={() => setAdminTrabaja(false)}
              >
                <Text style={[styles.smallToggleText, { color: !adminTrabaja ? theme.dangerText : theme.textMuted }]}>
                  No
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtnCancel, { backgroundColor: theme.background, borderColor: theme.border }]}
                onPress={() => setAdminAddModal(false)}
              >
                <Text style={[styles.modalBtnCancelText, { color: theme.textMuted }]}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtnSave, { backgroundColor: theme.primary }]}
                onPress={handleAdminSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color={theme.primaryText} />
                ) : (
                  <Text style={[styles.modalBtnSaveText, { color: theme.primaryText }]}>Guardar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { fontSize: 22, fontWeight: '800' },
  adminChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  adminChipText: { fontSize: 10, fontWeight: '800' },
  dateRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  headerSubtitle: { fontSize: 13, fontWeight: '600', marginLeft: 6 },
  ecoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  ecoPillText: { fontSize: 13, fontWeight: '800' },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  centerText: { fontSize: 14 },
  operatorScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  questionCard: {
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    alignItems: 'center',
  },
  questionDate: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  questionTitle: {
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
  },
  questionSub: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 22,
  },
  statusBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 18,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '800',
  },
  btnRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 12,
  },
  choiceBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  choiceBtnText: {
    fontSize: 17,
    fontWeight: '800',
  },
  adminScroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  kpiRow: { flexDirection: 'row', gap: 12 },
  kpiCard: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
  },
  kpiNumber: { fontSize: 26, fontWeight: '900' },
  kpiLabel: { fontSize: 12.5, fontWeight: '700', marginTop: 2 },
  adminAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  adminAddBtnText: { fontSize: 14.5, fontWeight: '800' },
  listCard: { borderRadius: 14, padding: 16, borderWidth: 1 },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginBottom: 10 },
  emptySmall: { fontSize: 13.5, textAlign: 'center', paddingVertical: 14 },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
    borderTopWidth: 1,
  },
  listItemTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  listEco: { fontSize: 15, fontWeight: '900' },
  listSub: { fontSize: 12.5, marginTop: 2 },
  badgePill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, borderWidth: 1 },
  badgeText: { fontSize: 10, fontWeight: '800' },
  iconBtn: { padding: 8, borderRadius: 8, borderWidth: 1 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  modalCard: { borderRadius: 14, padding: 20, borderWidth: 1 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  modalLabel: { fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  modalInput: { borderWidth: 1, borderRadius: 10, fontSize: 14.5, paddingHorizontal: 12, paddingVertical: 10 },
  smallToggleBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  smallToggleText: { fontWeight: '800', fontSize: 14 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 18 },
  modalBtnCancel: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  modalBtnCancelText: { fontWeight: '700', fontSize: 14 },
  modalBtnSave: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  modalBtnSaveText: { fontWeight: '800', fontSize: 14 },
});
