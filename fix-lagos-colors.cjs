const fs = require('fs');
const file = 'apps-moviles/app-motor-j2/app/editor-otp.tsx';
if (fs.existsSync(file)) {
  let txt = fs.readFileSync(file, 'utf8');

  // 1. Revert general text to Black in Export Report
  txt = txt.replace(/color:\s*isLagos\s*\?\s*'#1D4ED8'\s*:\s*'#0f172a'/g, "color: '#0f172a'");

  // 2. Change Red ('#D22B2B') to Blue ('#1D4ED8') in Export Report ONLY
  const parts = txt.split('<ViewShot');
  if (parts.length > 1) {
    let viewShot = parts[1];
    
    // Replace '#D22B2B' with '#1D4ED8' (Blue) in the RUTA column
    viewShot = viewShot.replace(/#D22B2B/g, '#1D4ED8');

    txt = parts[0] + '<ViewShot' + viewShot;
  }

  fs.writeFileSync(file, txt, 'utf8');
  console.log('Fixed export colors.');
}
