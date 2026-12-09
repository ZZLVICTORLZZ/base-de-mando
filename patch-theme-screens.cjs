const fs = require('fs');

const filesToPatch = [
  'apps-moviles/app-motor-j2/app/(tabs)/incidencias.tsx',
  'apps-moviles/app-motor-j2/app/(tabs)/operadores.tsx',
  'apps-moviles/app-motor-j2/app/editor-incidencias.tsx',
  'apps-moviles/app-motor-j2/app/nueva-incidencia.tsx',
  'apps-moviles/app-motor-j2/app/nueva-proyeccion-otp.tsx',
  'apps-moviles/app-motor-j2/app/nuevo-rol.tsx'
];

filesToPatch.forEach(file => {
  if(!fs.existsSync(file)) return;
  let txt = fs.readFileSync(file, 'utf8');

  if (txt.includes('useTheme') && txt.includes('getStyles')) return;

  const isRoot = file.split('/').length === 4; 
  const importPath = isRoot ? '../src/theme/ThemeContext' : '../../src/theme/ThemeContext';

  txt = txt.replace("import { View, Text", "import { useTheme } from '" + importPath + "';\nimport { View, Text");

  // Inject hook
  const componentMatch = txt.match(/export default function \w+\(\) \{/);
  if (componentMatch) {
    txt = txt.replace(componentMatch[0], componentMatch[0] + "\n  const { theme } = useTheme();\n  const styles = getStyles(theme);");
  } else {
     const componentMatch2 = txt.match(/export default function \w+\([^)]*\) \{/);
     if (componentMatch2) {
         txt = txt.replace(componentMatch2[0], componentMatch2[0] + "\n  const { theme } = useTheme();\n  const styles = getStyles(theme);");
     }
  }

  // Refactor StyleSheet.create to getStyles(theme)
  txt = txt.replace(/const styles = StyleSheet.create\(\{/g, "const getStyles = (theme: any) => StyleSheet.create({");

  // Replace colors
  txt = txt.replace(/'#006847'/gi, 'theme.primary');
  txt = txt.replace(/'#F5F5DC'/gi, 'theme.background');
  txt = txt.replace(/'#D9D2C2'/gi, 'theme.border');
  txt = txt.replace(/'#000000'/gi, 'theme.text');
  txt = txt.replace(/'#4A4A4A'/gi, 'theme.textMuted');
  txt = txt.replace(/'#ffffff'/gi, 'theme.headerText');
  txt = txt.replace(/'#fff'/gi, 'theme.headerText');
  
  // Specific inline overrides
  txt = txt.replace(/backgroundColor: '#006847'/gi, 'backgroundColor: theme.primary');
  txt = txt.replace(/backgroundColor: '#F5F5DC'/gi, 'backgroundColor: theme.background');
  txt = txt.replace(/color: '#000000'/gi, 'color: theme.text');
  txt = txt.replace(/color: '#ffffff'/gi, 'color: theme.headerText');

  fs.writeFileSync(file, txt, 'utf8');
  console.log('Patched ' + file);
});
