# Estado de AYTANA

## Inicio del diseño de datos PostgreSQL — 7 de diciembre de 2026

- Fase de diseño autorizada, sin implementación de PostgreSQL, Express, SQL ni migraciones. Auditoría y propuesta en [MODELO-DATOS.md](MODELO-DATOS.md): 24 módulos, 187 secciones del catálogo compuesto y 11 definiciones internas de Personas. Estos recuentos no representan tablas ni funcionalidades terminadas.
- Documentados estructura, registros genéricos, atributos/referencias, campos especializados, catálogos/configuraciones/cálculos, duplicidades y riesgos. Propuesta separada de cuenta, persona, membresía, roles globales/empresariales, puesto, permisos y entidades futuras de autenticación. Se mantiene pendiente aprobar cardinalidades, autorización y reglas de contratistas; no se inventa habilitación efectiva.
- Validación documental: conjunto y SHA-256 de las 105 fuentes de Graphify coincidentes, consulta focalizada de dependencias correcta; todas las secciones aparecen en el inventario, referencias declaradas resueltas y enlaces locales existentes. `git diff --check` correcto, con aviso previo LF/CRLF del login. No se repitieron pruebas funcionales/lint/build ni se regeneró Graphify: no se modificó código. Fuentes nuevas sin seguimiento fuera del grafo se revisaron directamente.
- Frontend, IndexedDB y cambios locales anteriores conservados. Sin commit ni push. Siguiente tarea concreta: revisar y aprobar las decisiones del apartado 10 de MODELO-DATOS, empezando por cuenta/persona/membresía, una empresa por usuario, rol global y relación contratista–empresa; después preparar el diseño lógico detallado del núcleo, todavía sin migraciones hasta autorización.

## Recuperación de contraseña demo — 7 de diciembre de 2026

- Corregido el enlace del login a `/recuperar-contrasena`; la ruta anterior `/recuperar-contraseña` no existía. La primera prueba Chromium también detectó 404 con una página de nombre acentuado, por lo que se utilizó la ruta ASCII comprobada.
- Nuevas páginas de recuperación y `/restablecer-contrasena-demo`, con componente compartido `componentes/acceso/recuperacion-demo.tsx` y estilos de acceso existentes. Validación de correo, campos obligatorios, longitud y coincidencia; confirmaciones explícitas de simulación y regreso al login. Los valores se eliminan del formulario al completar; no se envían correos, consultan cuentas ni modifican credenciales o contextos.
- Se conserva el aviso de almacenamiento local: el enlace global de persistencia sigue activo en el acceso. No se ocultaron avisos de seguridad o errores de almacenamiento ni se modificó su funcionamiento.
- Validaciones: lint sin errores (dos avisos previos en detalle-operativo y seguimiento); TypeScript y build correctos, incluidas ambas rutas nuevas. Chromium sobre build: navegación desde login, campos vacíos/correo inválido, contraseñas distintas/solo espacios, confirmaciones, retorno y acceso directo; sin errores JavaScript. Revisión visual en 1366 px y 375 px, sin desbordamiento horizontal. Comprobado que correo y contraseña de prueba no aparecen en IndexedDB, localStorage ni sessionStorage. Capturas temporales en `%TEMP%/aytana-recuperacion-escritorio.png` y `%TEMP%/aytana-recuperacion-movil.png`.
- Graphify actualizado una sola vez: 105 fuentes versionadas, 665 nodos, 2351 relaciones. Las tres fuentes nuevas sin seguimiento quedan fuera del grafo por diseño; no se añadieron al índice. Exploración focalizada de archivos de acceso conocidos. Sin commit ni push.
- Siguiente tarea del flujo, cuando se autorice backend: recuperación real con respuesta que no revele cuentas, envío de correo, tokens de uso único con caducidad, límites de intentos, hash seguro de contraseñas e invalidación de sesiones. La demo no acredita recuperación ni seguridad de autenticación reales. Los pendientes anteriores de almacenamiento real y dependencias permanecen separados.

## Última tarea: módulos 9–11

Actualizado: 5 de diciembre de 2026. Base de esta tarea: 380d2e8 en nero. Cambios locales sin commit ni push. [Tabla de los 21 apartados, cambios y pendientes](VERIFICACION-MODULOS-9-11.md); [auditoría histórica y seguimiento](AUDITORIA-FRONTEND.md).

- Bloque 9 verificado primero: permisos, fechas/horas, dependencias y tipos duplicados; seguimiento por año derivado de planes/resultados, preferencias y avisos locales. Presentación compartida en los tres módulos solicitados.
- Bloque 10: disponibilidad interna por fechas/permisos, consulta de las tres etapas, validador activo sin suplantación mediante selector, diseño/respuestas validados, edición de borradores según preferencia y referencias de packs/categorías. Stock conserva el mecanismo existente; moneda se muestra en el formulario sin convertir precios.
- Bloque 11: anonimato/contacto coherentes con configuración, responsable/plazo efectivos, investigaciones relacionadas y estadísticas filtradas. Seguimiento por código muestra únicamente estado/respuesta pública; no es un canal público seguro.
- Semilla relacionada solo en Norte mediante datos-demo/gestion-verificada.ts y crearEstadoDemo. Incluye resultado con archivo ficticio, proceso/solicitud, categoría/producto/movimiento y comunicación/investigación. No sobrescribe datos recuperados ni regenera eliminaciones. Costa y empresas nuevas conservan escenarios vacíos.

Archivos principales: contexto/modulos-demo.tsx; modulos/gestion-verificada.ts y formulario-digital.ts; pantalla-modulo, seguimiento, vista-consulta, formularios-dinamicos, portales, acciones-registro y documentos. Se reutilizan componentes del piloto sin crear contextos ni almacenes nuevos. La confirmación compartida de eliminación muestra dependencias; detalles de estos módulos conservan adjuntos descargables.

Validaciones ejecutadas:
- comprobar-modulos-9-11: correcto, reglas con proveedor real/hooks simulados y controladores JSX/FormData de ambos formularios. Los tres bloques tienen pruebas focalizadas; no acreditan todos los campos/recorridos visuales.
- comprobar-flujos: correcto tras asignar rol explícito al administrador del fixture. Regresiones de referencias, documentos, permisos, inventario y eliminación.
- comprobar-persistencia-demo y comprobar-enlace-persistencia: correctos. IndexedDB y ciclo React simulados en los scripts existentes; no equivale a cerrar/reabrir un navegador real.
- npm run lint: sin errores; avisos previos de img en detalle-operativo.tsx y hoyISO sin uso en seguimiento.tsx.
- npx tsc --noEmit: correcto tras corregir referencias JSX detectadas en la primera ejecución. npm run build: correcto, 19 páginas generadas. git diff --check: correcto.
- Graphify: update único completado, AST local/red bloqueada/sin LLM, 102 archivos, 651 nodos y 2262 aristas. Nuevos archivos sin seguimiento no están indexados; se revisaron directamente, sin añadirlos a Git para el grafo. No se midieron ahorros de tokens.

Limitaciones: navegador inaccesible (The browser access host is unavailable), sin capturas ni validación visual; pendientes escritorio/móvil, cancelaciones y descargas desde interfaz. La edición de respuestas históricas usa el diseño vigente; un versionado de formularios requiere alcance específico. El historial por registro no es un log inmutable ni seguridad de producción. Los tres módulos siguen pendientes de aceptación completa.

Siguiente tarea concreta: ejecutar el recorrido manual de VERIFICACION-MODULOS-9-11.md en Chromium accesible, una captura por módulo, comprobar también recarga/reapertura y adjuntos; corregir solo los defectos observados. No repetir auditoría general ni reconstruir persistencia. Las dependencias no se modificaron en esta tarea.

## Contexto y continuidad

AYTANA es una plataforma de gestión empresarial. La fase actual completa y valida el frontend en demostración; backend, API y base de datos requieren autorización expresa posterior. Stack: Next.js, React, TypeScript, Tailwind CSS y npm. Desarrollo: `nero`. Despliegue: `demo`; esta tarea no modifica esa rama.

Consultar primero [AGENTS.md](AGENTS.md), este archivo y las secciones pertinentes de [AUDITORIA-FRONTEND.md](AUDITORIA-FRONTEND.md). No repetir la auditoría ni la centralización del piloto sin una tarea que lo requiera.

## Estado de los 24 módulos

La [tabla de auditoría](AUDITORIA-FRONTEND.md#resumen-cuantitativo) es la referencia por módulo y apartado: 187 apartados, 48 funcionales demo, 102 parciales, 15 vacíos, 12 pendientes de confirmación y 10 no verificados, con corte del 3 de diciembre. Incorporar datos demo no cambia estas clasificaciones.

- Los 16 módulos generales son Organización, Personas, Documentos, Objetivos, Riesgos, Comunicaciones, Indicadores, No conformidades, Auditorías, Procesos digitales, Canal de denuncias, Proveedores, Clientes, Equipamientos, Proyectos y Ayuda. Conservan los avances y límites de la auditoría; se conservan sus flujos; la persistencia común ahora incluye sus registros y archivos.
- Los ocho módulos de contratistas son Indicadores, Proyectos, Trabajadores, Documentos generales, Conductores, Vehículos y maquinarias, Equipos y herramientas, y Comunicación con el cliente. Tienen operaciones demo, consultas derivadas y formularios pendientes según [CONTRATISTAS.md](componentes/modulos/CONTRATISTAS.md). Ninguno se declara íntegramente terminado.

## Últimos avances

- `f2343fe`: centralización visual del piloto de Proyectos de contratistas y correcciones de legibilidad, fechas, adjuntos, navegación y eliminación con dependencias.
- Escenario relacionado en `datos-demo/contratistas.ts`, incorporado al contexto existente: 3 proyectos, 10 fichas laborales, 3 conductores, 4 vehículos, 4 equipos, documentación implementada y 5 comunicados. Indicadores siguen derivados de los registros, sin métricas precalculadas.
- Las tres personas existentes de Norte se vinculan a fichas laborales sin crear cuentas. Las asignaciones viven exclusivamente en Proyectos. Solo se carga en `norte`; Costa y las nuevas empresas conservan contratistas vacíos. El tercer proyecto no tiene asignaciones ni documentos; la décima ficha no tiene documentos.
- Fechas relativas a la inicialización, archivos TXT descargables identificados como ficticios y estados precargados de evaluación. No se simulan autorizaciones efectivas. La información se recupera desde IndexedDB. Solo se reconstruye al inicializar el almacenamiento o confirmar el restablecimiento.

- Persistencia local autorizada: adaptador IndexedDB desacoplado, instantánea atómica de los dos contextos, adjuntos con metadatos, migración de esquema 1 → 2, revisión para conflictos entre pestañas y guardado ordenado. No se añaden contextos de negocio ni backend. Arquitectura y límites: [almacenamiento/README.md](almacenamiento/README.md).
- Aviso de almacenamiento demo, recuperación previa a montar las pantallas, estado de guardado, errores con bloqueo/reintento y restablecimiento confirmado de la empresa activa (corregido el 5 de diciembre; se conserva estructura y otras empresas). localStorage se limita a preferencias no sensibles.

## Estándar y componentes compartidos

Aplicar las secciones 6, 7 y 14 de [AGENTS.md](AGENTS.md). `presentacion-compartida.tsx` reúne encabezados, indicadores, filtros, tablas/tarjetas, estados vacíos, paginación y adjuntos; `formato-fechas.ts` formatea fechas. Reutilizar acciones, modales, selectores, archivos y formularios documentales existentes. La adopción incluye ahora los tres módulos 9–11 en el alcance documentado; no autoriza rediseñar los demás módulos.

## Fases y requisitos pendientes

1. Validar los recorridos demo y cerrar pendientes frontend conforme a la auditoría, sin equiparar compilación a validación visual.
2. Confirmar requisitos de negocio antes de implementar los once documentos pendientes de trabajadores, TREC, importación laboral, configuraciones propias, evaluación documental, cumplimiento global, habilitación efectiva y carga/respuesta de comunicados. Véanse [pendientes de contratistas](componentes/modulos/CONTRATISTAS.md#pendiente-de-confirmación--integración).
3. Solo tras autorización: backend/API, base de datos, autenticación y autorización del servidor, almacenamiento privado, trazabilidad e integraciones reales. Las restricciones frontend no constituyen seguridad de producción.

## Validaciones y límites

El último commit documenta pruebas del piloto, Chromium en escritorio/móvil, lint sin errores con dos avisos previos, TypeScript y build correctos. La auditoría fue estática y no ejecutó sus pruebas citadas. La cobertura visual del resto de módulos sigue siendo desigual.

Validación de la tarea de persistencia local:

- `npm.cmd run lint`: sin errores, con los dos avisos anteriores de imagen en `detalle-operativo.tsx` y variable no utilizada en `seguimiento.tsx`.
- `npx.cmd tsc --noEmit` y `npm.cmd run build`: correctos, incluida generación de las 19 páginas y prerender sin acceso prematuro a IndexedDB.
- `comprobar-persistencia-demo.cjs`: correcto con IndexedDB simulado y los contextos reales. Inicialización concurrente única, reapertura de conexiones/contextos, altas/edición/eliminación/archivo, archivos homónimos y versiones, referencias y empresas, migración, cuota/rollback/reintento, versiones futuras, formato inválido, credenciales y restablecimiento atómico.
- `comprobar-enlace-persistencia.cjs`: correcto. Arnés de hooks para carga previa a las pantallas, guardado automático/ordenado, estado de error/bloqueo/reintento, advertencia al salir y cancelación/confirmación de reset. No acredita presentación visual.
- Regresiones de Organización, flujos, Proyectos, Trabajadores, Clínica, Conductores, Vehículos, Equipos, Indicadores y datos de contratistas: correctas. Los arneses incorporan `useCallback` y las pruebas de datos restauran explícitamente el contexto; el contexto ya no siembra por su cuenta.
- `git diff --check`: correcto. No se ha hecho commit, push ni modificación de la rama `demo`; se conservan los cambios locales de la tarea anterior.
- Chromium sigue inaccesible: «The browser access host is unavailable». No se comprobaron recarga/cierre/reapertura de navegador real, descarga interactiva ni escritorio/móvil en esta sesión. Las pruebas de almacenamiento son simuladas, no evidencia de durabilidad en disco del navegador.
- `npm audit` detectó avisos en dependencias que ya existían: `cross-spawn` (crítico), `uuid` y `exceljs` (moderados). El lockfile solo agrega `fake-indexeddb` como dependencia de pruebas. No se aplicaron actualizaciones automáticas ni cambios mayores; requiere una tarea de revisión de dependencias.

## Siguiente tarea concreta

La integración de Graphify no cambia el siguiente pendiente funcional:

Con Chromium disponible, comprobar el almacenamiento real en el mismo origen y perfil: crear/editar/eliminar y archivar registros, recargar, cerrar y reabrir el navegador, recuperar/descargar adjuntos y versiones, cambiar empresa, verificar ausencia de duplicados, cancelar/confirmar restablecimiento y probar conflictos entre dos pestañas. Revisar los avisos y el diálogo en escritorio/móvil. El resultado esperado ahora es conservar los datos guardados; recargar no restablece la demo. Después, abordar los avisos de dependencias y una tarea frontend de la auditoría con alcance explícito.

## Graphify: herramienta local de desarrollo

Autorización empresarial confirmada por el usuario el 4 de diciembre de 2026. La skill local en `.codex/skills/graphify/` y la sección Graphify de AGENTS se han unificado para el alcance autorizado; las demás instrucciones de AGENTS permanecen intactas. No existía `graphify-out/graph.json` al comenzar. No se modifican funcionalidades ni dependencias npm.

Compatibilidad: el [repositorio oficial](https://github.com/Graphify-Labs/graphify) documenta Codex, Windows y extracción AST de TypeScript/TSX/JavaScript. React y Next.js se analizan como código; esto no verifica renderizado, rutas dinámicas, permisos ni comportamiento de ejecución. AGENTS y este documento complementan el grafo sin indexarse.

Instalación aislada: paquete oficial `graphifyy==0.9.126` (doble y), Python 3.13.18 y uv 0.13.13 bajo `.tools/graphify/`, excluido de Git. Python global 3.15 no cumple el requisito oficial `>=3.11.5,<3.15`. No se cambia PATH ni se instalan paquetes globales. Versiones transitivas fijadas en `.codex/graphify/requirements.lock`. Se usaron wheels, sin extras LLM/MCP. Licencia declarada Apache-2.0; revisar también LICENSE-MIT y NOTICE del proveedor para redistribución.

Referencia histórica de reinstalación, exclusivamente para una futura tarea explícita de mantenimiento; no ejecutar durante el uso ordinario ni como recuperación automática:

```powershell
python -m pip install --disable-pip-version-check --no-cache-dir --target .tools/graphify/bootstrap --only-binary=:all: --no-deps uv==0.13.13
$env:UV_PYTHON_INSTALL_DIR = Join-Path $PWD '.tools/graphify/python'
$env:UV_CACHE_DIR = Join-Path $PWD '.tools/graphify/cache'
$env:UV_PYTHON_BIN_DIR = Join-Path $PWD '.tools/graphify/bin'
& .tools/graphify/bootstrap/bin/uv.exe python install 3.13.18
& .tools/graphify/bootstrap/bin/uv.exe venv --python 3.13.18 .tools/graphify/venv
& .tools/graphify/bootstrap/bin/uv.exe pip install --python .tools/graphify/venv/Scripts/python.exe --only-binary :all: -r .codex/graphify/requirements.lock
& .tools/graphify/venv/Scripts/python.exe .codex/graphify/local.py update
```

Ejecutar en una sesión PowerShell dedicada; las variables UV son de esa sesión. No ejecutar `graphify install` sobre las instrucciones existentes. El lock fija versiones, no hashes: no ofrece reproducibilidad criptográfica ni garantía de procedencia por sí solo.

Alcance: `.codex/graphify/local.py` selecciona archivos Git existentes `.ts/.tsx/.js/.jsx` en `app`, `componentes`, `contexto`, `modulos`, `datos-demo` y `almacenamiento`. Rechaza enlaces y omite declaraciones `.d.ts`. Copia únicamente esos archivos a un directorio temporal, añade configuración sintética del alias `@/*`, ejecuta AST sin paralelismo y elimina esa copia al terminar. No indexa documentación, credenciales, variables de entorno, evidencias, `.git`, `.next`, `node_modules`, herramientas ni salidas generadas. Cualquier código confidencial dentro de las carpetas permitidas debe excluirse explícitamente antes de ampliar el uso; la selección por ruta no es un detector de secretos.

El ejecutor bloquea eventos de sockets y creación de procesos externos durante análisis/consulta; solo usa Git local antes de activar ese bloqueo para listar archivos y obtener HEAD. No ejecuta código de AYTANA, no importa proveedores LLM, no usa claves API, no inicia servidores ni genera HTML con recursos CDN. El bloqueo Python es defensa adicional, no una sandbox frente a dependencias nativas maliciosas. La instalación, documentación y consulta de avisos públicos requieren red; el código no se envía a esos servicios. Política del proveedor: [SECURITY.md](https://github.com/Graphify-Labs/graphify/blob/v8/SECURITY.md).

Uso desde la raíz:

```powershell
& .tools/graphify/venv/Scripts/python.exe .codex/graphify/local.py query "PersistenciaDemo"
& .tools/graphify/venv/Scripts/python.exe .codex/graphify/local.py explain "PersistenciaDemo"
& .tools/graphify/venv/Scripts/python.exe .codex/graphify/local.py path "PersistenciaDemo" "crearEstadoDemo"
& .tools/graphify/venv/Scripts/python.exe .codex/graphify/local.py update
```

Actualizar una sola vez al finalizar cambios relevantes en código indexado; no por documentación, configuración de herramientas ni cada consulta. Se reconstruye la selección completa, sin caché persistente ni hooks: reduce complejidad y evita conservar entradas eliminadas. Una reducción de nodos se rechaza; revisar la causa antes de repetir con `update --force`. Archivos nuevos sin seguimiento quedan fuera hasta incorporarse por el flujo normal del proyecto. `manifest.json` registra hashes de fuentes y commit, que por sí solo no identifica cambios locales. Consultas: profundidad 1 y presupuesto orientativo 1500; Graphify puede excederlo para preservar relaciones. Confirmar hallazgos en el código y usar búsquedas dirigidas si el grafo no responde. No se han medido ahorros de tokens.

Actualizar la herramienta es una tarea explícita: revisar release, requisitos, licencias y avisos; elegir versión exacta, instalarla en el entorno local, renovar `requirements.lock` y repetir extracción/consultas/verificaciones. No usar actualizaciones automáticas ni inferir que futuras versiones mantienen estas APIs internas.

Desinstalar: cerrar procesos Graphify, verificar que las rutas resueltas sean exactamente `C:\plataforma-nero\.tools\graphify` y `C:\plataforma-nero\graphify-out`, y borrar únicamente esas carpetas con `Remove-Item -LiteralPath <ruta-verificada> -Recurse`. Retirar `.codex/graphify` y las instrucciones añadidas solo si se abandona la integración; conservar la skill preexistente y otras instrucciones salvo decisión expresa. No usar el desinstalador global del proveedor.

Validación: grafo inicial final con 102 archivos, 640 nodos y 2177 relaciones. Control de fuentes contra la lista permitida y protección contra extracción vacía/reducción. Consulta PyPI de las 31 versiones instaladas sin avisos reportados en esa consulta; no constituye auditoría exhaustiva ni garantía futura. La resolución inicial del alias produjo referencias externas aparentes: se corrigió antes de aceptar el grafo final. Verificadas query, explain y path, hashes de fuentes, nodos únicos, extremos de relaciones, TSX y bloqueo de sockets/procesos; git diff --check correcto (aviso de conversión LF/CRLF). Sin pruebas masivas de AYTANA por no cambiar código funcional. Permanecen las limitaciones y pendientes de persistencia descritos arriba.

### Reglas definitivas de uso y ajuste de instrucciones

La única vía autorizada es el intérprete aislado `.tools/graphify/venv/Scripts/python.exe` con `.codex/graphify/local.py` y las operaciones `query`, `path`, `explain`, `update`. La sección Graphify de AGENTS establece las reglas; la skill local proporciona el procedimiento sin recurrir a manuales genéricos. No se permiten CLI global, APIs directas, hooks, instalación automática, extracción semántica, conexiones externas, MCP ni reportes extensos.

Consultar para arquitectura, dependencias y tareas entre módulos. Los cambios pequeños y archivos conocidos admiten búsquedas directas. No cargar el JSON completo en el contexto del agente. Antes de confiar en los resultados, comparar los SHA-256 del manifiesto y el conjunto actual de archivos indexables; reutilizar esa comprobación mientras no cambien las fuentes. Si falta el grafo/manifiesto, está desactualizado o falla una consulta, continuar con búsquedas focalizadas sin reinstalación o reconstrucción automática. El ejecutor no comprueba frescura automáticamente: es una comprobación del flujo de trabajo de la skill.

Se elimina exclusivamente `graphify hook-check` de `.codex/hooks.json` y su contenedor vacío; no había otros hooks. Se conservan el ejecutor, dependencias, exclusiones y recursos auxiliares preexistentes de la skill (sin autorizar su ejecución). No se crea `.graphifyignore` ni se actualiza el grafo por este ajuste documental.

Archivo accidental detectado mediante `git ls-files`: `tas) incorporar escenario demo relacionado y documentar continuidad`. Está versionado y se conserva intacto; su eliminación queda pendiente de decisión expresa. Continúa sin cambios la siguiente tarea funcional de validación de persistencia en Chromium. No se miden ni afirman ahorros de tokens.

Validación del ajuste: hashes y conjunto de las 102 fuentes coincidentes; consultas `query`, `path` y `explain` correctas mediante el ejecutor autorizado; exclusiones de Git comprobadas; skill válida con `quick_validate.py`; instrucciones ajenas a Graphify y archivo accidental sin cambios; `git diff --check` correcto. No se reinstalan herramientas, actualizan dependencias ni ejecutan pruebas generales de AYTANA.

## Restablecimiento por empresa y revisión focalizada — 5 de diciembre de 2026

Se conserva la arquitectura IndexedDB y ambos contextos. El contrato ahora es `restablecer(empresaId, revision)`: dentro de una única transacción lee la instantánea, verifica revisión y empresa activa, compone y valida el resultado y devuelve datos/revisión solo al confirmar. Las pestañas antiguas no pueden forzar un reset ni sobrescribir a otra empresa. El enlace espera escrituras pendientes, no ofrece recuperación destructiva cuando no hubo lectura válida y mantiene confirmación explícita con el nombre y alcance de la empresa.

Se reinician exclusivamente registros operativos, adjuntos/versiones/historial, revisiones locales y configuraciones de módulos de la empresa activa. Se conservan identidad, perfil, personas, estructura organizativa y sus archivos/permisos, selecciones y toda la información ajena. Las empresas creadas por el usuario sin semilla mantienen esas entidades y quedan vacías en módulos. Si la estructura ya no permite restaurar los ejemplos o hay referencias conservadas a registros que desaparecerían, se bloquea sin borrado global. La detección de referencias opacas es conservadora y no interpreta texto libre ni contenido de archivos; véase [alcance detallado](almacenamiento/README.md).

Validaciones de esta corrección:

- `comprobar-persistencia-demo.cjs`: correcto; preservación de estructura y otras empresas, configuraciones/archivos, empresa nueva sin semilla, repetición sin duplicados, reapertura, cuota/rollback, estructura incompatible y referencias compartidas. Dos resets concurrentes con la misma revisión: uno confirma, el otro recibe conflicto. Incluye las pruebas existentes de persistencia y migración.
- `comprobar-enlace-persistencia.cjs`: correcto; confirmación/cancelación, ausencia de reset antes de lectura válida, permisos demo, cola y errores. Una escritura externa antes del reset provoca conflicto sin sustituir los contextos ni sobrescribir la revisión externa.
- `npx.cmd --no-install tsc --noEmit`: correcto. `npm.cmd run build`: correcto, 19 páginas generadas. Los procesos iniciados antes de la interrupción no conservaban un resultado final recuperable; se repitieron estas dos comprobaciones.
- `npm.cmd run lint`: 0 errores, dos avisos previos (`<img>` en `detalle-operativo.tsx` y `hoyISO` sin uso en `seguimiento.tsx`). `git diff --check`: correcto, con avisos de normalización LF/CRLF de Git. No se corrigieron avisos ajenos al alcance.
- Chromium consultado de nuevo: `The browser access host is unavailable`. No se verificaron recarga, cierre/reapertura real, descargas interactivas, concurrencia real entre pestañas ni presentación responsive. [Pasos manuales pendientes](almacenamiento/README.md#prueba-manual-pendiente-en-chromium).
- Graphify actualizado una sola vez al cerrar cambios indexados: 102 fuentes, 642 nodos y 2191 relaciones. No se reinstaló ni amplió su alcance.

Vulnerabilidades: [informe focalizado](almacenamiento/REVISION-VULNERABILIDADES.md) con versiones, cadenas, GHSA/CVE, alcance desarrollo/producción y propuestas. Cross-spawn 7.0.6 permite proponer una resolución compatible a 7.1.1; uuid 8.3.2/ExcelJS 4.4.0 requieren evaluación de compatibilidad, sin solución automática aprobada. Dependencias y lockfile intactos; no se usó `audit fix`. No se afirma explotación ni seguridad completa del bundle.

Siguiente tarea concreta: ejecutar el recorrido manual de almacenamiento y reset por empresa en Chromium disponible; después resolver los avisos pendientes de ExcelJS/uuid en una tarea autorizada; cross-spawn ya está corregido según la actualización siguiente. Se preservan los cambios anteriores de Graphify y el archivo accidental documentado, sin commit ni push.

## Corrección focalizada de dependencias — 5 de diciembre de 2026

- Cross-spawn pasó de 7.0.6 a **7.1.2**, compatible con el rango de ESLint. Se confirmó 7.1.1 como corregida antes de actualizar; npm resolvió 7.1.2 y se verificaron sus metadatos y audit posterior. Solo cambian versión, URL e integridad de esa entrada en `package-lock.json`; `package.json` y todas las demás entradas se conservan.
- Audit antes/después: **9 → 8 paquetes señalados; críticos 1 → 0; altos 0; moderados 7; bajos 1**. Los tres GHSA de cross-spawn dejan de aparecer. ExcelJS 4.4.0 y uuid 8.3.2 permanecen: no hay parche compatible confirmado dentro de los rangos actuales. No se aplicaron degradaciones, sustituciones completas, overrides mayores ni `audit fix --force`. [Informe actualizado y pendientes](almacenamiento/REVISION-VULNERABILIDADES.md).
- `scripts/comprobar-dependencias-excel.cjs`: correcto con módulos reales; plantilla/lectura de puestos, permisos y relaciones, aislamiento, duplicados, archivo inválido, exportación y reapertura de indicadores y reporte vacío. Cross-spawn: argumentos literales y ENOENT correctos; prueba adicional `npm.cmd --version` correcta en Windows.
- Lint: cero errores y dos avisos anteriores; TypeScript correcto; build correcto (19 páginas); `git diff --check` correcto. Las pruebas Excel son de Node; no acreditan descargas interactivas ni apertura visual en Microsoft Excel. No se repitió la auditoría frontend ni se cambió código indexado: Graphify no necesitó consulta o actualización.
- Se preservan cambios locales anteriores, sin commit ni push. Siguiente tarea: validación manual pendiente de almacenamiento/descargas en navegador y decisión independiente sobre la cadena ExcelJS/uuid. Los avisos restantes siguen abiertos; no se declara el proyecto libre de vulnerabilidades.
