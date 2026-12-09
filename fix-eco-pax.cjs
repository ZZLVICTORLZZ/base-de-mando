const fs = require('fs');

const fileOtp = 'apps-moviles/app-motor-j2/app/editor-otp.tsx';

if (fs.existsSync(fileOtp)) {
  let txt = fs.readFileSync(fileOtp, 'utf8');
  
  // Fix ECO
  txt = txt.replace(
    /style=\s*\{\s*\[\s*styles\.inputCell\s*,\s*\{\s*color:\s*theme\.text/g, 
    "style={[styles.inputCell, { color: '#0f172a'"
  );

  // Fix PAX
  txt = txt.replace(
    /hasWrittenPax \? \{ color: theme\.text/g, 
    "hasWrittenPax ? { color: '#0f172a'"
  );

  // Maybe RUTA also has it?
  // Let's check RUTA: "row.ruta === 'MEX' ? { color: '#10b981' } : row.ruta === 'REY' ? { color: '#ef4444' } : { color: isDarkMode ? '#aaa' : '#475569' }"
  // Ruta is fine.

  fs.writeFileSync(fileOtp, txt, 'utf8');
  console.log('Fixed OTP');
}

const fileRol = 'apps-moviles/app-motor-j2/app/editor-rol.tsx';
if (fs.existsSync(fileRol)) {
  let txt = fs.readFileSync(fileRol, 'utf8');
  txt = txt.replace(
    /style=\s*\{\s*\[\s*styles\.inputCell\s*,\s*\{\s*color:\s*theme\.text/g, 
    "style={[styles.inputCell, { color: '#0f172a'"
  );
  txt = txt.replace(
    /hasWrittenPax \? \{ color: theme\.text/g, 
    "hasWrittenPax ? { color: '#0f172a'"
  );
  fs.writeFileSync(fileRol, txt, 'utf8');
  console.log('Fixed Rol');
}
