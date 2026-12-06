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

La opción «Restablecer datos de demostración» requiere confirmación y una lectura válida, y se ofrece al administrador demo de la empresa activa. `restablecer(empresaId, revision)` lee y comprueba la revisión dentro de la misma transacción que escribe el resultado; devuelve los dos contextos y la nueva revisión solo al confirmar. No acepta una instantánea arbitraria ni permite recuperar datos dañados mediante un borrado global. No es un permiso de servidor.

Alcance: reemplaza exclusivamente los registros operativos de la empresa activa (incluidos archivos, versiones e historial), elimina sus revisiones locales y restablece sus configuraciones de módulos (`empresaId:clave`) al estado inicial vacío. Conserva íntegramente identidad y perfil de empresas, personas/usuarios, sedes, procesos (incluidos adjuntos), puestos y permisos: son la estructura que sostiene las referencias de ambos contextos, no se reinician con esta operación. Conserva otros registros, configuraciones, archivos y revisiones de empresas ajenas y claves de configuración compartidas. Norte recupera sus ejemplos; Costa y empresas creadas por el usuario sin semilla quedan vacías en módulos, conservando su estructura y la selección actual. Nunca se trasladan a Norte ni se recrea su administrador.

No se descartan cambios pendientes: el enlace espera la cola de escritura y exige resolver errores antes de restablecer. Si falla, no sustituye los contextos. Cancelar no modifica nada. Si la estructura actual ya no contiene destinos requeridos por los ejemplos, existen IDs duplicados o referencias conservadas a registros que desaparecerían, se bloquea toda la transacción. La comprobación conservadora cubre IDs y listas separadas por `|`, incluso en configuraciones e historial; no interpreta identificadores ocultos en texto libre o archivos. Nuevos modelos de referencia requieren ampliar la validación antes de permitir su restablecimiento. No hay borrado global alternativo. Las preferencias no sensibles de localStorage y otros orígenes/perfiles no cambian. Las pestañas desactualizadas reciben conflicto al guardar o restablecer, incluso si trabajan en otra empresa, porque la revisión corresponde a la instantánea completa.

El esquema de datos actual es 2. La migración 1 → 2 agrega `modulos.revisiones` vacío cuando falta, conservando los demás datos. La migración se valida y confirma atómicamente antes de exponerla. Versiones futuras, formatos dañados o referencias estructurales inválidas se rechazan sin sembrar ni borrar. Las migraciones futuras deben ser explícitas, consecutivas y probadas; cambiar la estructura física requiere incrementar `VERSION_BD_DEMO` y ampliar `onupgradeneeded`.

## Seguridad y límites

No se persisten los formularios de contraseña. El codificador rechaza claves explícitas de credenciales/tokens. No puede reconocer datos reales o secretos introducidos en texto libre ni dentro de archivos: la demo exige que todo contenido sea ficticio. Los datos están accesibles para el perfil del navegador y código del mismo origen, sin cifrado ni garantía de aislamiento de producción.

El navegador puede denegar acceso, agotar la cuota, borrar los datos por configuración o finalizar una sesión privada. El origen (protocolo, host y puerto) y el perfil determinan qué copia se recupera. No hay respaldo externo. Se escribe una instantánea completa por cambio confirmado de estado; es una decisión para el volumen demo, no para grandes bases de producción. Un cierre forzado antes de finalizar el guardado puede perder el último cambio, aunque la copia previa siga íntegra.

## Verificación

`node scripts/comprobar-persistencia-demo.cjs` usa `fake-indexeddb` (solo dependencia de desarrollo) y los contextos reales para probar inicialización concurrente, CRUD/archivo, reapertura de conexiones/contextos, archivos/versiones, empresa, migración, cuota con rollback y reintento, formatos incompatibles, credenciales y reset atómico. `node scripts/comprobar-enlace-persistencia.cjs` prueba el enlace React con un arnés de hooks: espera inicial, cola, avisos, bloqueo, reintento, cierre con cambios pendientes y confirmación/cancelación. Estas simulaciones no acreditan persistencia en disco tras cerrar un navegador real ni presentación visual.

Pendiente de Chromium disponible: crear/editar/eliminar, descargar adjuntos tras recargar y cerrar/reabrir el navegador, cancelar/confirmar reset, cambiar empresas, revisar móvil y provocar fallos de almacenamiento. Consultar [ESTADO-PROYECTO.md](../ESTADO-PROYECTO.md) para resultados y límites vigentes.

### Prueba manual pendiente en Chromium

El 5 de diciembre de 2026 el conector devolvió `The browser access host is unavailable`; no se verificaron recarga, cierre/reapertura o descargas en un navegador real.

1. En un origen/perfil de pruebas, crear registros y adjuntos ficticios distinguibles en Norte y Costa y una configuración de módulos en cada una. Esperar «Cambios guardados»; anotar nombres, cantidades y contenido de archivos.
2. Abrir el restablecimiento como administrador de Norte. Verificar el nombre y alcance, cancelar y comprobar que nada cambia. Confirmarlo después: aparecen los ejemplos iniciales sin duplicados y las configuraciones propias vuelven al inicio; identidad, estructura y Costa permanecen iguales. Repetir y comparar cantidades e IDs.
3. Crear una empresa nueva y sus registros ficticios. Restablecerla: permanece su identidad, administrador y estructura, pero no quedan registros operativos ni aparecen ejemplos de Norte. Cambiar a otras empresas y comprobar registros, configuraciones y descargas.
4. Recargar; cerrar todas las ventanas del navegador y reabrir el mismo origen/perfil. Verificar datos y descargar adjuntos (también versiones y archivos homónimos) de la empresa que no se restableció. Comparar el contenido, no solo el nombre.
5. Abrir dos pestañas con la misma revisión. Guardar en A y después editar o restablecer en B: B debe mostrar conflicto, sin sobrescribir A. Conservar manualmente cambios pendientes antes de recargar B. Repetir con restablecimiento en A. Comprobar avisos y confirmación en escritorio y móvil.

Las pruebas automáticas cubren además rollback por cuota, referencias compartidas y estructura incompatible, dos restablecimientos concurrentes y la ausencia del botón antes de recuperar una copia válida; no sustituyen este recorrido real.
