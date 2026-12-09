const fs = require('fs');

function fixFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  let txt = fs.readFileSync(filePath, 'utf8');

  // 1. Fix FrecModal and ObsModal text color
  txt = txt.replace(/color:\s*theme\.text,\s*padding:\s*18,\s*fontSize:\s*24/g, "color: '#0f172a', padding: 18, fontSize: 24");
  txt = txt.replace(/color:\s*theme\.text,\s*padding:\s*18,\s*fontSize:\s*16/g, "color: '#0f172a', padding: 18, fontSize: 16");

  // 2. Fix Export view text colors
  // The export view is inside <ViewShot...
  const parts = txt.split('<ViewShot');
  if (parts.length > 1) {
    // Process only the content inside ViewShot
    let viewShotContent = parts[1];
    
    // Replace theme.text with '#0f172a' everywhere inside ViewShot
    viewShotContent = viewShotContent.replace(/color:\s*theme\.text/g, "color: '#0f172a'");
    
    // Also, Sistema Saturno V | Elaboró uses theme.text, already handled.
    // Replace any remaining color: '#fff' in ViewShot to '#0f172a' just in case
    // No, maybe there are icons. Feather uses color="#fff". But the export table uses text nodes.
    
    // Reassemble
    txt = parts[0] + '<ViewShot' + viewShotContent;
  }
  
  // Also fix checkboxes in FrecModal where it uses isDarkMode ? theme.background : theme.text
  // "color: isDarkMode ? theme.background : theme.text" -> "color: isDarkMode ? theme.background : '#0f172a'"
  txt = txt.replace(/color:\s*isDarkMode\s*\?\s*theme\.background\s*:\s*theme\.text/g, "color: isDarkMode ? theme.background : '#0f172a'");

  fs.writeFileSync(filePath, txt, 'utf8');
  console.log('Fixed', filePath);
}

fixFile('apps-moviles/app-motor-j2/app/editor-otp.tsx');
fixFile('apps-moviles/app-motor-j2/app/editor-rol.tsx');
