const fs = require('fs');
const file = 'apps-moviles/app-motor-j2/app/(tabs)/rd.tsx';
if (fs.existsSync(file)) {
  let txt = fs.readFileSync(file, 'utf8');

  // Limit ECO cell to 4 digits in rd.tsx
  txt = txt.replace(/(<TextInput[^>]*value=\{row\.eco\}|value=\{row\.eco || ''\})/g, (match) => {
    if (!match.includes('maxLength')) {
      return match.replace('<TextInput', '<TextInput maxLength={4}');
    }
    return match;
  });

  fs.writeFileSync(file, txt, 'utf8');
  console.log('Fixed rd.tsx');
}
