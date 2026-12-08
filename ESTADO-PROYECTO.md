# Estado de AYTANA

## Express y autenticación — infraestructura y sesiones implementadas

- Fase autorizada y completada dentro de backend, sin conectar el frontend ni cambiar IndexedDB. Express 5.3.0, Helmet 8.3.0, CORS 2.8.6, express-rate-limit 8.7.5, Argon2 0.45.2 y cookie 2.0.2 con versiones fijadas; tipos Express/CORS. Instalación reportó 0 vulnerabilidades. Aviso npm sobre scripts de instalación no autorizados automáticamente; Prisma y Argon2id se comprobaron operativos sin ampliar permisos de instalación.
- Separados app.ts/server.ts, HTTP compartido y dominio autenticacion (rutas/controlador/servicio/repositorio/validaciones/criptografía). Zod centraliza configuración y entrada; solo APP_DATABASE_URL con aytana_app en runtime. Helmet, CORS exacto, cuerpo JSON máximo 16 KiB, rate limiting por IP, logs JSON sin cuerpos/URLs/cookies/secretos, errores normalizados y cierre HTTP/Prisma por SIGTERM/SIGINT.
- Endpoints: GET /api/v1/health, GET /api/v1/readiness, POST /api/v1/auth/login, GET /api/v1/auth/session y POST /api/v1/auth/logout. Documentados en backend/openapi.json (estructura JSON y referencias locales comprobadas, sin validador externo OpenAPI instalado).
- Hash Argon2id y secreto opaco aleatorio de 32 bytes; solo SHA-256 del secreto en sesion, duración inicial 8 h. Cookie HttpOnly/SameSite=Strict y Secure/__Host- en producción. POST requiere Origin autorizado, JSON y cabecera no simple X-AYTANA-CSRF: 1. Login usa error 401 genérico y verificación Argon2 también para correos inexistentes; no crea cuentas ni contraseñas iniciales.
- Identidad resuelta por cuenta activa y sesión no expirada/revocada; valida membresía/persona/rol/empresa activos. Ámbito global explícito requiere rol global activo y no concede empresa. conSesion/enEmpresa mantienen cuenta/empresa en SET LOCAL dentro de la misma transacción Prisma; exigirPermiso deniega permisos no concedidos. No se aceptan empresa/rol del cliente en login; cabeceras/query manipuladas no cambian identidad. Auditoría append-only de login/logout y denegaciones de sesiones reconocibles, sin datos sensibles en detalle.
- Nueva migración 202612070004_autenticacion aplicada primero a aytana_test y, tras pruebas de autenticación, a aytana_dev. Tres migraciones anteriores intactas. Continúan 20 tablas, 133 restricciones y 44 índices; ahora 17 políticas RLS. Se añade lectura de membresía propia para resolver contexto y política de inserción de auditoría global de autenticación. App tiene lecturas necesarias de autenticación, INSERT sesion/auditoría y UPDATE solo revocada_en; sin DDL ni cambios de cuentas, hashes, roles o CRUD empresarial. Script de privilegios y expectativas de pruebas actualizados explícitamente a esos permisos.
- Defectos detectados y corregidos durante pruebas: API cookie 2 usa parseCookie; conversión de fechas de Prisma con zona de conexión local causaba timestamps futuros (runtime fijado a UTC y duración verificada); consultas concurrentes sobre una misma transacción pg sustituidas por secuencia; corregidos parámetros UUID/text de fixtures y cierre del canal IPC del arnés de prueba. No se alteraron registros de negocio ni migraciones previas para ocultar fallos.
- Validaciones finales: 15 resultados API/infraestructura, 21 regresiones de BD y 2 pruebas de configuración aprobados (38 resultados incluyendo contenedores), sin fallos finales ni omisiones. Cobertura: login válido/inválido, desconocidos/inactivos, cookies manipuladas/duplicadas, expiración/revocación, logout, CSRF/CORS, rate limiting, roles globales, suplantación/lecturas cruzadas, desactivación de membresía/rol/empresa, RLS y pool, límites JSON, readiness 503 y cierre ordenado real. Pruebas con escrituras solo en aytana_test. TypeScript/build backend y build frontend correctos; lint raíz sin errores con dos avisos previos (img en detalle-operativo, hoyISO en seguimiento); git diff --check correcto.
- Fixtures auth ficticias con UUID/example.invalid se conservan en aytana_test por auditoría inmutable; cuentas desactivadas y sesiones revocadas al finalizar. También se revocaron mediante filtro acotado a cuenta ficticia desactivada, ventana temporal del ensayo y fecha futura anómala las sesiones remanentes de los fallos iniciales de zona horaria. No son datos de acceso para desarrollo ni semillas de producción. No se ha definido ni ejecutado retención/borrado de auditoría.
- Limitaciones: rate limiting en memoria para una instancia, sin prueba de carga/distribución; no hay TLS/proxy de despliegue, MFA, alta inicial de credenciales, recuperación, invitaciones, CRUD ni conexión al login demo. RLS confía en el servidor y no protege frente a quien posea las credenciales SQL y elija variables de contexto. Consulta administrativa de auditoría global y políticas de retención/backup siguen pendientes. No se afirma seguridad de producción.
- Documentación actualizada: AGENTS registra autorización acotada, README describe ejecución/seguridad/límites y OpenAPI contratos. Graphify sin actualización ni ampliación: backend fuera del índice autorizado y dependencias conocidas revisadas directamente. Sin commits, push ni despliegues.
- Siguiente tarea concreta: revisar el contrato de autenticación y definir el aprovisionamiento autorizado de la primera cuenta/global y del administrador empresarial, sin credenciales predeterminadas. Después autorizar pruebas completas del flujo inicial y, separadamente, la integración del login frontend; confirmar despliegue/proxy y protección distribuida antes de producción.

## Revalidación PostgreSQL — auditoría protegida y conexiones reutilizadas

- Confirmadas nuevamente las cuatro conexiones migrator/app en aytana_dev/aytana_test, sin exponer secretos. migrate deploy en ambas bases confirma las tres migraciones aplicadas y ninguna pendiente; no se recrearon ni reaplicaron tablas.
- Pruebas reales: 21 resultados aprobados (18 subpruebas y 3 contenedores), 0 fallidos y 0 omitidos. Estructura verificada en ambas bases mediante consultas de lectura: 20 tablas, PK/FK y demás restricciones (133 declaradas), 44 índices válidos, triggers, checksums y 12 políticas RLS. Todas las pruebas de integración con escrituras se ejecutaron exclusivamente en aytana_test, con rollback o limpieza de fixtures por UUID.
- Ampliado backend/tests/concurrencia.test.mjs: aytana_app recibe 42501 al intentar desactivar RLS, alterar columnas, borrar la tabla de auditoría, deshabilitar sus triggers, actualizar/eliminar/truncar auditoría o consultar datos con row_security=off. Los rechazos esperados son pruebas aprobadas; no se amplían permisos.
- Pool real pg con max=1 y comprobación del mismo PID: tras COMMIT, ROLLBACK y error SQL seguido de ROLLBACK, la conexión reutilizada no conserva el contexto establecido con SET LOCAL. Alternancia de empresas A/B correcta y sin filas visibles fuera de contexto. Concurrencia, integridad y privilegios anteriores continúan pasando.
- Sin defectos funcionales nuevos; solo ampliación focalizada de pruebas y actualización de este documento. ESLint del archivo modificado y git diff --check correctos; aviso de LF/CRLF preexistente en tsconfig. No se repiten build ni auditorías por cambios exclusivamente de pruebas/documentación. Frontend, IndexedDB, dependencias, migraciones aplicadas y reglas Graphify conservados. Sin endpoints, commit ni push.
- Límite explícito: las políticas confían en app.empresa_id. Quien posea credenciales SQL de app puede elegir esa variable; por tanto estas pruebas acreditan aplicación de RLS al contexto establecido, no autorización del usuario final ni resistencia ante SQL arbitrario con esas credenciales. El futuro servidor debe obtener empresa/identidad desde sesión autorizada y controlar la transacción. No hay aún servicio autenticado ni garantía de producción.
- Siguiente tarea concreta: autorizar e implementar el primer servicio de autenticación/sesiones y la gestión centralizada del contexto empresarial transaccional, con permisos por operación y pruebas correspondientes; no conectar el login demo antes de completar ese alcance.

## PostgreSQL 18.7 — migraciones y pruebas reales completadas

- Verificadas las cuatro conexiones locales: migrator/app en aytana_dev y aytana_test, servidor PostgreSQL 18.7. Credenciales cargadas desde `.env` sin imprimirlas; archivo excluido de Git. Bases existentes conservadas, sin recrearlas ni importar datos demo.
- Aplicadas las tres migraciones en ambas bases y los privilegios explícitos de aytana_app. Corregido únicamente CREATE SCHEMA IF NOT EXISTS public de la migración 001, que exigía permiso CREATE sobre la base aun existiendo el esquema. Su primer intento en desarrollo quedó abortado transaccionalmente; marcado rolled-back mediante Prisma y reaplicado tras corregir, sin editar migraciones ya completadas ni borrar el historial.
- Verificados por base: 20 tablas de negocio (más _prisma_migrations), 133 restricciones declaradas/validadas, 44 índices declarados válidos, triggers habilitados y 12 políticas RLS con ENABLE/FORCE. Checksums de migraciones aplicadas coincidentes. Ajustada la prueba de estructura para distinguir intentos revertidos de migraciones activas y rechazar fallos no resueltos.
- Roles sin superusuario, CREATEDB, CREATEROLE, replicación, BYPASSRLS ni membresías heredadas. Tablas propiedad de migrator. App: once GRANT SELECT empresariales, sin CREATE de esquema, TEMP, acceso a credenciales/sesiones/migraciones, cambio a migrator ni eliminación. No se concedieron escrituras a la futura API.
- Pruebas reales correctas: integridad (correo único, FK entre empresas, una membresía activa, ámbitos de permisos, sesiones, invitaciones, recuperación, auditoría); concurrencia con conexiones independientes (unicidad, consumo condicional único y prevención de ciclos en READ COMMITTED); RLS con app real (empresa propia/ajena, ausencia de contexto y limpieza tras transacción), rechazo de inserción cruzada bajo FORCE. Fixtures revertidas o eliminadas por sus UUID al finalizar.
- Tres suites correctas, 19 resultados incluyendo contenedores, sin omisiones: integridad y concurrencia pasaron inicialmente; se repitió únicamente estructura tras corregir su interpretación del historial. Prisma validate y compilación/TypeScript backend correctos. Lint focalizado backend y git diff --check correctos; aviso de normalización LF/CRLF en tsconfig preexistente. Sin repetir build frontend al no modificarlo.
- Archivos de esta continuación: backend/prisma/migrations/202612070001_nucleo/migration.sql, backend/tests/estructura.test.mjs, backend/README.md y este documento. Sin instalaciones, endpoints, cambios frontend/IndexedDB, commit ni push. Graphify sin cambios: archivos backend conocidos fuera de su alcance autorizado.
- Límites: RLS depende del contexto que establecerá el servidor confiable; no hay autenticación API ni autorización funcional implementadas. Las pruebas no acreditan carga, otros niveles de aislamiento, backups/restauración ni producción. Siguiente tarea concreta: definir y autorizar el primer servicio de autenticación/sesiones y sus privilegios mínimos, conservando separadas las conexiones app/migrator y sin conectar aún el login hasta esa implementación.

## Estándares backend y planificación actualizados

- Añadida la sección 15 de AGENTS.md como criterio obligatorio para implementaciones autorizadas: monolito modular por dominios, responsabilidades separadas cuando corresponda, TypeScript estricto, reutilización, Zod centralizado, errores/respuestas consistentes y OpenAPI por endpoint implementado.
- Exigidos autenticación/autorización centralizadas con denegación por defecto, identidad y empresa desde sesión del servidor, Prisma con contexto explícito, restricciones compuestas, RLS, privilegios mínimos y pruebas automatizadas de acceso cruzado, incluidas exportaciones/descargas cuando se implementen.
- Establecidos logs estructurados sin secretos, migraciones versionadas, revisión de dependencias y preparación progresiva de CI, backups y pruebas de restauración. No se implementaron estos mecanismos ni se definieron políticas empresariales pendientes.
- Planificación vigente: plazo de entrega pendiente de confirmación; integración progresiva por dominios y dependencias, priorizando calidad, seguridad y funcionalidad. Las estimaciones históricas no constituyen una fecha comprometida.
- Cambio exclusivamente documental en AGENTS.md y ESTADO-PROYECTO.md; reglas de Graphify y cambios locales previos conservados. Validación: revisión del diff y git diff --check; no corresponde repetir compilación ni pruebas funcionales por esta tarea. Sin instalaciones, reorganizaciones, commit ni push.
- Siguiente tarea concreta conservada: completar la introducción local segura de credenciales y después ejecutar migraciones, privilegios y pruebas reales de PostgreSQL descritas en la entrada siguiente. Su estado pendiente no cambia con la aprobación de estos estándares.

## PostgreSQL local — aprovisionamiento y pruebas pendientes de credenciales

- Servidor confirmado escuchando en 127.0.0.1:5432 mediante pg_isready; usuario comunica PostgreSQL 18.7 y bases aytana_dev/aytana_test existentes. Versión del servidor y contenido de bases pendientes de consulta autenticada. No se recrearon bases.
- Revisadas las tres migraciones existentes y preparados scripts en backend/scripts para roles sin superusuario/CREATEDB/CREATEROLE/BYPASSRLS, contraseñas introducidas localmente con psql, `.env` con ACL privada y sin almacenar credenciales de postgres. Las credenciales no se solicitan por chat. El aprovisionamiento y las migraciones aún NO se han ejecutado en esta continuación.
- Separación de privilegios preparada: migrator crea/administra objetos; app dispone de lectura explícita de once tablas empresariales con RLS, sin secretos/autenticación, DDL ni escrituras. Ampliaciones futuras dependen de endpoints autorizados. Scripts de migración diferencian desarrollo/pruebas y exigen aytana_migrator.
- Añadidas suites focalizadas de estructura (20 tablas, índices, restricciones y políticas declaradas) y concurrencia/aislamiento con conexiones reales, rol app y limpieza por UUID de fixtures. Pruebas de configuración: 2 correctas. TypeScript backend correcto. ESLint focalizado sin errores, con aviso de configuración Next al ejecutarlo desde backend; frontend no modificado. SQL de roles/migraciones, integración, concurrencia y RLS permanecen SIN VERIFICAR hasta disponer de credenciales locales.
- Siguiente paso pendiente del usuario: ejecutar backend/scripts/configurar-local.ps1 en su terminal, sin compartir contraseñas. Después se aplicarán migraciones en ambas bases, privilegios y pruebas reales; registrar resultados y corregir únicamente fallos observados. Graphify no corresponde a estos archivos conocidos fuera de su alcance, sin ampliar índice. Sin commit ni push.

## Implementación autorizada del núcleo PostgreSQL — 7 de diciembre de 2026

- Autorización vigente: infraestructura independiente en `backend/`, Prisma y migraciones locales de desarrollo del núcleo. Sustituye la restricción de solo diseño de las entradas históricas siguientes; no autoriza endpoints, integración del login, despliegue ni datos reales. Frontend, IndexedDB y contextos demo conservados.
- Decisiones confirmadas: un rol empresarial por membresía, una membresía activa por cuenta, administrador global sin acceso empresarial implícito, alta global con activación tras aceptación inicial; sesiones 8 h, recuperación 30 min e invitaciones 48 h. RUC peruano de 11 dígitos. Sin importar permisos demo ni definir retención.
- Entorno observado: Node 26.13.1 y npm 11.20.0. Instalados en backend Prisma/Client/adapter-pg 7.10.1, pg 8.23.1, Zod 4.6.7 y TypeScript 5.9.3; versiones fijadas y lock independiente. Compatibilidad consultada en documentación oficial; PostgreSQL 18 es el objetivo local, aún no instalado/disponible. Node 24 LTS recomendado para despliegue futuro.
- `backend/prisma/schema.prisma`: las 20 tablas del diseño, FK empresariales compuestas, índices y nulabilidad. Tres migraciones preparadas sin conexión: estructura; restricciones/índices parciales/triggers; RLS ENABLE/FORCE con denegación sin contexto empresarial. Configuración Zod, fábrica Prisma, ejemplo de entorno sin secretos, ejecutor que restringe migraciones a aytana_dev/aytana_test locales y pruebas focalizadas. Sin semillas ni contraseñas iniciales.
- Validaciones: Prisma validate y generate correctos; backend TypeScript/build y 2 pruebas de configuración correctos; frontend lint sin errores (dos advertencias previas: img en detalle-operativo y hoyISO en seguimiento), build y TypeScript correctos. Exclusiones de .env, cliente generado, dist y node_modules verificadas; .env.example permanece versionable. Override effect 3.22.6 corrige la vulnerabilidad transitiva de la CLI; instalación reportó 0 vulnerabilidades.
- PostgreSQL real NO comprobado: suite de integridad omitida explícitamente por ausencia de TEST_DATABASE_URL/servidor. Las migraciones no se ejecutaron. Quedan por acreditar FK entre empresas, unicidades, triggers, concurrencia, consumo único y RLS con rol sin superusuario/BYPASSRLS. RLS no sustituye autorización: faltan rol API y GRANT mínimos y servicios transaccionales; Argon2id solo tiene contrato de almacenamiento, no implementación criptográfica todavía.
- Ajustes compartidos mínimos: ignorar artefactos backend y excluirlo de la compilación frontend independiente; AGENTS y diseño registran autorización. Graphify no actualizado: backend está fuera de su alcance autorizado y no se amplió la indexación. Sin commit ni push.
- Siguiente tarea concreta: disponer de PostgreSQL local y bases vacías aytana_dev/aytana_test con credenciales propias, ejecutar las tres migraciones y la suite real, completar pruebas concurrentes y verificar RLS con privilegios mínimos. Solo después iniciar los servicios/endpoints de autenticación como tarea separada.

## Fase 2 — Diseño relacional del núcleo revisado

- Diseño expresamente autorizado con PostgreSQL, Prisma, Zod y futura API Node.js/Express/TypeScript en `backend/`, manteniendo el frontend actual y monolito modular. Documento: [DISENO-POSTGRESQL.md](DISENO-POSTGRESQL.md). No se autoriza ni ejecuta todavía implementación, instalaciones o migraciones.
- Ya estaban redactados ER, diccionario, tipos/nulabilidad, claves/cardinalidades, índices, matriz de autorización, aislamiento, orden de migraciones y decisiones pendientes. Se completó exclusivamente su revisión de coherencia: 20 tablas lógicas; FK empresariales compuestas, una membresía activa por cuenta, separación de privilegios globales, archivos, invitaciones, sesiones y auditoría.
- Correcciones documentales focalizadas: eliminar exclusividad no confirmada de adjuntos, precisar relación ámbito/membresía y timestamps, reutilizar la persona destinataria de una invitación, resolver creación concurrente de cuenta y distinguir inmutabilidad de FK de ON UPDATE RESTRICT. El apartado 13 registra alcance y límites de la revisión.
- Validación documental de enlaces y estructura; no se ejecutaron PostgreSQL, Prisma ni pruebas frontend, ni se renderizó Mermaid. Graphify no se regeneró por cambios exclusivamente documentales. Código, IndexedDB y MODELO-DATOS.md conservados. Sin commit ni push.
- Siguiente tarea concreta: aprobar decisiones del apartado 12 (conversión de permisos de puestos/roles, gobierno del administrador global e inicial, ciclo de invitación, tiempos de sesión/token, retención/proveedor de archivos y versiones). Después autorizar de forma separada la preparación del esquema Prisma y las migraciones complementarias.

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
