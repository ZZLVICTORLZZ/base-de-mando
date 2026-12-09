const fs = require('fs');
const path = require('path');

function replaceColorInFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  let txt = fs.readFileSync(filePath, 'utf8');

  // Replace `color: theme.background` inside `isDarkMode` checks
  txt = txt.replace(/color:\s*theme\.background/g, 'color: theme.text');
  
  // Replace `color: isDarkMode \? theme\.background`
  txt = txt.replace(/color:\s*isDarkMode\s*\?\s*theme\.background/g, 'color: isDarkMode ? theme.text');
  
  // Replace `color: hasWrittenPax \? theme\.background`
  txt = txt.replace(/color:\s*hasWrittenPax\s*\?\s*theme\.background/g, 'color: hasWrittenPax ? theme.text');

  fs.writeFileSync(filePath, txt, 'utf8');
  console.log('Fixed text colors in:', filePath);
}

const dir = 'apps-moviles/app-motor-j2/app';
replaceColorInFile(path.join(dir, 'editor-otp.tsx'));
replaceColorInFile(path.join(dir, 'editor-rol.tsx'));
