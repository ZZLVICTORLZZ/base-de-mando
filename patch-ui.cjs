const fs = require('fs');
const path = require('path');

function replaceInFile(filePath, searchStr, replaceStr) {
  let content = fs.readFileSync(filePath, 'utf8');
  if (content.includes(searchStr) && !content.includes(replaceStr)) {
    content = content.replace(searchStr, replaceStr);
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Updated ${path.basename(filePath)}`);
  }
}

function replaceRegexInFile(filePath, regex, replaceStr) {
  let content = fs.readFileSync(filePath, 'utf8');
  if (regex.test(content)) {
    content = content.replace(regex, replaceStr);
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Updated ${path.basename(filePath)} (regex)`);
  }
}

// 1. Dashboard (index.tsx)
const indexTsx = 'apps-moviles/app-motor-j2/app/(tabs)/index.tsx';
replaceInFile(indexTsx, "setTableristaNombre(name);", "setTableristaNombre(name.includes(' - ') ? name.split(' - ')[1] : name);");
replaceInFile(indexTsx, "<Text style={styles.metricLabel}>Prom. Corridas</Text>", "<Text style={styles.metricLabel}>Horas Trabajadas</Text>");
replaceInFile(indexTsx, "<Text style={[styles.metricLabel, { color: '#737365' }]}>Unidades Activas (F1)</Text>", "<Text style={[styles.metricLabel, { color: '#737365' }]}>Unidades Activas (F1 - Pendiente)</Text>");

// 2. Control TR (ctr.tsx)
const ctrTsx = 'apps-moviles/app-motor-j2/app/(tabs)/ctr.tsx';
const devBanner = `      <View style={{ backgroundColor: '#fef9c3', padding: 10, alignItems: 'center', marginBottom: 10, marginHorizontal: 20, borderRadius: 8 }}>
        <Text style={{ color: '#a16207', fontWeight: 'bold' }}>⚠️ EN PROCESO DE DESARROLLO</Text>
      </View>
      <View style={styles.filtersContainer}>`;
replaceInFile(ctrTsx, "<View style={styles.filtersContainer}>", devBanner);

// 3. Incidencias (editor-incidencias.tsx)
const editorIncidenciasTsx = 'apps-moviles/app-motor-j2/app/editor-incidencias.tsx';
const oldIncidencias = `const TIPOS_INCIDENCIA = [
  'Incorporación',
  'Falla Mecánica',
  'Accidente',
  'Retraso Tráfico',
  'Desenrolado',
  'Otro'
];`;
const newIncidencias = `const TIPOS_INCIDENCIA = [
  'Incorporación',
  'Falla Mecánica',
  'Accidente',
  'Pérdida de Turno',
  'Sustitución',
  'Desenrolado',
  'Otro'
];`;
replaceInFile(editorIncidenciasTsx, oldIncidencias, newIncidencias);

// 4. Colors (editor-otp.tsx and editor-rol.tsx)
const editorOtpTsx = 'apps-moviles/app-motor-j2/app/editor-otp.tsx';
const editorRolTsx = 'apps-moviles/app-motor-j2/app/editor-rol.tsx';
const oldColors = `const COLORS = ['#FF1493', '#00FFFF', '#39FF14', '#FFFF00', '#FF8C00']`;
const newColors = `const COLORS = ['#FF1493', '#00FFFF', '#39FF14', '#FFFF00', '#FF8C00', '#8A2BE2', '#FF4500']`;
replaceInFile(editorOtpTsx, oldColors, newColors);
replaceInFile(editorRolTsx, oldColors, newColors);

console.log("All UI tweaks applied successfully!");
