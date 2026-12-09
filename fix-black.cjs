const fs = require('fs');

const fileOtp = 'apps-moviles/app-motor-j2/app/editor-otp.tsx';
if (fs.existsSync(fileOtp)) {
  let txt = fs.readFileSync(fileOtp, 'utf8');

  // Revert HORARIO, ECO, PAX to black/blue
  txt = txt.replace(
    /color:\s*themeName\s*===\s*'neon'\s*\?\s*'#FFFFFF'\s*:\s*'#000080'/g,
    "color: '#000080'"
  );
  txt = txt.replace(
    /color:\s*themeName\s*===\s*'neon'\s*\?\s*'#FFFFFF'\s*:\s*'#0f172a',\s*fontWeight:\s*'bold'/g,
    "color: '#0f172a', fontWeight: 'bold'"
  );

  fs.writeFileSync(fileOtp, txt, 'utf8');
  console.log('Fixed OTP fields to black.');
}
