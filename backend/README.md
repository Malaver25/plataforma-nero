# Núcleo de AYTANA

Infraestructura independiente; sin endpoints, conexión al login ni importación demo.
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

20 modelos; tres migraciones versionadas:

1. Estructura/FK/índices generados con `prisma migrate diff --from-empty`, sin conexión.
2. CHECK, índices parciales, protección de identidad/admin inicial, auditoría, ciclos y consumo único.
3. RLS empresarial ENABLE/FORCE, política por `app.empresa_id`, sin contexto = sin acceso.

Las tres migraciones están aplicadas en ambas bases. El primer intento de la 001 en desarrollo
falló por CREATE SCHEMA redundante: se revirtió, se corrigió antes de aplicarla y se conserva el historial.
RLS no sustituye permisos funcionales: aytana_app tiene lectura mínima explícita, sin propiedad ni BYPASSRLS;
sus futuros permisos de escritura deben definirse por servicio autorizado.
No usar el migrador como conexión API. El futuro servicio validará cuenta/membresía/roles antes
de fijar SET LOCAL dentro de la transacción. Alta inicial global, autenticación y auditoría global
necesitan operaciones específicas: no se incluye un bypass global genérico. Los registros globales
no tienen aislamiento por tenant y nunca deben exponerse por consultas genéricas.

Las duraciones iniciales se validan con Zod: sesión 8 h, recuperación 30 min, invitación 48 h.
Los futuros servicios deben calcular y enviar `expira_en`; no se crea una sesión ni se envía correo
en esta etapa. La credencial permite hash PHC Argon2id; el CHECK no verifica criptográficamente el
hash y no sustituye una biblioteca Argon2id. Express y Argon2 aún no se instalan porque no hay endpoints
ni operaciones de contraseña en esta tarea.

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
El rol app solo recibe SELECT explícito sobre once tablas empresariales protegidas por RLS.
No recibe acceso a secretos, tablas globales de autenticación, migraciones, DDL o escrituras.
Ampliar GRANT únicamente según los servicios que se autoricen posteriormente.

Las pruebas de concurrencia crean fixtures con UUID en aytana_test y las eliminan por sus propios
identificadores al terminar; una interrupción del proceso puede requerir revisar esos fixtures.
Prueban contención real entre conexiones, unicidad de membresía, consumo condicional y ciclos bajo
READ COMMITTED. No constituyen una prueba de carga ni validan otros niveles de aislamiento.
Las pruebas de estructura cotejan ambas bases con los nombres declarados en migraciones y esquema.
RLS por variable de sesión depende de un servidor confiable que valide el contexto: conocer las
credenciales SQL permite elegir ese contexto. No proporciona autenticación por sí mismo.
Referencias: [psql y password](https://www.postgresql.org/docs/18/app-psql.html),
[RLS y FORCE](https://www.postgresql.org/docs/18/ddl-rowsecurity.html).
