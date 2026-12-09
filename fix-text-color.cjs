const fs = require('fs');

const files = [
  'apps-moviles/app-motor-j2/app/editor-otp.tsx',
  'apps-moviles/app-motor-j2/app/editor-rol.tsx'
];

files.forEach(file => {
  if (fs.existsSync(file)) {
    let txt = fs.readFileSync(file, 'utf8');
    
    // Cambiar color a negro/azul oscuro (#0f172a) en lugar de blanco (#fff) para contraste
    txt = txt.replace(/row\.color\s*&&\s*\{\s*color:\s*'#fff'/g, "row.color && { color: '#0f172a'");
    txt = txt.replace(/row\.color\s*&&\s*\{\s*backgroundColor:\s*row\.color,\s*color:\s*'#fff'/g, "row.color && { backgroundColor: row.color, color: '#0f172a'");

    fs.writeFileSync(file, txt, 'utf8');
    console.log('Fixed', file);
  }
});
