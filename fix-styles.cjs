const fs = require('fs');
const file = 'apps-moviles/app-motor-j2/app/editor-otp.tsx';
if (fs.existsSync(file)) {
  let txt = fs.readFileSync(file, 'utf8');

  // Fix StyleSheet which accidentally got isLagos
  const styleStart = txt.indexOf('function getStyles(theme: any)');
  if (styleStart !== -1) {
    let beforeStyles = txt.substring(0, styleStart);
    let afterStyles = txt.substring(styleStart);
    
    // revert the bad replace inside styles
    afterStyles = afterStyles.replace(/color:\s*isLagos\s*\?\s*'#1D4ED8'\s*:\s*'#0f172a'/g, "color: '#0f172a'");
    
    fs.writeFileSync(file, beforeStyles + afterStyles, 'utf8');
    console.log('Fixed styles.');
  }
}
