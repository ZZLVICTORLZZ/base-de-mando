const fs = require('fs');

// 1. app/_layout.tsx
const appLayoutFile = 'apps-moviles/app-motor-j2/app/_layout.tsx';
let appLayout = fs.readFileSync(appLayoutFile, 'utf8');

if (!appLayout.includes('ThemeProvider')) {
  appLayout = appLayout.replace(
    "import { GestureHandlerRootView } from 'react-native-gesture-handler';",
    "import { GestureHandlerRootView } from 'react-native-gesture-handler';\nimport { ThemeProvider } from '../src/theme/ThemeContext';"
  );
  appLayout = appLayout.replace(
    "<GestureHandlerRootView style={{ flex: 1 }}>",
    "<ThemeProvider>\n    <GestureHandlerRootView style={{ flex: 1 }}>"
  );
  appLayout = appLayout.replace(
    "</GestureHandlerRootView>",
    "</GestureHandlerRootView>\n    </ThemeProvider>"
  );
  fs.writeFileSync(appLayoutFile, appLayout, 'utf8');
  console.log('Patched app/_layout.tsx');
}

// 2. app/(tabs)/_layout.tsx
const tabsLayoutFile = 'apps-moviles/app-motor-j2/app/(tabs)/_layout.tsx';
let tabsLayout = fs.readFileSync(tabsLayoutFile, 'utf8');

if (!tabsLayout.includes('useTheme')) {
  tabsLayout = tabsLayout.replace(
    "import { Feather } from '@expo/vector-icons';",
    "import { Feather } from '@expo/vector-icons';\nimport { useTheme } from '../../src/theme/ThemeContext';\nimport { TouchableOpacity } from 'react-native';"
  );
  
  tabsLayout = tabsLayout.replace(
    "export default function TabLayout() {",
    `export default function TabLayout() {
  const { theme, cycleTheme, themeName } = useTheme();`
  );

  tabsLayout = tabsLayout.replace(
    "headerStyle: { backgroundColor: '#F5F5DC' },",
    "headerStyle: { backgroundColor: theme.background },\n        headerRight: () => (\n          <TouchableOpacity onPress={cycleTheme} style={{ marginRight: 15 }}>\n            <Text style={{ fontSize: 20, color: theme.primary, fontWeight: 'bold' }}>@</Text>\n          </TouchableOpacity>\n        ),"
  );
  
  tabsLayout = tabsLayout.replace("headerTintColor: '#000000',", "headerTintColor: theme.text,");
  tabsLayout = tabsLayout.replace("tabBarStyle: { backgroundColor: '#F5F5DC', borderTopColor: '#D9D2C2' },", "tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.border },");
  tabsLayout = tabsLayout.replace("tabBarActiveTintColor: '#006847',", "tabBarActiveTintColor: theme.primary,");
  tabsLayout = tabsLayout.replace("tabBarInactiveTintColor: '#4A4A4A',", "tabBarInactiveTintColor: theme.textMuted,");

  fs.writeFileSync(tabsLayoutFile, tabsLayout, 'utf8');
  console.log('Patched app/(tabs)/_layout.tsx');
}
