# Persistencia local de demostración

Autorizada para el frontend AYTANA el 4 de diciembre de 2026. Solo admite datos y archivos ficticios. No es una base de producción, un respaldo permanente ni una autenticación real.

## Arquitectura

- `modelo-demo.ts`: contrato asíncrono `AlmacenDemo` (`cargarOInicializar`, `guardar`, `restablecer`) y DTO de los dos contextos. Se puede implementar posteriormente mediante una API; no depende de React ni de IndexedDB.
- `indexeddb-demo.ts`: adaptador IndexedDB, base `aytana-demo`, versión física 1, almacén `instantaneas`, clave `demostracion`. Cada transacción guarda conjuntamente estructura y módulos, incluidas todas las empresas, configuraciones, revisiones, archivos e historial. No crea otro contexto ni un almacén de estado de negocio.
- `validacion-demo.ts`: validación de formato, identificadores únicos y vínculos de la estructura; codificación de Files como Blob + nombre, tipo y última modificación. Cada ocurrencia se conserva, también en versiones, procesos y archivos homónimos. Las reglas de negocio continúan en los contextos.
- `componentes/estructura/persistencia-demo.tsx`: conecta los contextos existentes, bloquea las pantallas hasta recuperar la copia local y serializa los guardados. Nunca accede a IndexedDB durante SSR. Los DTO pendientes de E/S son referencias transitorias, no una fuente adicional de datos.
- `datos-demo/estado-inicial.ts`: genera la demo una sola vez, dentro de la transacción de inicialización, o al confirmar el restablecimiento. Los registros eliminados y las colecciones vacías permanecen así después de recargar. Las fechas relativas solo se recalculan al inicializar/restablecer.

`localStorage` conserva únicamente la preferencia existente de días de próximos vencimientos. No contiene registros, archivos ni credenciales. Empresa y usuario demo seleccionados son referencias de simulación guardadas en IndexedDB, no una sesión autenticada.

## Consistencia y errores

Las operaciones existentes actualizan los contextos y se guardan automáticamente después del render. El aviso superior distingue recuperación, guardado pendiente, guardado confirmado y error. Solo la finalización de la transacción confirma persistencia. Si falla, se conserva la copia anterior en IndexedDB y el cambio pendiente en memoria; se bloquean nuevas interacciones y se ofrece reintentar. Se solicita aviso del navegador al cerrar con escrituras pendientes o fallidas, pero los navegadores pueden omitir ese aviso: esperar siempre a «Cambios guardados».

Cada escritura compara una revisión UUID dentro de la misma transacción. Una pestaña desactualizada recibe conflicto y no sobrescribe ni mezcla silenciosamente los datos. No hay sincronización automática entre pestañas: conservar manualmente cualquier trabajo pendiente antes de recargar la pestaña desactualizada. Reintentar un conflicto no fuerza la sobrescritura.

La opción «Restablecer datos de demostración» requiere confirmación y se ofrece al administrador demo. Si no se puede recuperar el almacenamiento, también está disponible como herramienta local de recuperación; no es un permiso de servidor. Sustituye atómicamente todas las empresas y módulos de este origen/perfil del navegador, incluidos adjuntos, configuraciones y cambios pendientes; retorna a Norte. Si falla, no cambia los contextos. Cancelar no modifica nada. Se conservan las preferencias no sensibles de localStorage. Otros navegadores y orígenes no se alteran; otras pestañas detectan conflicto al guardar.

El esquema de datos actual es 2. La migración 1 → 2 agrega `modulos.revisiones` vacío cuando falta, conservando los demás datos. La migración se valida y confirma atómicamente antes de exponerla. Versiones futuras, formatos dañados o referencias estructurales inválidas se rechazan sin sembrar ni borrar. Las migraciones futuras deben ser explícitas, consecutivas y probadas; cambiar la estructura física requiere incrementar `VERSION_BD_DEMO` y ampliar `onupgradeneeded`.

## Seguridad y límites

No se persisten los formularios de contraseña. El codificador rechaza claves explícitas de credenciales/tokens. No puede reconocer datos reales o secretos introducidos en texto libre ni dentro de archivos: la demo exige que todo contenido sea ficticio. Los datos están accesibles para el perfil del navegador y código del mismo origen, sin cifrado ni garantía de aislamiento de producción.

El navegador puede denegar acceso, agotar la cuota, borrar los datos por configuración o finalizar una sesión privada. El origen (protocolo, host y puerto) y el perfil determinan qué copia se recupera. No hay respaldo externo. Se escribe una instantánea completa por cambio confirmado de estado; es una decisión para el volumen demo, no para grandes bases de producción. Un cierre forzado antes de finalizar el guardado puede perder el último cambio, aunque la copia previa siga íntegra.

## Verificación

`node scripts/comprobar-persistencia-demo.cjs` usa `fake-indexeddb` (solo dependencia de desarrollo) y los contextos reales para probar inicialización concurrente, CRUD/archivo, reapertura de conexiones/contextos, archivos/versiones, empresa, migración, cuota con rollback y reintento, formatos incompatibles, credenciales y reset atómico. `node scripts/comprobar-enlace-persistencia.cjs` prueba el enlace React con un arnés de hooks: espera inicial, cola, avisos, bloqueo, reintento, cierre con cambios pendientes y confirmación/cancelación. Estas simulaciones no acreditan persistencia en disco tras cerrar un navegador real ni presentación visual.

Pendiente de Chromium disponible: crear/editar/eliminar, descargar adjuntos tras recargar y cerrar/reabrir el navegador, cancelar/confirmar reset, cambiar empresas, revisar móvil y provocar fallos de almacenamiento. Consultar [ESTADO-PROYECTO.md](../ESTADO-PROYECTO.md) para resultados y límites vigentes.
