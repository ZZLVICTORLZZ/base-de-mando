const fs = require('fs');
const file = 'apps-moviles/app-motor-j2/app/editor-otp.tsx';
if (fs.existsSync(file)) {
  let txt = fs.readFileSync(file, 'utf8');

  // Revert RUTA text color to default (MEX=Green, REY=Red)
  txt = txt.replace(/color:\s*isLagos\s*\?\s*'#1D4ED8'\s*:\s*\(([^)]+)\)/g, "color: $1");

  fs.writeFileSync(file, txt, 'utf8');
  console.log('Fixed RUTA colors');
}
