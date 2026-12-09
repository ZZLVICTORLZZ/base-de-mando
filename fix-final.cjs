const fs = require('fs');

const fileOtp = 'apps-moviles/app-motor-j2/app/editor-otp.tsx';
if (fs.existsSync(fileOtp)) {
  let txt = fs.readFileSync(fileOtp, 'utf8');

  // 1. Change Lagos 2 baseColor from Red to Blue
  txt = txt.replace(/return '#990000'; \/\/ Rojo oscuro \/ Carmesí/g, "return '#1D4ED8'; // Azul (Lagos 2)");
  txt = txt.replace(/return '#990000';/g, "return '#1D4ED8';");

  // 2. Fix Double Name ("nombre completo y nombre id") in Export
  // Replace the render logic for creadorName
  const nameLogicOld = `const name = creadorName.replace('[OTP] ', '').trim();
                            if (!name || name.toLowerCase() === 'tablerista') return 'Emiliano';
                            return name;`;
  
  const nameLogicNew = `let name = creadorName.replace('[OTP] ', '').trim();
                            if (!name || name.toLowerCase() === 'tablerista') return 'Emiliano';
                            // If name has spaces (e.g. "Nombre Completo Nombre_ID"), grab only the last part (the ID)
                            if (name.includes(' ')) {
                              const parts = name.split(' ');
                              name = parts[parts.length - 1];
                            }
                            return name;`;
  
  if (txt.includes("return name;")) {
     txt = txt.replace(nameLogicOld, nameLogicNew);
  } else {
     // Fallback if formatting is slightly different
     txt = txt.replace(/const name = creadorName\.replace\('\[OTP\] ', ''\)\.trim\(\);\s*if \(\!name \|\| name\.toLowerCase\(\) === 'tablerista'\) return 'Emiliano';\s*return name;/g, nameLogicNew);
  }

  fs.writeFileSync(fileOtp, txt, 'utf8');
  console.log('Fixed OTP baseColor and double name.');
}
