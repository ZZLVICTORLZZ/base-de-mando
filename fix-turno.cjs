const fs = require('fs');

function fixRenderTurnoIndicator(filePath) {
  if (!fs.existsSync(filePath)) return;
  let txt = fs.readFileSync(filePath, 'utf8');

  // Change signature
  txt = txt.replace(
    /const renderTurnoIndicator = \(row: any, isDark: boolean = false\) => \{/g,
    "const renderTurnoIndicator = (row: any, isDark: boolean = false, isExport: boolean = false) => {"
  );

  // Update plain Text tag
  txt = txt.replace(
    /<Text style=\{\[styles\.td, \{ fontWeight: 'bold' \}, isDark && \{ color: theme\.background \}\]\}>\{row\.no\}<\/Text>/g,
    "<Text style={[styles.td, { fontWeight: 'bold' }, isDark && { color: theme.background }, isExport && { color: '#0f172a' }]}>{row.no}</Text>"
  );

  // Update filled box Text tag styles
  // The original has:
  // styles.td,
  // { fontWeight: 'bold', fontSize: 13, zIndex: 1 },
  // isDark && { color: theme.background },
  // (!isDark && fillHeight === '100%') && { color: theme.headerText },
  
  // We can insert `isExport && { color: '#0f172a' },` after `isDark && { color: theme.background },`
  txt = txt.replace(
    /isDark && \{ color: theme\.background \},/g,
    "isDark && { color: theme.background },\n              isExport && { color: '#0f172a' },"
  );

  // Update calls in Export View
  // {renderTurnoIndicator(row, false)} -> {renderTurnoIndicator(row, false, true)}
  // Only inside ViewShot!
  const parts = txt.split('<ViewShot');
  if (parts.length > 1) {
    let viewShotContent = parts[1];
    viewShotContent = viewShotContent.replace(/\{renderTurnoIndicator\(row,\s*false\)\}/g, "{renderTurnoIndicator(row, false, true)}");
    txt = parts[0] + '<ViewShot' + viewShotContent;
  }

  fs.writeFileSync(filePath, txt, 'utf8');
  console.log('Fixed renderTurnoIndicator in', filePath);
}

fixRenderTurnoIndicator('apps-moviles/app-motor-j2/app/editor-otp.tsx');
fixRenderTurnoIndicator('apps-moviles/app-motor-j2/app/editor-rol.tsx');
