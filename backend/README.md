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

20 modelos; cuatro migraciones versionadas:

1. Estructura/FK/índices generados con `prisma migrate diff --from-empty`, sin conexión.
2. CHECK, índices parciales, protección de identidad/admin inicial, auditoría, ciclos y consumo único.
3. RLS empresarial ENABLE/FORCE, política por `app.empresa_id`, sin contexto = sin acceso.
4. Lectura de membresía propia autenticada, auditoría de autenticación y permisos específicos de sesiones.

Las cuatro migraciones están aplicadas en ambas bases. El primer intento de la 001 en desarrollo
falló por CREATE SCHEMA redundante: se revirtió, se corrigió antes de aplicarla y se conserva el historial.
RLS no sustituye permisos funcionales: aytana_app tiene lectura explícita, creación/revocación de sesiones
e inserción de auditoría, sin propiedad ni BYPASSRLS; no dispone de CRUD empresarial.
No usar el migrador como conexión API. El servicio valida cuenta/membresía/roles antes
de fijar SET LOCAL dentro de la transacción. Alta inicial global y consulta de auditoría global
necesitan tareas posteriores: no se incluye un bypass global genérico. Los registros globales
no tienen aislamiento por tenant y nunca deben exponerse por consultas genéricas.

Las duraciones iniciales se validan con Zod: sesión 8 h, recuperación 30 min, invitación 48 h.
El servicio calcula expiración de sesiones y guarda únicamente SHA-256 del secreto aleatorio de 32 bytes.
Argon2id verifica las credenciales; el CHECK SQL no sustituye esa verificación. Recuperación e invitaciones
mantienen solo sus parámetros previos y no tienen endpoints; no se envía correo.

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
Las pruebas de estructura cotejan ambas bases con los nombres declarados en migraciones y esquema.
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
cuentas, MFA, alta inicial de credenciales, recuperación o invitaciones. Faltan definición de despliegue
TLS/proxy, backups/restauración y permisos/contratos de siguientes dominios antes de producción.
