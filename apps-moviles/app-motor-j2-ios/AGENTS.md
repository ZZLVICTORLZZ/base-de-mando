# Motor J2 — VERSIÓN EXCLUSIVA IPHONE / NAVEGADOR WEB (PWA)

- Esta carpeta (`apps-moviles/app-motor-j2-ios`) es **exclusivamente para la versión iPhone / Navegador Web PWA** (`https://app-motor-j2.expo.app`).
- **NO** ejecutar `eas update` ni `eas build --platform android` desde esta carpeta.
- Los cambios realizados aquí **NO afectan** al código, dependencias ni APK de Android (`apps-moviles/app-motor-j2`).
- Publicar únicamente mediante `npx expo export --platform web && npx eas-cli deploy --prod` y **siempre pidiendo confirmación al usuario tras revisar en local**.
- Puerto local de desarrollo: `8082` (`http://localhost:8082`).
