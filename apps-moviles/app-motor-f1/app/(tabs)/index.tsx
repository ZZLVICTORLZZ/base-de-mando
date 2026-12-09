import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CheckCircle2, AlertTriangle, Truck } from 'lucide-react-native';
import { supabase } from '../../lib/supabase';

export default function DashboardScreen() {
  const [userName, setUserName] = useState('');
  const [userEco, setUserEco] = useState('');
  const [loading, setLoading] = useState(false);
  const [asistenciaConfirmada, setAsistenciaConfirmada] = useState(false);

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    const name = await AsyncStorage.getItem('f1_user_name');
    const eco = await AsyncStorage.getItem('f1_user_eco');
    setUserName(name || 'Operador');
    setUserEco(eco || 'Sin Unidad');
  };

  const handleConfirmarAsistencia = async () => {
    setLoading(true);
    // TODO: En el futuro insertar en tabla f1_asistencias
    // Por ahora simulamos el éxito para el MVP
    setTimeout(() => {
      setAsistenciaConfirmada(true);
      setLoading(false);
      Alert.alert('¡Excelente!', 'Tu asistencia ha sido confirmada. El despachador ya está informado para armar tu rol de mañana.');
    }, 1000);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>¡Hola, {userName}!</Text>
          <Text style={styles.subtitle}>Unidad Activa: ECO {userEco}</Text>
        </View>
        <View style={styles.avatarCircle}>
          <Truck size={24} color="#fff" />
        </View>
      </View>

      <View style={styles.content}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Asignación de Mañana</Text>
          <Text style={styles.cardDesc}>
            Confirma tu asistencia para que los despachadores te contemplen en el Rol de Despegue.
          </Text>

          {asistenciaConfirmada ? (
            <View style={styles.successBox}>
              <CheckCircle2 size={40} color="#10b981" />
              <Text style={styles.successTitle}>Asistencia Confirmada</Text>
              <Text style={styles.successDesc}>Estás en el Rol de mañana</Text>
            </View>
          ) : (
            <View style={styles.actionButtons}>
              <TouchableOpacity 
                style={[styles.btn, styles.btnConfirm]} 
                onPress={handleConfirmarAsistencia}
                disabled={loading}
              >
                {loading ? <ActivityIndicator color="#fff" /> : (
                  <>
                    <CheckCircle2 size={20} color="#fff" style={styles.btnIcon} />
                    <Text style={styles.btnText}>Confirmo Asistencia</Text>
                  </>
                )}
              </TouchableOpacity>
              
              <TouchableOpacity style={[styles.btn, styles.btnIssue]}>
                <AlertTriangle size={20} color="#f59e0b" style={styles.btnIcon} />
                <Text style={styles.btnTextIssue}>Reportar Falla Mecánica</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 20,
    backgroundColor: '#1e293b',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  greeting: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#f8fafc',
  },
  subtitle: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 4,
  },
  avatarCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 20,
  },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#f8fafc',
    marginBottom: 8,
  },
  cardDesc: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 20,
  },
  actionButtons: {
    width: '100%',
    gap: 15,
  },
  btn: {
    flexDirection: 'row',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnConfirm: {
    backgroundColor: '#10b981',
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  btnIssue: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  btnIcon: {
    marginRight: 10,
  },
  btnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  btnTextIssue: {
    color: '#f59e0b',
    fontSize: 16,
    fontWeight: 'bold',
  },
  successBox: {
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderRadius: 16,
    width: '100%',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  successTitle: {
    color: '#10b981',
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 15,
    marginBottom: 5,
  },
  successDesc: {
    color: '#34d399',
    fontSize: 14,
  }
});
