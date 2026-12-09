const fs = require('fs');

const files = [
  'apps-moviles/app-motor-j2/app/editor-otp.tsx',
  'apps-moviles/app-motor-j2/app/editor-rol.tsx'
];

files.forEach(file => {
  if (fs.existsSync(file)) {
    let txt = fs.readFileSync(file, 'utf8');

    // Extraemos la función renderTurnoIndicator entera y la reescribimos
    const startIdx = txt.indexOf('const renderTurnoIndicator =');
    const endIdx = txt.indexOf('  if (loading) {', startIdx);
    
    if (startIdx !== -1 && endIdx !== -1) {
      const newFunc = `const renderTurnoIndicator = (row: any, isDark: boolean = false, isExport: boolean = false) => {
    const ecoClean = String(row.eco || '').replace(/[^0-9]/g, '');
    const unitCap = ecoClean ? (unidadesMap[ecoClean] || 0) : 0;
    const hasWrittenPax = row.pax !== undefined && row.pax !== null && String(row.pax).trim() !== '';
    const paxNum = hasWrittenPax ? parseInt(String(row.pax).replace(/[^0-9]/g, '')) : NaN;

    let fillHeight = '0%';
    let fillColor = 'transparent';
    let showBox = false;

    if (hasWrittenPax && !isNaN(paxNum) && unitCap > 0) {
      showBox = true;
      if (paxNum >= unitCap) {
        fillHeight = '100%';
        fillColor = '#10b981';
      } else if (paxNum >= unitCap * 0.75) {
        fillHeight = '75%';
        fillColor = '#f97316';
      } else if (paxNum >= unitCap * 0.5) {
        fillHeight = '50%';
        fillColor = '#f59e0b';
      } else {
        fillHeight = '25%';
        fillColor = '#ef4444';
      }
    }

    return (
      <View style={{ flex: 0.4, alignItems: 'center', justifyContent: 'center' }}>
        {showBox ? (
          <View style={{
            width: 28,
            height: 24,
            borderRadius: 4,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: isDark ? '#555' : '#CBD5E1',
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: isDark ? '#262626' : theme.headerText,
            position: 'relative'
          }}>
            <View style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: fillHeight as any,
              backgroundColor: fillColor
            }} />
            <Text style={[
              styles.td,
              { 
                fontWeight: 'bold', 
                fontSize: 13, 
                zIndex: 1,
                color: '#fff',
                textShadowColor: 'rgba(0, 0, 0, 0.6)',
                textShadowOffset: { width: 0, height: 1 },
                textShadowRadius: 2
              }
            ]}>
              {row.no}
            </Text>
          </View>
        ) : (
          <Text style={[
            styles.td, 
            { fontWeight: 'bold' }, 
            isDark && { color: theme.background },
            isExport && { color: '#0f172a' }
          ]}>
            {row.no}
          </Text>
        )}
      </View>
    );
  };

`;
      txt = txt.substring(0, startIdx) + newFunc + txt.substring(endIdx);
      fs.writeFileSync(file, txt, 'utf8');
      console.log('Updated renderTurnoIndicator in', file);
    }
  }
});
