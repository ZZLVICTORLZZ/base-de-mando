const fs = require('fs');

const fileOtp = 'apps-moviles/app-motor-j2/app/editor-otp.tsx';
if (fs.existsSync(fileOtp)) {
  let txt = fs.readFileSync(fileOtp, 'utf8');

  // Fix Search Bar
  txt = txt.replace(
    /color:\s*isDarkMode\s*\?\s*theme\.text\s*:\s*'#1E293B'/g,
    "color: (themeName === 'neon' || isDarkMode) ? '#FFFFFF' : '#1E293B'"
  );

  // Fix Observaciones Modal
  txt = txt.replace(
    /style=\{\[\{\s*backgroundColor:\s*theme\.headerText,\s*borderWidth:\s*1,\s*borderColor:\s*theme\.border,\s*borderRadius:\s*12,\s*color:\s*'#0f172a',/g,
    "style={[{ backgroundColor: theme.headerText, borderWidth: 1, borderColor: theme.border, borderRadius: 12, color: themeName === 'neon' ? '#FFFFFF' : '#0f172a',"
  );

  // Fix other inputs like HORARIO, ECO, PAX just in case
  txt = txt.replace(
    /color:\s*'#000080'/g,
    "color: themeName === 'neon' ? '#FFFFFF' : '#000080'"
  );
  txt = txt.replace(
    /color:\s*'#0f172a',\s*fontWeight:\s*'bold'/g,
    "color: themeName === 'neon' ? '#FFFFFF' : '#0f172a', fontWeight: 'bold'"
  );
  
  // The user requested white text only in the editor for the blue style (neon)
  // The report <ViewShot> logic remains untouched since it doesn't use `themeName === 'neon'` dynamically for text color, it hardcodes `#0f172a`.

  fs.writeFileSync(fileOtp, txt, 'utf8');
  console.log('Fixed OTP neon mode colors.');
}
