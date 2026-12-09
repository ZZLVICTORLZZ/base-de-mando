const fs = require('fs');
const path = require('path');

const files = [
  'apps-moviles/app-motor-j2/app/editor-incidencias.tsx',
  'apps-moviles/app-motor-j2/app/editor-rol.tsx',
  'apps-moviles/app-motor-j2/app/editor-treal.tsx'
];

files.forEach(file => {
  const fullPath = path.join(__dirname, file);
  if (fs.existsSync(fullPath)) {
    let content = fs.readFileSync(fullPath, 'utf8');
    
    // Replace the specific container background colors
    content = content.replace(/backgroundColor:\s*['"]#FDF8ED['"]/g, "backgroundColor: '#FFFFFF'");
    // Also check if there's any '#F5F5DC' in a View that looks like a container padding: 30
    content = content.replace(/backgroundColor:\s*['"]#F5F5DC['"](\s*,\s*padding:\s*30)/g, "backgroundColor: '#FFFFFF'$1");

    fs.writeFileSync(fullPath, content);
    console.log(`Updated ${file}`);
  }
});
