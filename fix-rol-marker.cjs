const fs = require('fs');
const file = 'apps-moviles/app-motor-j2/app/editor-rol.tsx';
if (fs.existsSync(file)) {
  let txt = fs.readFileSync(file, 'utf8');
  txt = txt.replace(
    /colorCircleActive:\s*\{\s*borderWidth:\s*3,\s*borderColor:\s*theme\.text,\s*transform:\s*\[\{\s*scale:\s*1\.2\s*\}\]\s*\}/g, 
    "colorCircleActive: { borderWidth: 3, borderColor: '#0f172a', transform: [{ scale: 1.2 }] }"
  );
  fs.writeFileSync(file, txt, 'utf8');
  console.log('Fixed editor-rol.tsx');
}
