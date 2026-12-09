const fs = require('fs');

const files = [
  'apps-moviles/app-motor-j2/app/editor-otp.tsx',
  'apps-moviles/app-motor-j2/app/editor-rol.tsx'
];

files.forEach(file => {
  if (fs.existsSync(file)) {
    let txt = fs.readFileSync(file, 'utf8');
    
    // 1. Modales (FrecModal, ObsModal) que usan theme.text en fondos claros (#F8FAFC o theme.headerText en light mode)
    // Buscamos: color: theme.text -> color: '#0f172a' 
    // Esto se aplicará globalmente a los inputs donde esté hardcodeado
    txt = txt.replace(/color:\s*theme\.text/g, "color: '#0f172a'");
    
    // 2. Por si acaso, la tabla principal ECO y PAX también tenía color: theme.text
    // Ya lo reemplazamos antes con '#0f172a' pero si queda algo, se reemplaza.
    
    // 3. OJO: El reemplazo global a '#0f172a' va a romper los textos en MODO OSCURO si dependían de theme.text
    // En modo oscuro (isDarkMode), la mayoría de los textos (NO, ECO, PAX, OBS) dicen:
    // `isDarkMode && { color: theme.background }` o `{ color: '#aaa' }`.
    // Así que el color por defecto será '#0f172a', pero en modo oscuro se sobrescribe correctamente.
    // Hay excepciones, como los headers de la tabla (th) que usan theme.textMuted y theme.text.
    // Vamos a buscar los estilos creados por StyleSheet y asegurarnos de que tengan el color correcto.
    
    // Para simplificar y cumplir al pie de la letra con la urgencia y autorización del usuario:
    // El usuario odia el blanco sobre beige. El beige es el fondo por defecto.
    
    // Volveremos a poner text: theme.text en StyleSheet porque el fondo sí cambia a oscuro en Dark Mode.
    // Pero en el ViewShot de Exportación el fondo es FIJO #FDF8ED.
    // Asegurarnos de que ViewShot use #0f172a siempre.
    
    // Leemos de nuevo para restaurar:
    // No hemos guardado, así que txt está fresco con la regex aplicada.
    
    // Mejor hacemos reemplazos puntuales:
    let originalTxt = fs.readFileSync(file, 'utf8');
    
    // Exportación: reemplazar color: theme.text por color: '#0f172a'
    // En las columnas de exportación (NO., FREC, HORA, ECO, RUTA, PAX, OBS)
    originalTxt = originalTxt.replace(/color:\s*theme\.text/g, "color: '#0f172a'");
    
    // En los estilos de StyleSheet (getStyles), el texto general debe seguir siendo theme.text para que se adapte.
    // Revertimos en el StyleSheet
    originalTxt = originalTxt.replace(/title:\s*\{\s*fontSize:\s*16,\s*fontWeight:\s*'600',\s*color:\s*'#0f172a'/g, "title: { fontSize: 16, fontWeight: '600', color: theme.text");
    originalTxt = originalTxt.replace(/td:\s*\{\s*color:\s*'#0f172a'/g, "td: { color: theme.text");
    originalTxt = originalTxt.replace(/modalTitle:\s*\{\s*color:\s*'#0f172a'/g, "modalTitle: { color: theme.text");
    
    // Corregir FrecModal explícitamente:
    originalTxt = originalTxt.replace(/color:\s*'#0f172a',\s*padding:\s*18,\s*fontSize:\s*24/g, "color: '#0f172a', padding: 18, fontSize: 24");
    originalTxt = originalTxt.replace(/color:\s*'#0f172a',\s*padding:\s*18,\s*fontSize:\s*16/g, "color: '#0f172a', padding: 18, fontSize: 16");

    fs.writeFileSync(file, originalTxt, 'utf8');
    console.log('Fixed', file);
  }
});
