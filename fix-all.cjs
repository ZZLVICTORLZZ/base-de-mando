const fs = require('fs');

function fixFile(file, isOTP, isRD, isRol) {
  if (!fs.existsSync(file)) return;
  let txt = fs.readFileSync(file, 'utf8');

  // 3. Limit ECO cell to 4 digits in tables
  // In the table rows, where it renders ECO input:
  // We need to add maxLength={4} to <TextInput ... value={row.eco} ...>
  // A safe regex:
  txt = txt.replace(/(<TextInput[^>]*value=\{row\.eco\}|value=\{row\.eco || ''\})/g, (match) => {
    if (!match.includes('maxLength')) {
      return match.replace('<TextInput', '<TextInput maxLength={4}');
    }
    return match;
  });

  if (isOTP) {
    // 1. Red letters to Blue in Lagos 2 (Export View)
    // The previous replace might have failed if it was a different red color or I missed something.
    // Let's replace 'REY' color in export.
    const parts = txt.split('<ViewShot');
    if (parts.length > 1) {
      let viewShot = parts[1];
      // The original was '#D22B2B' for REY. If I replaced it to '#1D4ED8' and the user says it's STILL red, 
      // maybe it was `#ef4444` in the app table?
      // Wait! The user says "hablando del reporte de whatsapp". So it IS the export.
      // Let's make SURE we replace '#D22B2B', '#ef4444', and 'red' if any.
      // Actually, let's just make the RUTA text color BLUE if it's Lagos 2, completely overriding the route colors!
      // In Lagos 2 export, the text is <Text ... color: row.ruta === 'MEX' ? ... >{row.ruta}</Text>
      // Let's replace the whole style for RUTA text in ViewShot:
      viewShot = viewShot.replace(/color:\s*row\.ruta\s*===\s*'MEX'\s*\?\s*'#008000'\s*:\s*row\.ruta\s*===\s*'REY'\s*\?\s*'#D22B2B'\s*:\s*'#4B0082'/g, "color: isLagos ? '#1D4ED8' : (row.ruta === 'MEX' ? '#008000' : row.ruta === 'REY' ? '#D22B2B' : '#4B0082')");
      
      // Just in case I previously replaced '#D22B2B' with '#1D4ED8', the regex wouldn't match. 
      // Let's also do a fallback:
      viewShot = viewShot.replace(/color:\s*row\.ruta\s*===\s*'MEX'\s*\?\s*'#008000'\s*:\s*row\.ruta\s*===\s*'REY'\s*\?\s*'#1D4ED8'\s*:\s*'#4B0082'/g, "color: isLagos ? '#1D4ED8' : (row.ruta === 'MEX' ? '#008000' : row.ruta === 'REY' ? '#D22B2B' : '#4B0082')");

      txt = parts[0] + '<ViewShot' + viewShot;
    }

    // 2. ECO search bar in blue mode
    // Look for styles.input or Search ECO text input
    // <TextInput ... placeholder="Buscar ECO..." ...
    // Let's make its color dynamically theme.text unless in dark mode where it's theme.background.
    // The issue is styles.searchInput might have color: '#0f172a'.
    // Let's replace color in Search ECO inline style.
    txt = txt.replace(/(placeholder="Buscar ECO..."[^>]*style=\{\[styles\.searchInput,\s*)(isDarkMode[^\]]+)(\]\})/g, (match, p1, p2, p3) => {
       // Append color: theme.text to the styles array before isDarkMode
       return `${p1}{ color: theme.text }, ${p2}${p3}`;
    });
    // Wait, the style name might be different. Let's just find placeholder="Buscar ECO..." and replace its style array.
    txt = txt.replace(/<TextInput([^>]+placeholder="Buscar ECO..."[^>]*)>/g, (match) => {
      if (match.includes('color: theme.text')) return match;
      return match.replace('style={[', 'style={[{ color: theme.text }, ');
    });

    // 4. Traffic light boxes black background
    // In renderTurnoIndicator: backgroundColor: isDark ? '#262626' : theme.headerText
    // User wants: backgroundColor: '#000' (Black background regardless of theme)
    txt = txt.replace(/backgroundColor:\s*isDark\s*\?\s*'#262626'\s*:\s*theme\.headerText/g, "backgroundColor: '#000'");
  }

  fs.writeFileSync(file, txt, 'utf8');
  console.log('Fixed', file);
}

fixFile('apps-moviles/app-motor-j2/app/editor-otp.tsx', true, false, false);
fixFile('apps-moviles/app-motor-j2/app/editor-rol.tsx', false, false, true);
fixFile('apps-moviles/app-motor-j2/app/editor-rd.tsx', false, true, false);

