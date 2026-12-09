const fs = require('fs');

const file = 'apps-moviles/app-motor-j2/app/(tabs)/index.tsx';
if (!fs.existsSync(file)) process.exit(1);

let txt = fs.readFileSync(file, 'utf8');

// Update react-native imports
if (!txt.includes('TouchableOpacity')) {
  txt = txt.replace(
    /import \{ View, Text, StyleSheet, ScrollView, ActivityIndicator \} from 'react-native';/,
    "import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';"
  );
}

// Update expo-router imports
if (!txt.includes('router')) {
  txt = txt.replace(
    /import \{ useFocusEffect \} from 'expo-router';/,
    "import { useFocusEffect, router } from 'expo-router';"
  );
}

// Add handleLogout function
const handleLogoutCode = `
  const handleLogout = async () => {
    Alert.alert(
      'Cerrar Sesión',
      '¿Estás seguro de que deseas salir?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Salir', 
          style: 'destructive',
          onPress: async () => {
            await supabase.auth.signOut();
            await AsyncStorage.multiRemove([
              'apolo11_user_name',
              'apolo11_user_level',
              'apolo11_user_uuid'
            ]);
            router.replace('/login');
          }
        }
      ]
    );
  };

  useFocusEffect(
`;

if (!txt.includes('handleLogout')) {
  txt = txt.replace(/\s+useFocusEffect\(/, handleLogoutCode);
}

// Update UI
const newHeader = `      <View style={[styles.headerCard, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
        <View>
          <Text style={styles.welcomeText}>Bienvenido,</Text>
          <Text style={styles.nameText}>{tableristaNombre}</Text>
        </View>
        <TouchableOpacity style={{ backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 }} onPress={handleLogout}>
          <Text style={{ color: theme?.headerText || '#fff', fontWeight: 'bold' }}>Salir</Text>
        </TouchableOpacity>
      </View>`;

txt = txt.replace(
  /<View style=\{styles\.headerCard\}>\s*<Text style=\{styles\.welcomeText\}>Bienvenido,<\/Text>\s*<Text style=\{styles\.nameText\}>\{tableristaNombre\}<\/Text>\s*<\/View>/,
  newHeader
);

fs.writeFileSync(file, txt, 'utf8');
console.log('Logout button added.');
