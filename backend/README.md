# Núcleo de AYTANA

Infraestructura independiente y autenticación HTTP; sin conexión al frontend ni importación demo.
Prisma 7.10.1 y PostgreSQL 18.7 local verificados en aytana_dev y aytana_test.
Node observado 26.13.1, npm 11.20.0. Se recomienda Node 24 LTS para el futuro despliegue.
[Requisitos oficiales](https://www.prisma.io/docs/orm/v7/reference/system-requirements) y
[PostgreSQL compatible](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases).

Desde `backend/`:

```text
npm ci
npm run db:validate
npm run db:generate
npm run typecheck
npm test
```

Para ejecutar las migraciones: disponer de PostgreSQL local y crear una base vacía `aytana_dev`
(o `aytana_test` para pruebas) con un usuario migrador propio, sin contraseñas predeterminadas.
Copiar `.env.example` a `.env` y completar los datos localmente. No usar datos reales.
`npm run db:deploy:local` rechaza hosts remotos, otras bases y parámetros que alteran la conexión.
No ejecutar comandos Prisma de migración directamente con URLs sin verificar. Una URL localhost
no identifica por sí sola un túnel: confirmar que se trata del servidor local, nunca producción.

`npm run test:db` requiere TEST_DATABASE_URL apuntando a `aytana_test` ya migrada.
Las fixtures de integridad se revierten con rollback; las de concurrencia se limpian por UUID. No son semillas. Sin URL la suite se omite
explícitamente. Para acreditar RLS usar rol sin superusuario ni BYPASSRLS; la suite lo advierte.
Pruebas reales de integridad, concurrencia READ COMMITTED y aislamiento con aytana_app completadas.

20 modelos; cinco migraciones versionadas:

1. Estructura/FK/índices generados con `prisma migrate diff --from-empty`, sin conexión.
2. CHECK, índices parciales, protección de identidad/admin inicial, auditoría, ciclos y consumo único.
3. RLS empresarial ENABLE/FORCE, política por `app.empresa_id`, sin contexto = sin acceso.
4. Lectura de membresía propia autenticada, auditoría de autenticación y permisos específicos de sesiones.
5. Marcador único de aprovisionamiento y políticas de auditoría limitadas al migrador offline.

Las primeras cuatro migraciones están aplicadas en ambas bases. La quinta se aplicó únicamente a
aytana_test; en aytana_dev queda para ejecución manual autorizada. El primer intento de la 001 en desarrollo
falló por CREATE SCHEMA redundante: se revirtió, se corrigió antes de aplicarla y se conserva el historial.
RLS no sustituye permisos funcionales: aytana_app tiene lectura explícita, creación/revocación de sesiones
e inserción de auditoría, sin propiedad ni BYPASSRLS; no dispone de CRUD empresarial.
No usar el migrador como conexión API. El servicio valida cuenta/membresía/roles antes
de fijar SET LOCAL dentro de la transacción. Alta inicial global y consulta de auditoría global
necesitan tareas posteriores: no se incluye un bypass global genérico. Los registros globales
no tienen aislamiento por tenant y nunca deben exponerse por consultas genéricas.

Las duraciones iniciales se validan con Zod: sesión 8 h, recuperación 30 min, invitación 48 h.
El servicio calcula expiración de sesiones y guarda únicamente SHA-256 del secreto aleatorio de 32 bytes.
Argon2id verifica las credenciales. La entrega local de códigos requiere configuración explícita.

`effect` se fija mediante override 3.22.6 por
[GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw) en la CLI Prisma.
No se aplicó audit fix forzado ni cambios a dependencias del frontend. Revalidar CLI tras actualizar.
Los archivos generados, dist, node_modules y .env están excluidos; .env.example no contiene credenciales.
No hay políticas de retención ni borrado automático. Los permisos demo de puestos no se importan.

## Aprovisionamiento local y verificación real

Ejecutar personalmente en PowerShell `powershell -NoProfile -File C:\plataforma-nero\backend\scripts\configurar-local.ps1`.
Solicita la contraseña de postgres mediante psql, define contraseñas mediante `\password` y
guarda únicamente las conexiones migrator/app en `.env` con ACL para el usuario Windows actual.
No envía secretos al chat ni los incluye en comandos; no sobrescribe un `.env` existente.
Las bases deben existir. No cambia propietarios ni recrea bases. Revoca acceso público CONNECT/TEMP
en estas dos bases de desarrollo y CREATE público en sus esquemas; preserva al propietario.

Después, desde backend: `npm run db:deploy:local`, `npm run db:deploy:local -- --test`,
`npm run db:privilegios:local` y `npm run test:db`.
El migrador no tiene superusuario, CREATEDB, CREATEROLE ni BYPASSRLS, pero es propietario del esquema
de tablas creado por Prisma y puede modificarlo: nunca usar sus credenciales en la futura API.
El rol app recibe SELECT empresarial y las lecturas de autenticación necesarias (incluido hash Argon2id,
nunca contraseña en claro); INSERT de sesiones/auditoría y UPDATE exclusivamente de revocada_en.
No recibe acceso a migraciones, DDL, escrituras de cuentas/credenciales/roles ni CRUD empresarial.
Las credenciales SQL son exclusivas del servidor confiable, nunca del navegador.

Las pruebas de concurrencia crean fixtures con UUID en aytana_test y las eliminan por sus propios
identificadores al terminar; una interrupción del proceso puede requerir revisar esos fixtures.
Prueban contención real entre conexiones, unicidad de membresía, consumo condicional y ciclos bajo
READ COMMITTED. No constituyen una prueba de carga ni validan otros niveles de aislamiento.
Las pruebas de estructura cotejan únicamente aytana_test con las migraciones y el esquema; no prueban aytana_dev.
RLS por variable de sesión depende de un servidor confiable que valide el contexto: conocer las
credenciales SQL permite elegir ese contexto. No proporciona autenticación por sí mismo.
Referencias: [psql y password](https://www.postgresql.org/docs/18/app-psql.html),
[RLS y FORCE](https://www.postgresql.org/docs/18/ddl-rowsecurity.html).

## API implementada

Desde backend: `npm run build` y `npm start`. Escucha por defecto en 127.0.0.1:4000.
Usa exclusivamente APP_DATABASE_URL con aytana_app; nunca DATABASE_URL ni el migrador en runtime.
UTC en las conexiones evita conversiones incorrectas de defaults de fechas al usar Prisma/pg.
Configurar CORS_ORIGINS como lista de orígenes exactos; HTTPS obligatorio en producción. No se confía
en proxies por defecto: definir el despliegue y sus proxies antes de cambiar trust proxy.

- GET /api/v1/health y /api/v1/readiness.
- POST /api/v1/auth/login, GET /api/v1/auth/session y POST /api/v1/auth/logout.
- Contratos y errores: [openapi.json](openapi.json), sin instalar un visor ni exponer documentación adicional.

POST exige JSON, Origin autorizado y X-AYTANA-CSRF: 1 (cabecera no simple + CORS restrictivo), incluso
para login/logout. Cookie HttpOnly, SameSite=Strict, Path=/, Secure y prefijo __Host- en producción.
El frontend futuro debe respetar este contrato; no se integra ni se cambia su autenticación demo.
Sesión empresarial predeterminada; el acceso global se solicita explícitamente con ambito=global y
requiere rol global activo. No otorga empresa implícita. Consultar la sesión revalida cuenta, membresía,
persona, rol y empresa; enEmpresa exige permiso explícito y mantiene el contexto dentro de la transacción.

Auditoría global append-only para auth.login, auth.logout y denegaciones de sesiones reconocibles;
sin correo, IP, contraseña ni secretos en detalle. Sin endpoints de lectura global de auditoría.
Logs JSON con lista permitida de campos, sin URL/cuerpos/cookies/errores crudos.
Argon2id m=19456 KiB, t=2, p=1; [referencia OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
Errores 401 genéricos y verificación Argon2 también con correos inexistentes.

`npm run test:api` usa exclusivamente aytana_test y prueba HTTP real, cookies, CSRF, RLS y autenticación.
Las fixtures de autenticación se conservan por auditoría inmutable, con cuentas desactivadas y sesiones
revocadas al finalizar; son UUID/correos example.invalid y contraseñas aleatorias efímeras. No son seeds
ni permiten entrar normalmente en aytana_dev. Una interrupción puede dejar fixtures para revisión.

Límites: rate limiting en memoria por IP (100 peticiones y 10 logins/15 minutos por defecto), para una
sola instancia; no acredita protección distribuida ni pruebas de carga. No hay bloqueo permanente de
cuentas, MFA, recuperación o invitaciones. El alta inicial se limita al CLI offline descrito abajo. Faltan definición de despliegue
TLS/proxy, backups/restauración y permisos/contratos de siguientes dominios antes de producción.

## Aprovisionamiento inicial administrativo (un solo uso)

**Quién puede ejecutarlo:** exclusivamente el propietario del proyecto o el desarrollador/operador
al que haya delegado expresamente la inicialización local. Requiere las credenciales PostgreSQL de
`aytana_migrator` en `.env` privado, sin superusuario, CREATEDB, CREATEROLE ni BYPASSRLS. No utiliza
`aytana_app`, no añade sus privilegios y no es un endpoint. Conservar esas credenciales fuera del runtime HTTP.
La posesión del rol migrador implica confianza administrativa: ningún CLI puede impedir que el dueño
de tablas lo eluda modificando manualmente SQL/DDL. No se afirma protección frente a ese operador.

**Comando manual para aytana_dev (NO ejecutado por el agente):**

```powershell
cd C:\plataforma-nero\backend
npm run build
npm run db:deploy:local
npm run provisionar -- --dev
```

Detenerse si algún comando falla. La segunda orden aplica las migraciones pendientes, incluida 005,
sin recrear la base. La tercera exige terminal interactiva y confirmación `INICIALIZAR aytana_dev`.
Solo se admiten `--dev` o `--test`; no pasar contraseña por argumento, variable, archivo ni tubería.
La contraseña se introduce dos veces sin eco, con mínimo técnico de 15 y máximo de 256 caracteres,
sin reglas arbitrarias de composición. Se reutilizan la validación de autenticación y Argon2id.
La entrada protegida y la confirmación no se escriben en logs; la contraseña existe temporalmente
en memoria del proceso (JavaScript no garantiza borrado físico inmediato). No ejecutar con capturadores
de terminal o depuradores que registren la entrada. Usar solo datos ficticios en esta fase.

El comando crea una cuenta global activa y el rol técnico reservado `administrador_global_inicial`.
No marca el correo como verificado, no crea membresía empresarial para esa cuenta y no concede permisos
funcionales: la matriz de permisos sigue pendiente. Permite probar login con `ambito: "global"`,
consulta de sesión y logout, sin acceso implícito a empresas.

Opcionalmente, **en esa misma ejecución**, crea la primera empresa con RUC de 11 dígitos, moneda y zona
horaria explícitas; una cuenta empresarial distinta pendiente; persona inactiva; rol técnico
`administrador_empresarial_inicial`; y membresía pendiente con administrador_inicial=true. No crea
credencial empresarial ni activa la empresa, conforme a la decisión del propietario. La aceptación,
definición de contraseña empresarial y asignación de permisos requieren una tarea posterior; no se
implementan invitaciones ni un atajo de activación. Si se omite la empresa, este CLI no permite añadirla después.

Todo se guarda en una sola transacción, con bloqueo asesor para serializar ejecuciones y un marcador
append-only `bootstrap.inicial` único. También se audita `bootstrap.empresa_pendiente` cuando corresponde.
Los eventos contienen UUID y versión, nunca contraseñas, hashes, correo o nombres. Ante duplicados o
errores se revierte todo; no se actualizan ni reutilizan cuentas/roles preexistentes. Se rechaza un
administrador global activo preexistente, el rol reservado ya existente o un marcador previo.
Después del éxito no hay `--force`, reseteo, reapertura, elección de rol ni concesión de permisos.
Desactivar la cuenta inicial no vuelve a habilitar el comando. No borrar ni manipular el marcador.

**Pruebas:** `npm run test:provisionar` usa solo aytana_test. La primera ejecución consumió su marcador
con datos ficticios y comprobó creación, login, rollback, concurrencia, relaciones pendientes, entrada
sin eco y bloqueo permanente. La cuenta global de prueba quedó desactivada y sus sesiones revocadas;
los registros/auditoría permanecen. Las siguientes ejecuciones solo pueden verificar el rechazo de
reinicialización y las pruebas de entrada/validación, y lo indican explícitamente. No simular una
prueba completa borrando el historial ni usar aytana_dev como base alternativa de pruebas.

Pendientes de definición: matriz funcional de permisos administrativos, aceptación/activación empresarial,
verificación de correo, transferencia/recuperación del administrador inicial y gestión ordinaria de
empresas/roles. Este mecanismo no resuelve esas reglas ni convierte la demo en producción.

### Entrada interactiva en PowerShell

El CLI mantiene un único lector de terminal para todas las preguntas y restaura el modo raw antes de iniciar la transacción y al cancelar. Escribir o pegar **una respuesta por pregunta**; el pegado multilínea no se utiliza para responder preguntas futuras. Las contraseñas no muestran caracteres ni asteriscos. Retroceso permite corregir la entrada; Ctrl+C, Ctrl+D o Ctrl+Z cancelan la captura. El cierre o fallo de stdin cancela sin iniciar el aprovisionamiento.

Tras actualizar el código, ejecutar `npm run build` desde `backend/` antes de `npm run provisionar -- --dev`; el comando usa `dist/`. No reenviar contraseñas mediante argumentos, archivos, tuberías ni variables de entorno. La corrección no reabre una inicialización consumida ni cambia sus transacciones, Argon2id o permisos. `npm run test:provisionar` incluye regresiones de la secuencia interactiva; los casos TTY simulados se complementaron con una prueba aislada en PowerShell/ConPTY, sin llamar al aprovisionador.

### Mailpit en Windows

Mailpit captura correos ficticios sin enviarlos a Internet. Solo en un equipo local de confianza. Cualquier usuario local con acceso al buzón podría leer y canjear los códigos. No usar en equipos compartidos. No configurar reenvíos, relay, túneles, depuración ni almacenamiento persistente. Mantener los puertos en loopback. Ver las [opciones oficiales](https://mailpit.axllent.org/docs/configuration/runtime-options/).

**Instalación en PowerShell para Windows x64**, fuera del repositorio. La versión y la suma corresponden al [ZIP oficial v1.35.1](https://github.com/axllent/mailpit/releases/tag/v1.35.1).

```powershell
$dir = Join-Path $env:LOCALAPPDATA 'AYTANA\Mailpit-1.35.1'
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$zip = Join-Path $dir 'mailpit.zip'
Invoke-WebRequest 'https://github.com/axllent/mailpit/releases/download/v1.35.1/mailpit-windows-amd64.zip' -OutFile $zip
if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne '9d2c3cff5066130b4ec441a6d4e8bc53bc291ad9eaaab640ae120f912d708d27') { throw 'ZIP no verificado' }
Expand-Archive -LiteralPath $zip -DestinationPath $dir
```

**Terminal 1**. Abrir el buzón en http://127.0.0.1:8025. Detener con Ctrl+C para cerrar el buzón temporal.

```powershell
if (Get-ChildItem Env:MP_*) { throw 'Revisar configuración MP_* antes de iniciar Mailpit' }
& "$env:LOCALAPPDATA\AYTANA\Mailpit-1.35.1\mailpit.exe" --listen 127.0.0.1:8025 --smtp 127.0.0.1:1025 --disable-version-check --smtp-disable-rdns --quiet
```

**Terminal 2**. Para invitaciones de desarrollo, revisar que DATABASE_URL y APP_DATABASE_URL apunten a la instancia local aytana_dev con sus respectivos roles. Se requieren las migraciones hasta la 014 para incluir el estado de invitación en la ficha. El comando de migración aplica todas las pendientes. Revisarlas y obtener autorización antes de ejecutarlo. No imprimir el archivo .env. Usar únicamente datos ficticios.

```powershell
Set-Location C:\plataforma-nero\backend
# Una sola vez, tras revisar y autorizar la migración local
npm run db:deploy:local
if ($LASTEXITCODE -ne 0) { throw 'Revisar la migración' }
$env:NODE_ENV = 'development'
$env:MAIL_DELIVERY = 'mailpit'
$env:ACTIVATION_BASE_URL = 'http://localhost:3000'
$env:SMTP_HOST = '127.0.0.1'
$env:SMTP_PORT = '1025'
$env:SMTP_FROM = 'avisos@aytana.test'
npm run build
if ($LASTEXITCODE -eq 0) { npm start }
```

**Terminal 3**. Arrancar [Next en modo API](../README.md#acceso-global-y-empresarial-mediante-api-local). Desde la ficha pendiente, emitir la invitación. Cerrar la sesión global. En Mailpit pulsar **Activar mi cuenta**, revisar la empresa y confirmar la contraseña. El login selecciona Empresa. Para desactivar el correo, reiniciar Express con `MAIL_DELIVERY=off`.

ACTIVATION_BASE_URL debe coincidir exactamente con un origen local permitido por CORS_ORIGINS. Por defecto se usa http://localhost:3000. No se deriva del Host de la petición. El enlace usa un fragmento que el navegador omite en GET. La interfaz lo retira de la barra y mantiene el secreto en memoria durante la activación. No compartir el enlace ni añadir seguimiento de clics, analítica o registro de cuerpos. POST /api/v1/invitaciones/consultar devuelve únicamente la razón social tras validar el secreto, sin consumirlo. Tiene cuota propia por IP. POST /api/v1/invitaciones/aceptar revalida bajo bloqueo. Los correos antiguos con código manual deben reemplazarse.

El servidor exige entorno explícito, orígenes y servicios locales, SMTP IPv4 en 127.0.0.1 con puerto 1024–65535 y remitente @aytana.test. Una configuración incompatible deja el correo deshabilitado. El puerto debe pertenecer exclusivamente al Mailpit iniciado arriba. No hay autenticación SMTP ni cifrado en este transporte de loopback. En producción queda deshabilitado. Un proveedor futuro deberá implementar EntregaSecretos con TLS verificado, autenticación y secretos del servidor, previa autorización.

**Prueba autónoma** desde backend con las migraciones de aytana_test al día. Usa un segundo proceso Mailpit aislado con puertos aleatorios y elimina su buzón al finalizar. No requiere activar Mailpit en .env.

```powershell
$env:MAILPIT_EXE = "$env:LOCALAPPDATA\AYTANA\Mailpit-1.35.1\mailpit.exe"
npm run test:mailpit
```

### Invitación inicial y activación

`npm run test:invitaciones` prueba el flujo real contra **aytana_test**, usando los roles locales existentes y una entrega efímera en memoria. Aplicar las migraciones de prueba con `node scripts/migrate-local.mjs --test`.

- `POST /api/v1/invitaciones/inicial`: JSON `{ "empresaId": "UUID", "operacion": "emitir" }`; operaciones `emitir`, `revocar`, `reemplazar`. Requiere cookie de sesión global vigente y permiso `empresas.invitacion_inicial`. Solo retorna identificador y expiración; nunca correo, contraseña o token. Revocar devuelve ambos campos nulos. Destinatario y rol proceden de la membresía inicial pendiente, no del cliente.
- `POST /api/v1/invitaciones/aceptar`: JSON con `token`, `contrasena` y `confirmacion` coincidentes (15–256 caracteres). No requiere sesión previa, pero sí secreto vigente y los controles CSRF. No crea sesión; después de aceptar se usa el login empresarial existente.
- Ambos POST requieren Origin permitido, `X-AYTANA-CSRF: 1` y Content-Type JSON. Incluyen rate limiting y errores normalizados; OpenAPI contiene el contrato completo.
- Sin adaptador autorizado se devuelve HTTP 503. EntregaMemoria solo admite NODE_ENV=test y aytana_test local. La migración 012 permite tambión invitaciones en aytana_dev con conexión PostgreSQL por loopback.
- Caducidad de **48 horas fijada en SQL** conforme a la autorización; INVITATION_TTL_SECONDS aún no permite cambiar ese plazo. Reemplazar revoca el secreto anterior. No cambia contraseñas existentes, no agrega permisos empresariales ni marca el correo ficticio como verificado.
- Las funciones SECURITY DEFINER revalidan identidad y alcance y no amplían los grants de escritura de tablas de aytana_app. Su propietario es el migrador existente, sujeto a FORCE RLS; restauran contexto, usan search_path fijo y no son ejecutables por PUBLIC. La conexión migradora sigue siendo exclusivamente administrativa.
- La entrega SMTP se intenta después del commit. Si falla se devuelve 503 ENTREGA_FALLIDA. Puede existir una invitación abierta. Restablecer Mailpit y reemplazarla para invalidar el código anterior, o revocarla. No hay reintento automático.

Las pruebas conservan la auditoría inmutable y desactivan cuentas ficticias al finalizar. No deben ejecutarse contra aytana_dev.

### Recuperación de contraseña y sesiones propias

Pruebas con `npm run test:recuperacion`. La migración 008 mantiene la recuperación limitada a aytana_test.

| Método y ruta bajo /api/v1 | Contrato |
| --- | --- |
| POST /recuperacion/solicitar | JSON `correo`. HTTP 202 y mensaje genérico para cuentas aptas, desconocidas, desactivadas o fallo de entrega. Nunca devuelve identificador ni token. |
| POST /recuperacion/confirmar | JSON `token`, `contrasena`, `confirmacion` coincidentes, 15–256 caracteres. HTTP 204 sin nueva sesión; 400 genérico si el secreto no puede consumirse. |
| GET /auth/sesiones | Cookie válida. Devuelve solo sesiones propias no expiradas ni revocadas: id, creada, expira, ambito y actual. Sin hashes, tokens, IP ni datos de otras cuentas. |
| POST /auth/sesiones/revocar | Cookie válida y JSON `sesionId`. HTTP 204; 404 idéntico para ajena, inexistente o no activa. Si es la actual, limpia cookie. |
| POST /auth/sesiones/cerrar-todas | Cookie válida y JSON `{}`. HTTP 204; revoca todas las sesiones propias activas, incluida la actual, y limpia cookie. |

Todos los POST reutilizan Origin autorizado, JSON y X-AYTANA-CSRF: 1. OpenAPI documenta los doce endpoints actuales. No se puede administrar sesiones ajenas por ser administrador global. La sesión conserva las 8 horas configuradas, sin tiempo de inactividad ni máximo de sesiones añadido; permisos y estado de cuenta se resuelven de nuevo en cada petición.

Recuperación: secreto aleatorio de 32 bytes, SHA-256 en BD, 30 minutos fijados en SQL y consumo único. Una nueva solicitud apta revoca las anteriores. Confirmar actualiza Argon2id, consume el secreto y revoca todas las sesiones y restantes solicitudes en la misma transacción; no activa cuentas/empresas ni concede permisos. El bloqueo asesor de cuenta compartido con login evita emitir una sesión basada en el hash anterior después del reset. `RECOVERY_TTL_SECONDS` sigue en configuración histórica, pero no modifica los 30 minutos fijados en esta operación.

Recuperación usa EntregaSecretos con entrega en memoria o SMTP en aytana_test. Sin adaptador o si falla la comprobación previa de SMTP, devuelve 503 antes de consultar la cuenta. Ante un fallo posterior, la solicitud conserva la respuesta genérica 202 y registra solo evento y correlación. Un nuevo intento revoca la solicitud anterior.

Límites por endpoint de recuperación: IP y cuenta independientes. Solicitar usa correo canónico hasheado como clave incluso para cuentas inexistentes; confirmar resuelve cuenta mediante el secreto vigente, usando clave opaca de token para inválidos. Variables `RECOVERY_RATE_LIMIT_IP_MAX` y `RECOVERY_RATE_LIMIT_ACCOUNT_MAX`, inicialmente 10 por `RATE_LIMIT_WINDOW_MS` (15 minutos). Stores en memoria por instancia: almacenamiento distribuido, pruebas de carga y evaluación de canales temporales quedan pendientes antes de producción; igualdad de respuestas no acredita resistencia completa a enumeración por tiempos.

La migración añade FORCE RLS a recuperacion_contrasena, sin grants de tabla para aytana_app. Funciones SECURITY DEFINER con search_path fijo, EXECUTE sin PUBLIC y validación de secreto/estado; auditoría sin secretos. Se conservan los privilegios de tablas anteriores. Excepción técnica pendiente de revisión de producción: cuenta/credencial/sesion mantienen el acceso SQL limitado existente para resolver autenticación antes de identidad; la gestión propia se restringe en servidor por cuenta derivada de sesión, consultas parametrizadas y pruebas cruzadas. No se acredita RLS de identidad para esas tablas ni protección frente a una conexión SQL de app comprometida. Revisión a cargo del mantenimiento backend antes de habilitar datos reales; no ampliar grants para resolver esta brecha.
