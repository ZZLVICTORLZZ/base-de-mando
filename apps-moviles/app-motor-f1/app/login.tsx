import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react-native';
import { useTheme } from '../src/theme/ThemeContext';

export default function LoginScreen() {
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      Alert.alert('Error', 'Por favor ingresa tu correo y contraseña.');
      return;
    }

    setLoading(true);
    try {
      // 1. Verificar primero si es Administrador (Nivel 9 o 10) mediante Supabase Auth + profiles
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (!authError && authData?.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('nombre, username, access_level, status')
          .eq('id', authData.user.id)
          .maybeSingle();

        const level = Number(profile?.access_level || 0);
        if (profile && level >= 9) {
          if (profile.status === 'baja') {
            await supabase.auth.signOut();
            setLoading(false);
            Alert.alert('Acceso Denegado', 'Tu cuenta administrativa está dada de baja.');
            return;
          }

          await AsyncStorage.setItem('f1_user_id', authData.user.id);
          await AsyncStorage.setItem('f1_user_name', profile.nombre || profile.username || cleanEmail.split('@')[0]);
          await AsyncStorage.setItem('f1_user_eco', 'ADMIN');
          await AsyncStorage.setItem('f1_user_level', String(level));
          await AsyncStorage.setItem('f1_is_admin', 'true');

          setLoading(false);
          router.replace('/(tabs)');
          return;
        }

        await supabase.auth.signOut();
      }

      // 2. Autenticación de operadores contra la tabla `operadores`
      const { data, error } = await supabase
        .from('operadores')
        .select('id, nombre, apellidos, apodo, unidad_asignada, is_active, estatus')
        .ilike('email', cleanEmail)
        .eq('password_app', password)
        .maybeSingle();

      if (error || !data) {
        setLoading(false);
        Alert.alert('Error de Acceso', 'Credenciales incorrectas o usuario no encontrado.');
        return;
      }

      if (data.is_active === false || String(data.estatus || '').toLowerCase() === 'baja') {
        setLoading(false);
        Alert.alert('Acceso Denegado', 'Tu perfil está inactivo o dado de baja. Contacta a Recursos Humanos.');
        return;
      }

      const fullName = [data.nombre, data.apellidos].filter(Boolean).join(' ').trim() || data.apodo || 'Operador';
      await AsyncStorage.setItem('f1_user_id', String(data.id));
      await AsyncStorage.setItem('f1_user_name', fullName);
      await AsyncStorage.setItem('f1_user_eco', String(data.unidad_asignada || '').trim());
      await AsyncStorage.setItem('f1_user_level', '1');
      await AsyncStorage.setItem('f1_is_admin', 'false');

      setLoading(false);
      router.replace('/(tabs)');
    } catch (e: any) {
      setLoading(false);
      Alert.alert('Error', e?.message || 'Ocurrió un error al iniciar sesión.');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
        <View style={styles.content}>
          <View style={styles.logoContainer}>
            <View style={[styles.iconCircle, { backgroundColor: theme.primary }]}>
              <Text style={[styles.logoText, { color: theme.primaryText }]}>F1</Text>
            </View>
            <Text style={[styles.title, { color: theme.text }]}>Motor F1</Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>Portal de Operadores</Text>
          </View>

          <View style={styles.formContainer}>
            <View
              style={[
                styles.inputGroup,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder },
              ]}
            >
              <Mail color={theme.textSubtle} size={19} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: theme.text }]}
                placeholder="Correo Electrónico"
                placeholderTextColor={theme.placeholder}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>

            <View
              style={[
                styles.inputGroup,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder },
              ]}
            >
              <Lock color={theme.textSubtle} size={19} style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { color: theme.text }]}
                placeholder="Contraseña"
                placeholderTextColor={theme.placeholder}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword((v) => !v)} style={{ padding: 6 }}>
                {showPassword ? (
                  <EyeOff color={theme.textSubtle} size={19} />
                ) : (
                  <Eye color={theme.textSubtle} size={19} />
                )}
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[
                styles.loginBtn,
                { backgroundColor: theme.primary, opacity: loading ? 0.65 : 1 },
              ]}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={theme.primaryText} />
              ) : (
                <Text style={[styles.loginBtnText, { color: theme.primaryText }]}>
                  Iniciar Sesión
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 42,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  logoText: {
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
  },
  formContainer: {
    gap: 14,
  },
  inputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 15.5,
    paddingVertical: 15,
  },
  loginBtn: {
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  loginBtnText: {
    fontSize: 16,
    fontWeight: '800',
  },
});
