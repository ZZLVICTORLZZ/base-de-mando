import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { User, Truck, Shield, Sun, Moon, LogOut, Check } from 'lucide-react-native';
import { supabase } from '../../lib/supabase';
import { useTheme } from '../../src/theme/ThemeContext';

export default function AjustesScreen() {
  const { theme, mode, setMode } = useTheme();
  const [userName, setUserName] = useState('');
  const [userEco, setUserEco] = useState('');
  const [userLevel, setUserLevel] = useState(1);

  useEffect(() => {
    AsyncStorage.getItem('f1_user_name').then((v) => setUserName(v || ''));
    AsyncStorage.getItem('f1_user_eco').then((v) => setUserEco(v || ''));
    AsyncStorage.getItem('f1_user_level').then((v) => setUserLevel(v ? parseInt(v, 10) || 1 : 1));
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut().catch(() => {});
    await Promise.all([
      AsyncStorage.removeItem('f1_user_id'),
      AsyncStorage.removeItem('f1_user_name'),
      AsyncStorage.removeItem('f1_user_eco'),
      AsyncStorage.removeItem('f1_user_level'),
      AsyncStorage.removeItem('f1_is_admin'),
    ]);
    router.replace('/login');
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Ajustes</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Tarjeta de Usuario */}
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.profileRow}>
            <View style={[styles.avatar, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
              <User size={24} color={theme.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.userName, { color: theme.text }]}>
                {userName || 'Operador'}
              </Text>
              {userLevel >= 9 ? (
                <View style={styles.metaRow}>
                  <Shield size={13} color={theme.textMuted} />
                  <Text style={[styles.metaText, { color: theme.textMuted }]}>
                    Admin · Nivel {userLevel} (Acceso total)
                  </Text>
                </View>
              ) : (
                <View style={styles.metaRow}>
                  <Truck size={13} color={theme.textMuted} />
                  <Text style={[styles.metaText, { color: theme.textMuted }]}>
                    {userEco ? `Unidad asignada: ECO ${userEco}` : 'Sin unidad asignada'}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Apariencia: Solo 2 temas (Claro / Oscuro) */}
        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.sectionLabel, { color: theme.textMuted }]}>APARIENCIA</Text>
          <View style={styles.themeRow}>
            <TouchableOpacity
              style={[
                styles.themeOption,
                {
                  backgroundColor: mode === 'light' ? theme.primary : theme.background,
                  borderColor: mode === 'light' ? theme.primary : theme.border,
                },
              ]}
              onPress={() => setMode('light')}
            >
              <Sun
                size={18}
                color={mode === 'light' ? theme.primaryText : theme.textMuted}
              />
              <Text
                style={[
                  styles.themeOptionText,
                  { color: mode === 'light' ? theme.primaryText : theme.text },
                ]}
              >
                Claro
              </Text>
              {mode === 'light' && <Check size={15} color={theme.primaryText} />}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.themeOption,
                {
                  backgroundColor: mode === 'dark' ? theme.primary : theme.background,
                  borderColor: mode === 'dark' ? theme.primary : theme.border,
                },
              ]}
              onPress={() => setMode('dark')}
            >
              <Moon
                size={18}
                color={mode === 'dark' ? theme.primaryText : theme.textMuted}
              />
              <Text
                style={[
                  styles.themeOptionText,
                  { color: mode === 'dark' ? theme.primaryText : theme.text },
                ]}
              >
                Oscuro
              </Text>
              {mode === 'dark' && <Check size={15} color={theme.primaryText} />}
            </TouchableOpacity>
          </View>
        </View>

        {/* Sesión */}
        <TouchableOpacity
          style={[
            styles.btnLogout,
            { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder },
          ]}
          onPress={handleLogout}
        >
          <LogOut size={18} color={theme.dangerText} />
          <Text style={[styles.btnLogoutText, { color: theme.dangerText }]}>Cerrar Sesión</Text>
        </TouchableOpacity>

        <Text style={[styles.versionText, { color: theme.textSubtle }]}>Motor F1 · v1.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 22, fontWeight: '800' },
  content: {
    padding: 16,
    gap: 14,
  },
  card: {
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: {
    fontSize: 17,
    fontWeight: '800',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  metaText: {
    fontSize: 13,
    fontWeight: '600',
  },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: 12,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  themeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 1,
  },
  themeOptionText: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  btnLogout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
  },
  btnLogoutText: {
    fontSize: 15,
    fontWeight: '800',
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: 8,
  },
});
