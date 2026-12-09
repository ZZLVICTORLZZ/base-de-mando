const fs = require('fs');

const otpFile = 'apps-moviles/app-motor-j2/app/editor-otp.tsx';
if (fs.existsSync(otpFile)) {
  let txt = fs.readFileSync(otpFile, 'utf8');

  // Change Elaboró to Tablerista
  txt = txt.replace(/Sistema Saturno V \| Elaboró:/g, 'Sistema Saturno V | Tablerista:');
  
  // Revert the split logic to just use the name as it is
  const nameLogicOld = `let name = creadorName.replace('[OTP] ', '').trim();
                            if (!name || name.toLowerCase() === 'tablerista') return 'Emiliano';
                            // If name has spaces (e.g. "Nombre Completo Nombre_ID"), grab only the last part (the ID)
                            if (name.includes(' ')) {
                              const parts = name.split(' ');
                              name = parts[parts.length - 1];
                            }
                            return name;`;
                            
  const nameLogicNew = `let name = creadorName.replace('[OTP] ', '').trim();
                            if (!name || name.toLowerCase() === 'tablerista') return 'Emiliano';
                            // If the name is literally "Nombre Completo Nombre_ID" (duplicated words), we can deduplicate it if needed.
                            // But since the user complained about "Emiliano R" becoming "R", we will just print the full name.
                            // To fix double names like "Juan Perez JuanPerez", we could do a smart deduplication, but 
                            // it's safer to just print what is stored. The user can fix their profile name.
                            return name;`;
                            
  txt = txt.replace(nameLogicOld, nameLogicNew);
  
  // Just in case formatting changed:
  txt = txt.replace(/\/\/ If name has spaces.*?name = parts\[parts\.length - 1\];\s*\}/gs, "");

  fs.writeFileSync(otpFile, txt, 'utf8');
  console.log('Fixed OTP elaboro and name logic.');
}

const rolFile = 'apps-moviles/app-motor-j2/app/editor-rol.tsx';
if (fs.existsSync(rolFile)) {
  let txt = fs.readFileSync(rolFile, 'utf8');

  // Change Elaboró to Tablerista
  txt = txt.replace(/Elaboró:/g, 'Tablerista:');

  fs.writeFileSync(rolFile, txt, 'utf8');
  console.log('Fixed ROL elaboro.');
}
