import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  Modal,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  RefreshCw,
  Search,
  Clock,
  Shield,
  Calendar,
  Pencil,
  X,
  Check,
  Bus,
} from 'lucide-react-native';
import { supabase } from '../../lib/supabase';
import { isAdmin } from '../../lib/permissions';
import { useTheme } from '../../src/theme/ThemeContext';

interface TurnRow {
  id: string;
  no: number;
  frec: string;
  horario: string;
  eco: string;
  ruta?: 'MEX' | 'REY' | string;
  highlightColor?: string | null;
}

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

interface RolRecord {
  id: string;
  fecha: string;
  creado_por: string;
  created_at: string;
  plantillaName: string;
  turns: TurnRow[];
  guardias: GuardiaItem[];
  especiales: EspecialItem[];
}

const normalizeEco = (val?: string | number | null) =>
  String(val ?? '')
    .trim()
    .replace(/^0+(?=\d)/, '');

const formatRolTargetDate = (fechaIso?: string) => {
  if (!fechaIso) return 'Rol vigente';
  const clean = String(fechaIso).slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return clean;
  const baseDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(baseDate.getTime())) return clean;
  const nextDate = new Date(baseDate);
  nextDate.setDate(nextDate.getDate() + 1);

  const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const meses = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
  ];
  return `${dias[nextDate.getDay()]} ${nextDate.getDate()} de ${meses[nextDate.getMonth()]}`;
};

export default function RolDelDiaScreen() {
  const { theme } = useTheme();
  const [userEco, setUserEco] = useState('');
  const [userIsAdmin, setUserIsAdmin] = useState(false);

  const [rol, setRol] = useState<RolRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchEco, setSearchEco] = useState('');

  // Modal edición rápida para Admin (Nivel 9 y 10)
  const [editingRow, setEditingRow] = useState<TurnRow | null>(null);
  const [editEco, setEditEco] = useState('');
  const [editHorario, setEditHorario] = useState('');
  const [editFrec, setEditFrec] = useState('');
  const [editRuta, setEditRuta] = useState<'MEX' | 'REY'>('MEX');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadUser = useCallback(async () => {
    const [eco, adminFlag] = await Promise.all([
      AsyncStorage.getItem('f1_user_eco'),
      isAdmin(),
    ]);
    setUserEco(eco || '');
    setUserIsAdmin(adminFlag);
  }, []);

  const fetchLatestRol = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);

    try {
      const { data, error } = await supabase
        .from('roles_del_dia')
        .select('id, fecha, rows, creado_por, created_at, plantilla_base_id, plantillas_predeterminadas(name)')
        .not('creado_por', 'ilike', '[OTP]%')
        .order('fecha', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.error('Error cargando rol del día:', error.message);
        setRol(null);
      } else if (data) {
        const rawRows = Array.isArray(data.rows) ? data.rows : [];
        const meta = rawRows.find((r: any) => r && r.__rolMeta);
        const turns: TurnRow[] = rawRows
          .filter((r: any) => r && !r.__rolMeta)
          .map((r: any, idx: number) => ({
            id: String(r.id || `row-${idx}`),
            no: Number(r.no ?? idx + 1),
            frec: String(r.frec ?? ''),
            horario: String(r.horario ?? ''),
            eco: String(r.eco ?? ''),
            ruta: r.ruta === 'REY' ? 'REY' : 'MEX',
            highlightColor: r.highlightColor || null,
          }));

        const guardias: GuardiaItem[] = Array.isArray(meta?.guardias) ? meta.guardias : [];
        const especiales: EspecialItem[] = Array.isArray(meta?.especiales) ? meta.especiales : [];
        const plantillaObj: any = (data as any).plantillas_predeterminadas;
        const plantillaName = Array.isArray(plantillaObj)
          ? plantillaObj[0]?.name || 'Rol Oficial'
          : plantillaObj?.name || 'Rol Oficial';

        setRol({
          id: data.id,
          fecha: data.fecha,
          creado_por: data.creado_por || '',
          created_at: data.created_at,
          plantillaName,
          turns,
          guardias,
          especiales,
        });
      } else {
        setRol(null);
      }
    } catch (e) {
      console.error('Excepción cargando rol:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
    fetchLatestRol(false);

    const channel = supabase
      .channel('f1-roles-del-dia-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roles_del_dia' }, () => {
        fetchLatestRol(false);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadUser, fetchLatestRol]);

  const myEcoNorm = useMemo(
    () => (userIsAdmin || !userEco || userEco === 'ADMIN' ? '' : normalizeEco(userEco)),
    [userEco, userIsAdmin]
  );

  const myAssignment = useMemo(() => {
    if (!rol || !myEcoNorm) return null;
    const foundTurn = rol.turns.find((t) => normalizeEco(t.eco) === myEcoNorm);
    if (foundTurn) return { kind: 'turn' as const, item: foundTurn };
    const foundGuardiaIdx = rol.guardias.findIndex((g) => normalizeEco(g.eco) === myEcoNorm);
    if (foundGuardiaIdx >= 0) {
      return { kind: 'guardia' as const, item: rol.guardias[foundGuardiaIdx], index: foundGuardiaIdx + 1 };
    }
    const foundEspecial = rol.especiales.find((e) => normalizeEco(e.eco) === myEcoNorm);
    if (foundEspecial) return { kind: 'especial' as const, item: foundEspecial };
    return { kind: 'none' as const };
  }, [rol, myEcoNorm]);

  const filteredTurns = useMemo(() => {
    if (!rol) return [];
    const q = searchEco.trim().toLowerCase();
    if (!q) return rol.turns;
    return rol.turns.filter(
      (t) =>
        String(t.eco || '').toLowerCase().includes(q) ||
        String(t.horario || '').toLowerCase().includes(q) ||
        String(t.no || '').includes(q)
    );
  }, [rol, searchEco]);

  const openAdminEdit = (row: TurnRow) => {
    if (!userIsAdmin) return;
    setEditingRow(row);
    setEditEco(row.eco || '');
    setEditHorario(row.horario || '');
    setEditFrec(row.frec || '');
    setEditRuta(row.ruta === 'REY' ? 'REY' : 'MEX');
  };

  const handleSaveAdminEdit = async () => {
    if (!rol || !editingRow) return;
    setSavingEdit(true);
    try {
      const updatedTurns = rol.turns.map((t) =>
        t.id === editingRow.id
          ? {
              ...t,
              eco: editEco.trim(),
              horario: editHorario.trim(),
              frec: editFrec.trim(),
              ruta: editRuta,
            }
          : t
      );

      const rowsToSave: any[] =
        rol.guardias.length > 0 || rol.especiales.length > 0
          ? [...updatedTurns, { __rolMeta: true, guardias: rol.guardias, especiales: rol.especiales }]
          : updatedTurns;

      const { error } = await supabase
        .from('roles_del_dia')
        .update({ rows: rowsToSave })
        .eq('id', rol.id);

      if (error) {
        Alert.alert('Error al guardar', error.message);
      } else {
        setRol({ ...rol, turns: updatedTurns });
        setEditingRow(null);
      }
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'No se pudo actualizar el turno.');
    } finally {
      setSavingEdit(false);
    }
  };

  const renderRutaBadge = (ruta?: string, large = false) => {
    const isRey = ruta === 'REY';
    return (
      <View
        style={[
          large ? styles.rutaPillLarge : styles.rutaPill,
          {
            backgroundColor: isRey ? theme.reyBg : theme.mexBg,
            borderColor: isRey ? theme.reyBorder : theme.mexBorder,
          },
        ]}
      >
        <Text
          style={[
            large ? styles.rutaPillLargeText : styles.rutaPillText,
            { color: isRey ? theme.reyText : theme.mexText },
          ]}
        >
          {isRey ? 'REY' : 'MEX'}
        </Text>
      </View>
    );
  };

  const renderFooterBlocks = () => {
    if (!rol) return null;
    const hasGuardias = rol.guardias.length > 0;
    const hasEspeciales = rol.especiales.length > 0;
    if (!hasGuardias && !hasEspeciales) return <View style={{ height: 24 }} />;

    return (
      <View style={styles.extraBlocks}>
        {hasGuardias && (
          <View style={[styles.extraCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.extraHeader, { backgroundColor: theme.surfaceAlt, borderBottomColor: theme.border }]}>
              <Text style={[styles.extraHeaderTitle, { color: theme.text }]}>GUARDIAS</Text>
              <Text style={[styles.extraHeaderCount, { color: theme.textMuted }]}>{rol.guardias.length}</Text>
            </View>
            {rol.guardias.map((g, idx) => {
              const isMine = Boolean(myEcoNorm && normalizeEco(g.eco) === myEcoNorm);
              return (
                <View
                  key={g.id || `g-${idx}`}
                  style={[
                    styles.extraRow,
                    { borderTopColor: theme.border },
                    isMine && { backgroundColor: theme.mineRowBg },
                  ]}
                >
                  <Text style={[styles.extraIdx, { color: theme.textMuted }]}>G{idx + 1}</Text>
                  <Text style={[styles.extraEco, { color: theme.text }]}>ECO {g.eco}</Text>
                  {renderRutaBadge(g.ruta)}
                  {!!g.nota && (
                    <Text style={[styles.extraNota, { color: theme.textMuted }]} numberOfLines={2}>
                      {g.nota}
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {hasEspeciales && (
          <View style={[styles.extraCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.extraHeader, { backgroundColor: theme.surfaceAlt, borderBottomColor: theme.border }]}>
              <Text style={[styles.extraHeaderTitle, { color: theme.text }]}>HORARIOS ESPECIALES</Text>
              <Text style={[styles.extraHeaderCount, { color: theme.textMuted }]}>{rol.especiales.length}</Text>
            </View>
            {rol.especiales.map((esp, idx) => {
              const isMine = Boolean(myEcoNorm && normalizeEco(esp.eco) === myEcoNorm);
              return (
                <View
                  key={esp.id || `e-${idx}`}
                  style={[
                    styles.extraRow,
                    { borderTopColor: theme.border },
                    isMine && { backgroundColor: theme.mineRowBg },
                  ]}
                >
                  <Text style={[styles.extraHora, { color: theme.text }]}>{esp.horario || '--:--'}</Text>
                  <Text style={[styles.extraEco, { color: theme.text }]}>ECO {esp.eco}</Text>
                  {renderRutaBadge(esp.ruta)}
                  {!!esp.nota && (
                    <Text style={[styles.extraNota, { color: theme.textMuted }]} numberOfLines={2}>
                      {esp.nota}
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
        <View style={{ flex: 1 }}>
          <View style={styles.titleRow}>
            <Text style={[styles.headerTitle, { color: theme.text }]}>Rol del Día</Text>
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
              {rol ? formatRolTargetDate(rol.fecha) : 'Sin rol cargado'}
            </Text>
            {!!rol?.plantillaName && (
              <Text style={[styles.plantillaBadge, { color: theme.textSubtle }]}>
                {' '}· {rol.plantillaName}
              </Text>
            )}
          </View>
        </View>

        <TouchableOpacity
          style={[styles.refreshBtn, { backgroundColor: theme.background, borderColor: theme.border }]}
          onPress={() => fetchLatestRol(true)}
          disabled={refreshing}
        >
          <RefreshCw size={17} color={theme.textMuted} />
        </TouchableOpacity>
      </View>

      {/* Banner de turno personal */}
      {!userIsAdmin && !!myEcoNorm && rol && (
        <View style={styles.myBannerWrap}>
          {myAssignment?.kind === 'turn' && (
            <View style={[styles.myBanner, { backgroundColor: theme.surface, borderColor: theme.mineBorder }]}>
              <View style={styles.myBannerLeft}>
                <Text style={[styles.myBannerLabel, { color: theme.textMuted }]}>
                  TU TURNO · ECO {myEcoNorm}
                </Text>
                <Text style={[styles.myBannerMain, { color: theme.text }]}>
                  Turno #{myAssignment.item.no} · {myAssignment.item.horario || '--:--'}
                </Text>
              </View>
              {renderRutaBadge(myAssignment.item.ruta, true)}
            </View>
          )}

          {myAssignment?.kind === 'guardia' && (
            <View style={[styles.myBanner, { backgroundColor: theme.surface, borderColor: theme.mineBorder }]}>
              <View style={styles.myBannerLeft}>
                <Text style={[styles.myBannerLabel, { color: theme.textMuted }]}>
                  ESTÁS DE GUARDIA · ECO {myEcoNorm}
                </Text>
                <Text style={[styles.myBannerMain, { color: theme.text }]}>
                  Guardia G{myAssignment.index} {myAssignment.item.nota ? `· ${myAssignment.item.nota}` : ''}
                </Text>
              </View>
              {renderRutaBadge(myAssignment.item.ruta, true)}
            </View>
          )}

          {myAssignment?.kind === 'especial' && (
            <View style={[styles.myBanner, { backgroundColor: theme.surface, borderColor: theme.mineBorder }]}>
              <View style={styles.myBannerLeft}>
                <Text style={[styles.myBannerLabel, { color: theme.textMuted }]}>
                  HORARIO ESPECIAL · ECO {myEcoNorm}
                </Text>
                <Text style={[styles.myBannerMain, { color: theme.text }]}>
                  {myAssignment.item.horario || '--:--'}{' '}
                  {myAssignment.item.nota ? `· ${myAssignment.item.nota}` : ''}
                </Text>
              </View>
              {renderRutaBadge(myAssignment.item.ruta, true)}
            </View>
          )}

          {myAssignment?.kind === 'none' && (
            <View style={[styles.myBanner, { backgroundColor: theme.surface, borderColor: theme.border, justifyContent: 'flex-start', gap: 10 }]}>
              <Bus size={17} color={theme.textSubtle} />
              <Text style={[styles.myBannerNeutralText, { color: theme.textMuted }]}>
                Tu unidad (ECO {myEcoNorm}) no aparece asignada en este rol.
              </Text>
            </View>
          )}
        </View>
      )}

      {/* Buscador rápido */}
      <View style={styles.searchBarWrap}>
        <View style={[styles.searchBar, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Search size={16} color={theme.textSubtle} />
          <TextInput
            style={[styles.searchInput, { color: theme.text }]}
            placeholder="Buscar ECO, turno u horario..."
            placeholderTextColor={theme.placeholder}
            value={searchEco}
            onChangeText={setSearchEco}
            returnKeyType="search"
          />
          {!!searchEco && (
            <TouchableOpacity onPress={() => setSearchEco('')}>
              <X size={16} color={theme.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        {userIsAdmin && (
          <Text style={[styles.adminHint, { color: theme.textSubtle }]}>
            Toca cualquier turno para editarlo
          </Text>
        )}
      </View>

      {/* Encabezado de tabla */}
      <View style={[styles.tableHeader, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.th, { width: 38, color: theme.textMuted }]}>NO.</Text>
        <Text style={[styles.th, { width: 52, color: theme.textMuted }]}>FREC</Text>
        <Text style={[styles.th, { flex: 1, color: theme.textMuted }]}>HORARIO</Text>
        <Text style={[styles.th, { flex: 1, color: theme.text }]}>ECO</Text>
        <Text style={[styles.th, { width: 56, color: theme.textMuted }]}>RUTA</Text>
        {userIsAdmin && <View style={{ width: 22 }} />}
      </View>

      {/* Lista de turnos */}
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.centerText, { color: theme.textMuted }]}>Cargando rol más reciente...</Text>
        </View>
      ) : !rol || rol.turns.length === 0 ? (
        <View style={styles.centerBox}>
          <Clock size={40} color={theme.textSubtle} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>Sin Rol Publicado</Text>
          <Text style={[styles.centerText, { color: theme.textMuted }]}>
            Cuando Despacho publique el siguiente rol del día aparecerá aquí automáticamente.
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredTurns}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchLatestRol(true)}
              tintColor={theme.primary}
            />
          }
          contentContainerStyle={{ paddingBottom: 28 }}
          ListFooterComponent={renderFooterBlocks}
          renderItem={({ item, index }) => {
            const isMine = Boolean(myEcoNorm && normalizeEco(item.eco) === myEcoNorm);
            const rowBg = isMine
              ? theme.mineRowBg
              : index % 2 === 0
              ? theme.background
              : theme.surface;

            return (
              <TouchableOpacity
                activeOpacity={userIsAdmin ? 0.7 : 1}
                onPress={() => userIsAdmin && openAdminEdit(item)}
                style={[
                  styles.row,
                  { backgroundColor: rowBg, borderBottomColor: theme.border },
                  isMine && { borderLeftWidth: 3, borderLeftColor: theme.mineBorder },
                ]}
              >
                <Text style={[styles.cellNo, { width: 38, color: theme.textSubtle }]}>{item.no}</Text>
                <Text style={[styles.cellFrec, { width: 52, color: theme.textMuted }]}>
                  {item.frec || '-'}
                </Text>
                <Text style={[styles.cellHora, { flex: 1, color: theme.text }]}>
                  {item.horario || '--:--'}
                </Text>
                <Text
                  style={[
                    styles.cellEco,
                    { flex: 1, color: item.eco ? theme.text : theme.textSubtle },
                    !item.eco && { fontWeight: '500' },
                  ]}
                >
                  {item.eco || '---'}
                </Text>
                <View style={{ width: 56, alignItems: 'center' }}>
                  {renderRutaBadge(item.ruta)}
                </View>
                {userIsAdmin && (
                  <View style={{ width: 22, alignItems: 'center' }}>
                    <Pencil size={13} color={theme.textSubtle} />
                  </View>
                )}
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Modal edición rápida para Admin */}
      <Modal
        visible={Boolean(editingRow)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingRow(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                Editar Turno #{editingRow?.no}
              </Text>
              <TouchableOpacity onPress={() => setEditingRow(null)}>
                <X size={20} color={theme.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalFieldRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Frecuencia</Text>
                <TextInput
                  style={[styles.modalInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.text }]}
                  value={editFrec}
                  onChangeText={setEditFrec}
                  placeholder="Ej. 15"
                  placeholderTextColor={theme.placeholder}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Horario</Text>
                <TextInput
                  style={[styles.modalInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.text }]}
                  value={editHorario}
                  onChangeText={setEditHorario}
                  placeholder="06:00"
                  placeholderTextColor={theme.placeholder}
                />
              </View>
            </View>

            <Text style={[styles.modalLabel, { color: theme.textMuted }]}>ECO de Unidad</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.text }]}
              value={editEco}
              onChangeText={setEditEco}
              placeholder="Ej. 2159"
              placeholderTextColor={theme.placeholder}
              keyboardType="number-pad"
            />

            <Text style={[styles.modalLabel, { color: theme.textMuted }]}>Ruta</Text>
            <View style={styles.rutaSelectorRow}>
              {(['MEX', 'REY'] as const).map((r) => {
                const active = editRuta === r;
                const bg = active ? (r === 'REY' ? theme.reyBg : theme.mexBg) : theme.inputBg;
                const border = active ? (r === 'REY' ? theme.reyBorder : theme.mexBorder) : theme.inputBorder;
                const color = active ? (r === 'REY' ? theme.reyText : theme.mexText) : theme.textMuted;
                return (
                  <TouchableOpacity
                    key={r}
                    style={[styles.rutaSelectBtn, { backgroundColor: bg, borderColor: border }]}
                    onPress={() => setEditRuta(r)}
                  >
                    <Text style={[styles.rutaSelectText, { color }]}>{r}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtnCancel, { backgroundColor: theme.background, borderColor: theme.border }]}
                onPress={() => setEditingRow(null)}
                disabled={savingEdit}
              >
                <Text style={[styles.modalBtnCancelText, { color: theme.textMuted }]}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtnSave, { backgroundColor: theme.primary }]}
                onPress={handleSaveAdminEdit}
                disabled={savingEdit}
              >
                {savingEdit ? (
                  <ActivityIndicator size="small" color={theme.primaryText} />
                ) : (
                  <>
                    <Check size={16} color={theme.primaryText} />
                    <Text style={[styles.modalBtnSaveText, { color: theme.primaryText }]}>Guardar</Text>
                  </>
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
  adminChipText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  dateRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, flexWrap: 'wrap' },
  headerSubtitle: { fontSize: 13, fontWeight: '600', marginLeft: 6 },
  plantillaBadge: { fontSize: 12, fontWeight: '500' },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  myBannerWrap: { paddingHorizontal: 14, paddingTop: 12 },
  myBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  myBannerLeft: { flex: 1, paddingRight: 10 },
  myBannerLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  myBannerMain: { fontSize: 17, fontWeight: '800', marginTop: 2 },
  myBannerNeutralText: { fontSize: 13, fontWeight: '600', flex: 1 },
  searchBarWrap: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 8 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 0 },
  adminHint: { fontSize: 11, marginTop: 5, textAlign: 'right' },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  th: { fontSize: 11, fontWeight: '800', textAlign: 'center', letterSpacing: 0.5 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  cellNo: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  cellFrec: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  cellHora: { fontSize: 15, fontWeight: '800', textAlign: 'center' },
  cellEco: { fontSize: 16, fontWeight: '900', textAlign: 'center' },
  rutaPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1 },
  rutaPillLarge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  rutaPillText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  rutaPillLargeText: { fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  extraBlocks: { paddingHorizontal: 14, paddingTop: 16, gap: 14 },
  extraCard: { borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  extraHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: 1,
  },
  extraHeaderTitle: { fontSize: 12, fontWeight: '800', letterSpacing: 0.7 },
  extraHeaderCount: { fontSize: 12, fontWeight: '700' },
  extraRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  extraIdx: { fontSize: 13, fontWeight: '800', width: 28 },
  extraHora: { fontSize: 14, fontWeight: '800', width: 50 },
  extraEco: { fontSize: 15, fontWeight: '800' },
  extraNota: { flex: 1, fontSize: 12, textAlign: 'right' },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 10 },
  emptyTitle: { fontSize: 18, fontWeight: '800', marginTop: 6 },
  centerText: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: 20 },
  modalCard: { borderRadius: 14, padding: 20, borderWidth: 1 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  modalFieldRow: { flexDirection: 'row', gap: 12 },
  modalLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6, marginTop: 10 },
  modalInput: { borderWidth: 1, borderRadius: 10, fontSize: 15, fontWeight: '700', paddingHorizontal: 12, paddingVertical: 10 },
  rutaSelectorRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  rutaSelectBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  rutaSelectText: { fontSize: 14, fontWeight: '800' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 20 },
  modalBtnCancel: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  modalBtnCancelText: { fontWeight: '700', fontSize: 14 },
  modalBtnSave: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  modalBtnSaveText: { fontWeight: '800', fontSize: 14 },
});
