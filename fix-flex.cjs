const fs = require('fs');

let txt = fs.readFileSync('apps-moviles/app-motor-j2/app/editor-otp.tsx', 'utf8');

// 1. App Table Headers
txt = txt.replace(/<View style=\{\{\s*flex:\s*0\.7,\s*paddingHorizontal:\s*1\s*\}\}\><Text([^>]+)>FREC<\/Text><\/View>/, '<View style={{ flex: 0.6, paddingHorizontal: 1 }}><Text$1>FREC</Text></View>');
txt = txt.replace(/<View style=\{\{\s*flex:\s*1\.4,\s*paddingHorizontal:\s*1\s*\}\}\><Text([^>]+)>HORA<\/Text><\/View>/, '<View style={{ flex: 1.0, paddingHorizontal: 1 }}><Text$1>HORA</Text></View>');
txt = txt.replace(/\{!isIndios && <View style=\{\{\s*flex:\s*0\.7,\s*paddingHorizontal:\s*1\s*\}\}\><Text([^>]+)>RUTA<\/Text><\/View>\}/, '{!isIndios && <View style={{ flex: 0.6, paddingHorizontal: 1 }}><Text$1>RUTA</Text></View>}');
txt = txt.replace(/<View style=\{\{\s*flex:\s*0\.5,\s*paddingHorizontal:\s*1\s*\}\}\><Text([^>]+)>OBS<\/Text><\/View>/, '<View style={{ flex: 0.6, paddingHorizontal: 1 }}><Text$1>OBS</Text></View>');

// 2. App Table Row Items
// FREC View
txt = txt.replace(/<View style=\{\{\s*flex:\s*0\.7,\s*paddingHorizontal:\s*1\s*\}\}\>(\s*<TouchableOpacity)/, '<View style={{ flex: 0.6, paddingHorizontal: 1 }}>$1');
// HORA View
txt = txt.replace(/<View style=\{\{\s*flex:\s*1\.4,\s*paddingHorizontal:\s*1,\s*justifyContent:\s*'center'\s*\}\}\>(\s*<TextInput)/, '<View style={{ flex: 1.0, paddingHorizontal: 1, justifyContent: \'center\' }}>$1');
// RUTA View
txt = txt.replace(/<View style=\{\{\s*flex:\s*0\.7,\s*paddingHorizontal:\s*1\s*\}\}\>(\s*<TouchableOpacity[^>]+onPress=\{[^{]+handleToggleRuta)/, '<View style={{ flex: 0.6, paddingHorizontal: 1 }}>$1');
// OBS View
txt = txt.replace(/<View style=\{\{\s*flex:\s*0\.5,\s*paddingHorizontal:\s*1,\s*alignItems:\s*'center',\s*justifyContent:\s*'center'\s*\}\}\>(\s*<TouchableOpacity[^>]+onPress=\{[^{]+handleOpenObsModal)/, '<View style={{ flex: 0.6, paddingHorizontal: 1, alignItems: \'center\', justifyContent: \'center\' }}>$1');

// 3. Export Table Headers & Rows
// RUTA
txt = txt.replace(/flex: 0\.6, color: '#0f172a', fontWeight: 'bold', fontSize: 11, textAlign: 'center' \}\}\>RUTA<\/Text>/g, "flex: 0.6, color: '#0f172a', fontWeight: 'bold', fontSize: 11, textAlign: 'center' }}>RUTA</Text>");
// PAX Header
txt = txt.replace(/flex: 0\.5, color: '#0f172a', fontWeight: 'bold', fontSize: 11, textAlign: 'center' \}\}\>PAX/g, "flex: 0.6, color: '#0f172a', fontWeight: 'bold', fontSize: 11, textAlign: 'center' }}>PAX");
// OBS Header
txt = txt.replace(/<Text style=\{\{\s*flex:\s*2\.2,\s*color:\s*'#0f172a',\s*fontWeight:\s*'bold',\s*fontSize:\s*11,\s*textAlign:\s*'center'\s*\}\}\>OBS<\/Text>/g, "<Text style={{ flex: (isIndios || !isLagos) ? 2.2 : 1.6, color: '#0f172a', fontWeight: 'bold', fontSize: 11, textAlign: 'center' }}>OBS</Text>");

// Export Rows PAX
txt = txt.replace(/flex: 0\.5, color: '#0f172a', fontSize: 13, textAlign: 'center' \}\}\>\{row\.pax \|\| '-'\}/g, "flex: 0.6, color: '#0f172a', fontSize: 13, textAlign: 'center' }}>{row.pax || '-'}");
// Export Rows OBS
txt = txt.replace(/<Text style=\{\{\s*flex:\s*2\.2,\s*color:\s*'#0f172a',\s*fontSize:\s*11,\s*textAlign:\s*'center',\s*paddingHorizontal:\s*2,\s*flexShrink:\s*1,\s*flexWrap:\s*'wrap'\s*\}\}\>\{row\.observaciones \|\| ''\}<\/Text>/g, "<Text style={{ flex: (isIndios || !isLagos) ? 2.2 : 1.6, color: '#0f172a', fontSize: 11, textAlign: 'center', paddingHorizontal: 2, flexShrink: 1, flexWrap: 'wrap' }}>{row.observaciones || ''}</Text>");

fs.writeFileSync('apps-moviles/app-motor-j2/app/editor-otp.tsx', txt, 'utf8');
console.log('Flex adjustments done.');
