const fs = require('fs');
const path = require('path');

function replaceInFile(filePath, searchStr, replaceStr) {
  let content = fs.readFileSync(filePath, 'utf8');
  if (content.includes(searchStr)) {
    content = content.replace(searchStr, replaceStr);
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Updated ${path.basename(filePath)}`);
  }
}

const editorOtp = 'apps-moviles/app-motor-j2/app/editor-otp.tsx';
const editorRol = 'apps-moviles/app-motor-j2/app/editor-rol.tsx';

const oldCircle = "colorCircle: { width: 32, height: 32, borderRadius: 16";
const newCircle = "colorCircle: { width: 24, height: 24, borderRadius: 12";

replaceInFile(editorOtp, oldCircle, newCircle);
replaceInFile(editorRol, oldCircle, newCircle);

console.log("Circles resized.");
