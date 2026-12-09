const fs = require('fs');

const replacementLogic = `let words = name.trim().split(' ');
                            return words.length > 0 ? words[words.length - 1] : name;`;

const fileOtp = 'apps-moviles/app-motor-j2/app/editor-otp.tsx';
if (fs.existsSync(fileOtp)) {
  let txt = fs.readFileSync(fileOtp, 'utf8');
  txt = txt.replace(
    /let words = name\.trim\(\)\.split\(' '\);\s*if \(words\.length > 1\) \{[\s\S]*?return words\.join\(' '\);/g,
    replacementLogic
  );
  fs.writeFileSync(fileOtp, txt, 'utf8');
  console.log('Fixed OTP to only show ID.');
}

const fileRol = 'apps-moviles/app-motor-j2/app/editor-rol.tsx';
if (fs.existsSync(fileRol)) {
  let txt = fs.readFileSync(fileRol, 'utf8');
  txt = txt.replace(
    /let words = name\.trim\(\)\.split\(' '\);\s*if \(words\.length > 1\) \{[\s\S]*?return words\.join\(' '\);/g,
    replacementLogic
  );
  fs.writeFileSync(fileRol, txt, 'utf8');
  console.log('Fixed ROL to only show ID.');
}
