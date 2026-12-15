# Los Risas para Android

Aplicación Android instalable que abre el servicio oficial de Los Risas en una WebView segura.
No crea otro backend ni duplica las cuentas: utiliza https://los-risas-familia-2xzf.onrender.com.

## Compilar
Desde la raíz del repositorio:
`gradle -p android-app :app:assembleDebug`

El APK de pruebas se genera en:
`android-app/app/build/outputs/apk/debug/app-debug.apk`

La compilación automática se ejecuta al modificar android-app/ o manualmente desde GitHub Actions, workflow "Los Risas Android APK". Descarga el artefacto "los-risas-android-apk".
