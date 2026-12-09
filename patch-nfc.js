const fs = require('fs');

const path = './apps-moviles/app-motor-j2/app/editor-treal.tsx';
let content = fs.readFileSync(path, 'utf8');

// 1. Remove import
content = content.replace(/import NfcManager.*?;/g, '// Removed NFC');

// 2. Remove NfcManager.start()
content = content.replace(/NfcManager\.start\(\).*?;/g, '// NfcManager.start() removed');

// 3. Stub startNfcScan body
content = content.replace(
  /const startNfcScan = async \(\) => \{[\s\S]*?NfcManager\.cancelTechnologyRequest\(\);\s*setIsNfcScanning\(false\);\s*\}/g,
  `const startNfcScan = async () => {
    alert("Próximamente: Escaneo por Código QR con Cámara. NFC Desactivado.");
  }`
);

// 4. Change button text from "Firmar Tarjeta NFC" to "Escanear QR Unidad"
content = content.replace(/'Firmar Tarjeta NFC'/g, "'Escanear QR Unidad'");
content = content.replace(/name="wifi"/g, 'name="camera"');

fs.writeFileSync(path, content);
console.log('Patched editor-treal.tsx successfully');
