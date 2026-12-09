const fs = require('fs');
const files = [
  'apps-moviles/app-motor-j2/app/editor-otp.tsx',
  'apps-moviles/app-motor-j2/app/editor-rol.tsx'
];

files.forEach(file => {
  if (fs.existsSync(file)) {
    let txt = fs.readFileSync(file, 'utf8');
    txt = txt.replace(/color:\s*isDarkMode\s*\?\s*theme\.background\s*:\s*'#0f172a'/g, "color: isDarkMode ? theme.background : theme.text");
    fs.writeFileSync(file, txt, 'utf8');
    console.log('Fixed', file);
  }
});
