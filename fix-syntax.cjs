const fs = require('fs');

const files = [
  'apps-moviles/app-motor-j2/app/editor-otp.tsx',
  'apps-moviles/app-motor-j2/app/editor-rol.tsx'
];

files.forEach(file => {
  if (fs.existsSync(file)) {
    let txt = fs.readFileSync(file, 'utf8');
    txt = txt.replace(/color:\s*'#0f172a'Muted/g, 'color: theme.textMuted');
    
    // Also, my attempt to restore the StyleSheet broke because I did:
    // originalTxt.replace(/title:\s*\{\s*fontSize:\s*16,\s*fontWeight:\s*'600',\s*color:\s*'#0f172a'/g, "title: { fontSize: 16, fontWeight: '600', color: theme.text");
    // Let's just fix the remaining ones in StyleSheet.
    // title: { fontSize: 16, fontWeight: '600', color: '#0f172a' } -> color: theme.text
    txt = txt.replace(/title:\s*\{\s*fontSize:\s*16,\s*fontWeight:\s*'600',\s*color:\s*'#0f172a'/g, "title: { fontSize: 16, fontWeight: '600', color: theme.text");
    txt = txt.replace(/td:\s*\{\s*color:\s*'#0f172a'/g, "td: { color: theme.text");
    txt = txt.replace(/modalTitle:\s*\{\s*color:\s*'#0f172a'/g, "modalTitle: { color: theme.text");
    
    fs.writeFileSync(file, txt, 'utf8');
    console.log('Fixed syntax in', file);
  }
});
