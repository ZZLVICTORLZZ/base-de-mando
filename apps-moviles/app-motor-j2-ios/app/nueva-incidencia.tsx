import React, { useState, useEffect } from 'react';
import { useTheme } from '../src/theme/ThemeContext';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Modal, Alert } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../src/services/supabaseClient';

const TIPOS_INCIDENCIA = [
  'Alta de Unidad',
  'Baja de Unidad',
  'Falla Mecánica',
  'Retraso',
  'Falta de Operador',
  'Desenrolado',
  'Otro'
];

export default function NuevaIncidenciaScreen() {
  const { theme } = useTheme();
  const styles = getStyles(theme);
  const [eco, setEco] = useState('');
  const [tipo, setTipo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [base, setBase] = useState('Indios Verdes');
  
  const [unidades, setUnidades] = useState<any[]>([]);
  const [ecoModalVisible, setEcoModalVisible] = useState(false);
  const [searchEco, setSearchEco] = useState('');
  
  const [tipoModalVisible, setTipoModalVisible] = useState(false);
  
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchUnidades();
    loadUserBase();
  }, []);

  const loadUserBase = async () => {
    // In a real scenario, base would come from user profile, using a default for now.
    const savedBase = await AsyncStorage.getItem('apolo11_user_base');
    if (savedBase) setBase(savedBase);
  };

  const fetchUnidades = async () => {
    const { data } = await supabase.from('unidades').select('numero, tipo').eq('activo', true);
    if (data) setUnidades(data.sort((a, b) => parseInt(a.numero) - parseInt(b.numero)));
  };

  const handleSave = async () => {
    if (!eco || !tipo) {
      Alert.alert('Faltan Datos', 'Por favor selecciona un número económico y un tipo de incidencia.');
      return;
    }

    setSaving(true);
    const currentUser = await AsyncStorage.getItem('apolo11_user_name') || 'Tablerista';
    
    // Obtener fecha actual en formato DD/MM/YYYY
    const today = new Date();
    const dStr = String(today.getDate()).padStart(2, '0');
    const mStr = String(today.getMonth() + 1).padStart(2, '0');
    const yStr = String(today.getFullYear());
    const fecha = `${dStr}/${mStr}/${yStr}`;

    const newIncidencia = {
      fecha,
      eco,
      tipo,
      estado: 'Pendiente',
      descripcion,
      reportado_por: `${currentUser} | ${base}`
    };

    const { error } = await supabase.from('incidencias').insert([newIncidencia]);
    setSaving(false);

    if (error) {
      Alert.alert('Error', error.message);
    } else {
      router.back();
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Feather name="arrow-left" size={24} color={theme.text} />
          </TouchableOpacity>
          <Text style={styles.title}>Reportar Incidencia</Text>
          <View style={{ width: 32 }} />
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.label}>Número Económico (ECO)</Text>
          <TouchableOpacity style={styles.selectBtn} onPress={() => setEcoModalVisible(true)}>
            <Text style={[styles.selectBtnText, !eco && { color: theme.placeholderText }]}>{eco || 'Seleccionar ECO'}</Text>
            <Feather name="chevron-down" size={20} color={theme.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity style={{ marginTop: 8, padding: 10, backgroundColor: 'rgba(59, 130, 246, 0.1)', borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(59, 130, 246, 0.3)' }} onPress={() => setEco('NOTA')}>
             <Text style={{ color: '#3b82f6', fontWeight: 'bold' }}>+ Agregar Nota General</Text>
          </TouchableOpacity>

          <Text style={styles.label}>Tipo de Incidencia</Text>
          <TouchableOpacity style={styles.selectBtn} onPress={() => setTipoModalVisible(true)}>
            <Text style={[styles.selectBtnText, !tipo && { color: theme.placeholderText }]}>{tipo || 'Seleccionar Tipo'}</Text>
            <Feather name="chevron-down" size={20} color={theme.textMuted} />
          </TouchableOpacity>

          <Text style={styles.label}>Descripción / Notas</Text>
          <TextInput 
            style={styles.textArea}
            value={descripcion}
            onChangeText={setDescripcion}
            placeholder="Escribe los detalles aquí..."
            placeholderTextColor={theme.placeholderText}
            multiline
            numberOfLines={4}
          />
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity style={[styles.btnGuardar, saving && { opacity: 0.7 }]} onPress={handleSave} disabled={saving}>
            {saving ? <ActivityIndicator color={theme.headerText} size="small" /> : <Feather name="check" size={20} color={theme.headerText} />}
            <Text style={styles.btnGuardarText}>{saving ? 'Guardando...' : 'Registrar Incidencia'}</Text>
          </TouchableOpacity>
        </View>

        {/* Modal ECO */}
        <Modal visible={ecoModalVisible} animationType="slide" transparent={true}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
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
              />

              <ScrollView style={{ marginTop: 10, marginBottom: 15 }}>
                {unidades.filter(u => (u.numero?.toString() || '').toLowerCase().includes(searchEco.toLowerCase())).map(item => (
                  <TouchableOpacity 
                    key={item.numero?.toString() || Math.random().toString()} 
                    style={styles.modalItem} 
                    onPress={() => { setEco(item.numero?.toString() || ''); setEcoModalVisible(false); setSearchEco(''); }}
                  >
                    <Text style={styles.modalItemText}>{item.numero} - {item.tipo}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Modal Tipo */}
        <Modal visible={tipoModalVisible} animationType="slide" transparent={true}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { height: '50%' }]}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Tipo de Incidencia</Text>
                <TouchableOpacity onPress={() => setTipoModalVisible(false)}>
                  <Feather name="x" size={24} color="#4A4A4A" />
                </TouchableOpacity>
              </View>
              
              <ScrollView style={{ marginTop: 10, marginBottom: 15 }}>
                {TIPOS_INCIDENCIA.map(item => (
                  <TouchableOpacity 
                    key={item} 
                    style={styles.modalItem} 
                    onPress={() => { setTipo(item); setTipoModalVisible(false); }}
                  >
                    <Text style={styles.modalItemText}>{item}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>

      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

function getStyles(theme: any) { return StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: theme.border },
  backBtn: { padding: 4 },
  title: { fontSize: 18, fontWeight: '600', color: theme.text },
  content: { padding: 20 },
  label: { color: theme.textMuted, fontSize: 14, fontWeight: '500', marginBottom: 8, marginTop: 15 },
  selectBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, borderRadius: 10, padding: 16 },
  selectBtnText: { color: theme.inputText, fontSize: 16 },
  textArea: { backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.inputBorder, borderRadius: 10, padding: 16, color: theme.inputText, fontSize: 16, textAlignVertical: 'top', minHeight: 120 },
  footer: { padding: 20, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.background },
  btnGuardar: { backgroundColor: theme.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16, borderRadius: 12, gap: 8 },
  btnGuardarText: { color: theme.headerText, fontSize: 16, fontWeight: 'bold' },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: theme.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, height: '70%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15, borderBottomWidth: 1, borderBottomColor: theme.border, paddingBottom: 15 },
  modalTitle: { color: theme.text, fontSize: 18, fontWeight: 'bold' },
  searchInput: { backgroundColor: theme.inputBg, color: theme.inputText, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: theme.inputBorder, fontSize: 16 },
  modalItem: { paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: theme.border },
  modalItemText: { color: theme.text, fontSize: 16 },
});
}
