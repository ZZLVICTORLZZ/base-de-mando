import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  useTheme,
  THEME_ORDER,
  THEME_METADATA,
  themes,
  ThemeType,
} from '../../src/theme/ThemeContext';
import { useOtpNotificationMonitor } from '../../src/services/OtpNotificationMonitor';
import { router } from 'expo-router';

const FONT_SCALE_PRESETS = [
  { label: '85%', value: 0.85 },
  { label: '100%', value: 1.0 },
  { label: '115%', value: 1.15 },
  { label: '130%', value: 1.3 },
  { label: '145%', value: 1.45 },
];

const MINUTES_BEFORE_PRESETS = [1, 2, 3, 5, 10, 15];
const VOLUME_PRESETS = [0, 25, 50, 75, 100];
const REPEAT_COUNT_PRESETS = [1, 2, 3, 5, 8];
const REPEAT_INTERVAL_PRESETS = [
  { label: '10s', seconds: 10 },
  { label: '15s', seconds: 15 },
  { label: '30s', seconds: 30 },
  { label: '1m', seconds: 60 },
  { label: '2m', seconds: 120 },
];

export default function PersonalizacionScreen() {
  const {
    theme,
    themeName,
    setThemeByName,
    fontScale,
    setFontScale,
    otpNotifConfig,
    updateOtpNotifConfig,
  } = useTheme();

  const {
    currentUser,
    userOtpTables,
    activeUserTable,
    requiresTableSelection,
    selectUserOtpTable,
    upcomingDepartures,
    lastScanTime,
    isTestingSequence,
    testSequenceProgress,
    refreshOtpSchedule,
    triggerSingleSoundTest,
    triggerTestNotificationSequence,
    stopTestSequence,
  } = useOtpNotificationMonitor();

  const [activeTab, setActiveTab] = useState<'apariencia' | 'alertas'>('apariencia');
  const styles = getStyles(theme);

  const formatIntervalLabel = (sec: number) => {
    if (sec < 60) return `${sec}s`;
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
  };

  return (
    <View style={styles.container}>
      {/* Selector minimalista superior */}
      <View style={styles.segmentWrap}>
        <TouchableOpacity
          activeOpacity={0.8}
          style={[
            styles.segmentBtn,
            activeTab === 'apariencia' && { backgroundColor: theme.primary },
          ]}
          onPress={() => setActiveTab('apariencia')}
        >
          <MaterialCommunityIcons
            name="palette-outline"
            size={16}
            color={activeTab === 'apariencia' ? theme.headerText : theme.textMuted}
          />
          <Text
            style={[
              styles.segmentText,
              activeTab === 'apariencia' && { color: theme.headerText },
            ]}
          >
            Apariencia
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          style={[
            styles.segmentBtn,
            activeTab === 'alertas' && { backgroundColor: theme.primary },
          ]}
          onPress={() => setActiveTab('alertas')}
        >
          <Feather
            name="bell"
            size={15}
            color={activeTab === 'alertas' ? theme.headerText : theme.textMuted}
          />
          <Text
            style={[
              styles.segmentText,
              activeTab === 'alertas' && { color: theme.headerText },
            ]}
          >
            Alertas OTP
          </Text>
          {requiresTableSelection && (
            <View style={styles.dotAlert} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'apariencia' ? (
          <>
            {/* CARD 1: TAMAÑO DE LETRA */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardTitleRow}>
                  <Feather name="type" size={16} color={theme.primary} />
                  <Text style={styles.cardTitle}>Tamaño de Letra</Text>
                </View>
                <View style={styles.stepperCompact}>
                  <TouchableOpacity
                    style={styles.iconCircleBtn}
                    onPress={() => setFontScale(fontScale - 0.05)}
                  >
                    <Feather name="minus" size={14} color={theme.text} />
                  </TouchableOpacity>
                  <Text style={styles.metricValue}>{Math.round(fontScale * 100)}%</Text>
                  <TouchableOpacity
                    style={styles.iconCircleBtn}
                    onPress={() => setFontScale(fontScale + 0.05)}
                  >
                    <Feather name="plus" size={14} color={theme.text} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.pillRow}>
                {FONT_SCALE_PRESETS.map((preset) => {
                  const active = Math.abs(fontScale - preset.value) < 0.03;
                  return (
                    <TouchableOpacity
                      key={preset.label}
                      style={[
                        styles.pill,
                        active && {
                          backgroundColor: theme.primary,
                          borderColor: theme.primary,
                        },
                      ]}
                      onPress={() => setFontScale(preset.value)}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          active && { color: theme.headerText },
                        ]}
                      >
                        {preset.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.previewRow}>
                <Text style={styles.previewCell}>#01</Text>
                <Text style={[styles.previewCell, { color: theme.primary }]}>14:30</Text>
                <Text style={styles.previewCell}>ECO 1320</Text>
                <Text style={[styles.previewCell, { color: '#10B981' }]}>MEX</Text>
                <Text style={styles.previewCell}>19 PAX</Text>
              </View>
            </View>

            {/* CARD 2: TEMA VISUAL */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardTitleRow}>
                  <MaterialCommunityIcons
                    name="palette-outline"
                    size={17}
                    color={theme.primary}
                  />
                  <Text style={styles.cardTitle}>Tema Visual</Text>
                </View>
                <Text style={styles.subtleTag}>
                  {THEME_METADATA[themeName]?.label || themeName}
                </Text>
              </View>

              <View style={styles.themeGrid}>
                {THEME_ORDER.map((tKey: ThemeType) => {
                  const tColors = themes[tKey];
                  const meta = THEME_METADATA[tKey];
                  const isSelected = themeName === tKey;
                  return (
                    <TouchableOpacity
                      key={tKey}
                      activeOpacity={0.85}
                      onPress={() => setThemeByName(tKey)}
                      style={[
                        styles.themeTile,
                        {
                          backgroundColor: tColors.surface,
                          borderColor: isSelected ? tColors.primary : tColors.border,
                          borderWidth: isSelected ? 2 : 1,
                        },
                      ]}
                    >
                      <View style={styles.themeTileTop}>
                        <View style={styles.swatchRow}>
                          <View
                            style={[
                              styles.swatchDot,
                              { backgroundColor: tColors.background, borderColor: tColors.border },
                            ]}
                          />
                          <View
                            style={[
                              styles.swatchDot,
                              { backgroundColor: tColors.primary, borderColor: tColors.border },
                            ]}
                          />
                          <View
                            style={[
                              styles.swatchDot,
                              { backgroundColor: tColors.inputBg, borderColor: tColors.inputBorder },
                            ]}
                          />
                        </View>
                        {isSelected ? (
                          <View style={[styles.checkDot, { backgroundColor: tColors.primary }]}>
                            <Feather name="check" size={10} color={tColors.headerText} />
                          </View>
                        ) : (
                          <Text style={{ fontSize: 9, fontWeight: '700', color: tColors.textMuted }}>
                            {tColors.isDark ? 'Oscuro' : 'Claro'}
                          </Text>
                        )}
                      </View>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: tColors.text,
                          fontWeight: '800',
                          fontSize: 12,
                          marginTop: 6,
                        }}
                      >
                        {meta.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </>
        ) : (
          <>
            {/* CARD 1: ESTADO Y TABLA OTP DEL USUARIO */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardTitleRow}>
                  <Feather name="bell" size={16} color={theme.primary} />
                  <Text style={styles.cardTitle}>Alertas de Salida</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <TouchableOpacity onPress={refreshOtpSchedule} style={styles.iconCircleBtn}>
                    <Feather name="refresh-cw" size={13} color={theme.primary} />
                  </TouchableOpacity>
                  <Switch
                    value={otpNotifConfig.enabled}
                    onValueChange={(val) => updateOtpNotifConfig({ enabled: val })}
                    trackColor={{ false: '#64748b', true: theme.primary }}
                    thumbColor="#ffffff"
                  />
                </View>
              </View>

              <Text style={styles.subLabel}>
                Tabla de {currentUser || 'tu usuario'} hoy:
              </Text>

              {userOtpTables.length === 0 ? (
                <View style={styles.infoBox}>
                  <Feather name="info" size={14} color={theme.textMuted} />
                  <Text style={styles.infoBoxText}>
                    Sin tablas OTP creadas hoy por {currentUser || 'tu cuenta'}.
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 6 }}>
                  {userOtpTables.map((tbl, idx) => {
                    const isSelected = activeUserTable?.id === tbl.id;
                    return (
                      <TouchableOpacity
                        key={tbl.id}
                        activeOpacity={0.8}
                        onPress={() => selectUserOtpTable(tbl.id)}
                        style={[
                          styles.tableRowItem,
                          {
                            borderColor: isSelected ? theme.primary : theme.border,
                            borderWidth: isSelected ? 1.8 : 1,
                          },
                        ]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.tableItemTitle} numberOfLines={1}>
                            {userOtpTables.length > 1 ? `#${idx + 1} · ` : ''}
                            {tbl.baseName} · {tbl.tipoRol}
                          </Text>
                          <Text style={styles.tableItemSub}>
                            {tbl.unitCount} turnos ({tbl.firstHorario} - {tbl.lastHorario})
                          </Text>
                        </View>
                        <Feather
                          name={isSelected ? 'check-circle' : 'circle'}
                          size={18}
                          color={isSelected ? theme.primary : theme.textMuted}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>

            {/* CARD 2: TIEMPO, VOLUMEN Y REPETICIONES */}
            <View style={styles.card}>
              {/* Anticipación */}
              <View style={styles.settingBlock}>
                <View style={styles.cardHeader}>
                  <Text style={styles.settingLabel}>Avisar antes de salida</Text>
                  <Text style={styles.metricValue}>{otpNotifConfig.minutesBefore} min</Text>
                </View>
                <View style={styles.pillRow}>
                  {MINUTES_BEFORE_PRESETS.map((m) => {
                    const active = otpNotifConfig.minutesBefore === m;
                    return (
                      <TouchableOpacity
                        key={m}
                        style={[
                          styles.pill,
                          active && { backgroundColor: theme.primary, borderColor: theme.primary },
                        ]}
                        onPress={() => updateOtpNotifConfig({ minutesBefore: m })}
                      >
                        <Text style={[styles.pillText, active && { color: theme.headerText }]}>
                          {m}m
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.divider} />

              {/* Volumen */}
              <View style={styles.settingBlock}>
                <View style={styles.cardHeader}>
                  <Text style={styles.settingLabel}>Volumen de alerta</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={styles.metricValue}>{otpNotifConfig.volume}%</Text>
                    <TouchableOpacity
                      style={[styles.miniActionBtn, { backgroundColor: theme.primary }]}
                      onPress={() => triggerSingleSoundTest(otpNotifConfig.volume)}
                    >
                      <Feather name="volume-2" size={12} color={theme.headerText} />
                      <Text style={[styles.miniActionText, { color: theme.headerText }]}>
                        Tono
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.volumeTrack}>
                  <View
                    style={[
                      styles.volumeFill,
                      {
                        width: `${otpNotifConfig.volume}%`,
                        backgroundColor: otpNotifConfig.volume === 0 ? '#64748b' : theme.primary,
                      },
                    ]}
                  />
                </View>
                <View style={styles.pillRow}>
                  {VOLUME_PRESETS.map((v) => {
                    const active = otpNotifConfig.volume === v;
                    return (
                      <TouchableOpacity
                        key={v}
                        style={[
                          styles.pill,
                          active && { backgroundColor: theme.primary, borderColor: theme.primary },
                        ]}
                        onPress={() => {
                          updateOtpNotifConfig({ volume: v });
                          triggerSingleSoundTest(v);
                        }}
                      >
                        <Text style={[styles.pillText, active && { color: theme.headerText }]}>
                          {v === 0 ? 'Mute' : `${v}%`}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.divider} />

              {/* Repeticiones y Frecuencia */}
              <View style={styles.settingBlock}>
                <View style={styles.cardHeader}>
                  <Text style={styles.settingLabel}>Repeticiones e intervalo</Text>
                  <Text style={styles.metricValue}>
                    {otpNotifConfig.repeatCount}x · {formatIntervalLabel(otpNotifConfig.repeatIntervalSeconds)}
                  </Text>
                </View>

                <View style={[styles.pillRow, { marginBottom: 6 }]}>
                  {REPEAT_COUNT_PRESETS.map((c) => {
                    const active = otpNotifConfig.repeatCount === c;
                    return (
                      <TouchableOpacity
                        key={c}
                        style={[
                          styles.pill,
                          active && { backgroundColor: theme.primary, borderColor: theme.primary },
                        ]}
                        onPress={() => updateOtpNotifConfig({ repeatCount: c })}
                      >
                        <Text style={[styles.pillText, active && { color: theme.headerText }]}>
                          {c}x
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <View style={styles.pillRow}>
                  {REPEAT_INTERVAL_PRESETS.map((item) => {
                    const active = otpNotifConfig.repeatIntervalSeconds === item.seconds;
                    return (
                      <TouchableOpacity
                        key={item.seconds}
                        style={[
                          styles.pill,
                          active && { backgroundColor: theme.primary, borderColor: theme.primary },
                        ]}
                        onPress={() =>
                          updateOtpNotifConfig({ repeatIntervalSeconds: item.seconds })
                        }
                      >
                        <Text style={[styles.pillText, active && { color: theme.headerText }]}>
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Botón de simulación */}
              <TouchableOpacity
                activeOpacity={0.85}
                style={[
                  styles.simBtn,
                  { backgroundColor: isTestingSequence ? '#EF4444' : theme.primary },
                ]}
                onPress={isTestingSequence ? stopTestSequence : triggerTestNotificationSequence}
              >
                <Feather
                  name={isTestingSequence ? 'square' : 'play'}
                  size={14}
                  color={isTestingSequence ? '#FFFFFF' : theme.headerText}
                />
                <Text
                  style={[
                    styles.simBtnText,
                    { color: isTestingSequence ? '#FFFFFF' : theme.headerText },
                  ]}
                >
                  {isTestingSequence ? 'Detener Simulación' : 'Probar Secuencia de Notificación'}
                </Text>
              </TouchableOpacity>
              {testSequenceProgress ? (
                <Text style={styles.testProgressText}>{testSequenceProgress}</Text>
              ) : null}
            </View>

            {/* CARD 3: PRÓXIMAS SALIDAS MONITOREADAS */}
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.cardTitleRow}>
                  <Feather name="clock" size={15} color={theme.primary} />
                  <Text style={styles.cardTitle}>Próximas Salidas</Text>
                </View>
                <Text style={styles.subtleTag}>Scan {lastScanTime}</Text>
              </View>

              {upcomingDepartures.length === 0 ? (
                <View style={styles.infoBox}>
                  <Feather name="check-circle" size={14} color={theme.textMuted} />
                  <Text style={styles.infoBoxText}>
                    Sin salidas próximas en los siguientes 90 min.
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 6 }}>
                  {upcomingDepartures.slice(0, 6).map((dep) => {
                    const isUrgent = dep.minutesRemaining <= otpNotifConfig.minutesBefore;
                    return (
                      <TouchableOpacity
                        key={dep.key}
                        style={[
                          styles.depRow,
                          isUrgent && { borderColor: '#F59E0B', borderWidth: 1.5 },
                        ]}
                        onPress={() =>
                          router.push(`/editor-otp?rol_id=${dep.rolId}&mode=edit` as any)
                        }
                      >
                        <View
                          style={[
                            styles.ecoPill,
                            { backgroundColor: isUrgent ? '#F59E0B' : theme.primary },
                          ]}
                        >
                          <Text
                            style={{
                              color: isUrgent ? '#0F172A' : theme.headerText,
                              fontWeight: '900',
                              fontSize: 12,
                            }}
                          >
                            {dep.eco}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.tableItemTitle}>
                            {dep.horario} · {dep.ruta}
                          </Text>
                          <Text style={styles.tableItemSub} numberOfLines={1}>
                            {dep.baseName}
                          </Text>
                        </View>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '900',
                            color: isUrgent ? '#F59E0B' : theme.primary,
                          }}
                        >
                          {dep.minutesRemaining <= 0 ? 'AHORA' : `${dep.minutesRemaining}m`}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function getStyles(theme: any) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.background,
    },
    segmentWrap: {
      flexDirection: 'row',
      marginHorizontal: 14,
      marginTop: 10,
      marginBottom: 8,
      padding: 4,
      borderRadius: 12,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      gap: 4,
    },
    segmentBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 8,
      borderRadius: 9,
      gap: 6,
    },
    segmentText: {
      fontSize: 13,
      fontWeight: '800',
      color: theme.textMuted,
    },
    dotAlert: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: '#F59E0B',
    },
    scrollContent: {
      paddingHorizontal: 14,
      paddingBottom: 28,
      gap: 10,
    },
    card: {
      backgroundColor: theme.surface,
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.border,
      gap: 10,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    cardTitle: {
      fontSize: 14,
      fontWeight: '900',
      color: theme.text,
    },
    subtleTag: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.textMuted,
    },
    stepperCompact: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    iconCircleBtn: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.inputBg,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    metricValue: {
      fontSize: 13,
      fontWeight: '900',
      color: theme.primary,
      minWidth: 38,
      textAlign: 'center',
    },
    pillRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    pill: {
      flexGrow: 1,
      minWidth: 46,
      paddingVertical: 7,
      paddingHorizontal: 8,
      borderRadius: 9,
      backgroundColor: theme.inputBg,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      alignItems: 'center',
    },
    pillText: {
      fontSize: 11.5,
      fontWeight: '800',
      color: theme.inputText,
    },
    previewRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: theme.inputBg,
      borderRadius: 9,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: theme.inputBorder,
    },
    previewCell: {
      fontSize: 12,
      fontWeight: '800',
      color: theme.inputText,
    },
    themeGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: 8,
    },
    themeTile: {
      width: '48.5%',
      borderRadius: 11,
      padding: 10,
    },
    themeTileTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    swatchRow: {
      flexDirection: 'row',
      gap: 4,
    },
    swatchDot: {
      width: 14,
      height: 14,
      borderRadius: 7,
      borderWidth: 1,
    },
    checkDot: {
      width: 18,
      height: 18,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    subLabel: {
      fontSize: 11.5,
      fontWeight: '700',
      color: theme.textMuted,
      marginTop: -4,
    },
    infoBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: theme.inputBg,
      borderRadius: 9,
      padding: 10,
      borderWidth: 1,
      borderColor: theme.inputBorder,
    },
    infoBoxText: {
      flex: 1,
      fontSize: 12,
      color: theme.textMuted,
      fontWeight: '600',
    },
    tableRowItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.inputBg,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 8,
      gap: 8,
    },
    tableItemTitle: {
      fontSize: 12.5,
      fontWeight: '800',
      color: theme.inputText,
    },
    tableItemSub: {
      fontSize: 11,
      color: theme.textMuted,
      marginTop: 1,
    },
    settingBlock: {
      gap: 8,
    },
    settingLabel: {
      fontSize: 12.5,
      fontWeight: '800',
      color: theme.text,
    },
    divider: {
      height: 1,
      backgroundColor: theme.border,
      opacity: 0.7,
    },
    volumeTrack: {
      height: 6,
      borderRadius: 3,
      backgroundColor: theme.inputBg,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: theme.inputBorder,
    },
    volumeFill: {
      height: '100%',
      borderRadius: 3,
    },
    miniActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: 8,
    },
    miniActionText: {
      fontSize: 11,
      fontWeight: '900',
    },
    simBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingVertical: 10,
      borderRadius: 10,
      marginTop: 2,
    },
    simBtnText: {
      fontSize: 12.5,
      fontWeight: '900',
    },
    testProgressText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.primary,
      textAlign: 'center',
    },
    depRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.inputBg,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      gap: 10,
    },
    ecoPill: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 7,
      minWidth: 48,
      alignItems: 'center',
    },
  });
}
