const fs = require('fs');
const file = 'apps-moviles/app-motor-j2/app/editor-otp.tsx';
if (fs.existsSync(file)) {
  let txt = fs.readFileSync(file, 'utf8');

  // --- 1. Adjust Flex Values in App Table Headers ---
  // NO is 0.4
  txt = txt.replace(/<View style=\{\{\s*flex:\s*0\.6,\s*paddingHorizontal:\s*1\s*\}\}\><Text([^>]+)>FREC<\/Text><\/View>/, '<View style={{ flex: 0.5, paddingHorizontal: 1 }}><Text$1>FREC</Text></View>');
  txt = txt.replace(/<View style=\{\{\s*flex:\s*1\.0,\s*paddingHorizontal:\s*1\s*\}\}\><Text([^>]+)>HORA<\/Text><\/View>/, '<View style={{ flex: 0.8, paddingHorizontal: 1 }}><Text$1>HORA</Text></View>');
  // ECO is 1
  txt = txt.replace(/<View style=\{\{\s*flex:\s*1,\s*paddingHorizontal:\s*1\s*\}\}\><Text([^>]+)>ECO<\/Text><\/View>/, '<View style={{ flex: 0.8, paddingHorizontal: 1 }}><Text$1>ECO</Text></View>');
  // RUTA
  txt = txt.replace(/\{!isIndios && <View style=\{\{\s*flex:\s*0\.6,\s*paddingHorizontal:\s*1\s*\}\}\><Text([^>]+)>RUTA<\/Text><\/View>\}/, '{!isIndios && <View style={{ flex: 0.8, paddingHorizontal: 1 }}><Text$1>RUTA</Text></View>}');
  // PAX is 0.6
  txt = txt.replace(/\{\(isIndios \|\| isLagos\) && <View style=\{\{\s*flex:\s*0\.6,\s*paddingHorizontal:\s*1\s*\}\}\><Text([^>]+)>PAX<\/Text><\/View>\}/, '{(isIndios || isLagos) && <View style={{ flex: 0.5, paddingHorizontal: 1 }}><Text$1>PAX</Text></View>}');
  // OBS
  txt = txt.replace(/<View style=\{\{\s*flex:\s*0\.6,\s*paddingHorizontal:\s*1\s*\}\}\><Text([^>]+)>OBS<\/Text><\/View>/, '<View style={{ flex: 0.6, paddingHorizontal: 1 }}><Text$1>OBS</Text></View>');

  // --- 2. Adjust Flex Values in App Table Rows ---
  txt = txt.replace(/<View style=\{\{\s*flex:\s*0\.6,\s*paddingHorizontal:\s*1\s*\}\}\>(\s*<TouchableOpacity[^>]*>\{row\.frec)/, '<View style={{ flex: 0.5, paddingHorizontal: 1 }}>$1');
  txt = txt.replace(/<View style=\{\{\s*flex:\s*1\.0,\s*paddingHorizontal:\s*1,\s*justifyContent:\s*'center'\s*\}\}\>(\s*<TextInput[^>]*value=\{row\.horario\})/, '<View style={{ flex: 0.8, paddingHorizontal: 1, justifyContent: \'center\' }}>$1');
  txt = txt.replace(/<View style=\{\{\s*flex:\s*1\.0,\s*paddingHorizontal:\s*1\s*\}\}\>(\s*<TextInput[^>]*value=\{row\.eco\})/, '<View style={{ flex: 0.8, paddingHorizontal: 1 }}>$1');
  
  // App Table Row RUTA (also decrease font size of MEX from 13/14 to 11 if needed, but flex 0.8 should fit it)
  // Let's find the RUTA text in app and reduce its font size from 12 or 13 to 11.
  txt = txt.replace(/<Text style=\{\{\s*color:\s*row\.ruta === 'MEX' \? '#008000'.*?fontSize:\s*13/g, (match) => match.replace('fontSize: 13', 'fontSize: 11'));
  txt = txt.replace(/<View style=\{\{\s*flex:\s*0\.6,\s*paddingHorizontal:\s*1\s*\}\}\>(\s*<TouchableOpacity[^>]+onPress=\{[^{]+handleToggleRuta)/, '<View style={{ flex: 0.8, paddingHorizontal: 1 }}>$1');
  
  txt = txt.replace(/\{\(isIndios \|\| isLagos\) && \(\s*<View style=\{\{\s*flex:\s*0\.6,\s*paddingHorizontal:\s*1\s*\}\}\>/, '{(isIndios || isLagos) && (\n                  <View style={{ flex: 0.5, paddingHorizontal: 1 }}>');

  // --- 3. Adjust Export Table Headers and Text Colors ---
  const parts = txt.split('<ViewShot');
  if (parts.length > 1) {
    let viewShot = parts[1];
    
    // RUTA Font size in export
    viewShot = viewShot.replace(/fontSize:\s*13,\s*textAlign:\s*'center',\s*fontWeight:\s*'bold'\s*\}\}\>\{row\.ruta \|\| '-'\}/g, "fontSize: 11, textAlign: 'center', fontWeight: 'bold' }}>{row.ruta || '-'}");

    // Replace color: '#0f172a' with dynamic color for Lagos
    // NO., FREC, HORA, ECO, RUTA, PAX, OBS headers
    // and values. 
    // Wait, the text shadow for NO. is in renderTurnoIndicator, not in ViewShot directly.
    viewShot = viewShot.replace(/color:\s*'#0f172a'/g, "color: isLagos ? '#1D4ED8' : '#0f172a'");
    // Also, Sistema Saturno V string has color: isLagos ? '#1D4ED8' : '#0f172a' now.

    // Adjust Export Table Flex Values to match App Table roughly
    // FREC
    viewShot = viewShot.replace(/flex:\s*0\.6([^>]+)>FREC<\/Text>/, 'flex: 0.5$1>FREC</Text>');
    viewShot = viewShot.replace(/flex:\s*0\.6([^>]+)>\{row\.frec\}<\/Text>/, 'flex: 0.5$1>{row.frec}</Text>');
    // HORA
    viewShot = viewShot.replace(/flex:\s*1([^>]+)>HORA<\/Text>/, 'flex: 0.8$1>HORA</Text>');
    viewShot = viewShot.replace(/flex:\s*1([^>]+)>\{row\.horario\}<\/Text>/, 'flex: 0.8$1>{row.horario}</Text>');
    // ECO
    viewShot = viewShot.replace(/flex:\s*1([^>]+)>ECO<\/Text>/, 'flex: 0.8$1>ECO</Text>');
    viewShot = viewShot.replace(/flex:\s*1([^>]+)>\{row\.eco \|\| '-'\}/, 'flex: 0.8$1>{row.eco || \'-\'}');
    // RUTA
    viewShot = viewShot.replace(/flex:\s*0\.6([^>]+)>RUTA<\/Text>/g, 'flex: 0.8$1>RUTA</Text>');
    viewShot = viewShot.replace(/flex:\s*0\.6([^>]+)>\{row\.ruta \|\| '-'\}/g, 'flex: 0.8$1>{row.ruta || \'-\'}');
    // PAX
    viewShot = viewShot.replace(/flex:\s*0\.6([^>]+)>PAX<\/Text>/g, 'flex: 0.5$1>PAX</Text>');
    viewShot = viewShot.replace(/flex:\s*0\.6([^>]+)>\{row\.pax \|\| '-'\}/g, 'flex: 0.5$1>{row.pax || \'-\'}');

    txt = parts[0] + '<ViewShot' + viewShot;
  }

  // Ensure renderTurnoIndicator also uses Blue for Lagos in export
  txt = txt.replace(/isExport && \{ color: '#0f172a' \}/g, "isExport && { color: isLagos ? '#1D4ED8' : '#0f172a' }");

  fs.writeFileSync(file, txt, 'utf8');
  console.log('Fixed Lagos layout and color.');
}
