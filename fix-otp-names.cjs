const fs = require('fs');
const path = require('path');

const replacementLogic = `let words = name.trim().split(' ');
                            if (words.length > 1) {
                              let last = words[words.length - 1];
                              let prev = words.slice(0, words.length - 1).join('').toLowerCase();
                              if (last.includes('_') || (last === last.toLowerCase() && words.length > 2) || prev.includes(last.toLowerCase()) || last.toLowerCase().includes(prev)) {
                                words.pop();
                              }
                            }
                            return words.join(' ');`;

const fileOtp = 'apps-moviles/app-motor-j2/app/editor-otp.tsx';
if (fs.existsSync(fileOtp)) {
  let txt = fs.readFileSync(fileOtp, 'utf8');
  txt = txt.replace(
    /\/\/\s*To fix double names like "Juan Perez JuanPerez"[\s\S]*?return name;/g,
    replacementLogic
  );
  fs.writeFileSync(fileOtp, txt, 'utf8');
  console.log('Fixed OTP names.');
}

const fileRol = 'apps-moviles/app-motor-j2/app/editor-rol.tsx';
if (fs.existsSync(fileRol)) {
  let txt = fs.readFileSync(fileRol, 'utf8');
  txt = txt.replace(
    /\/\/\s*To fix double names like "Juan Perez JuanPerez"[\s\S]*?return name;/g,
    replacementLogic
  );
  fs.writeFileSync(fileRol, txt, 'utf8');
  console.log('Fixed ROL names.');
}
