# Administración de empresas, identidad y permisos

## Activos — alcance aprobado el 15 de diciembre de 2026

La migración 019 concede los cuatro permisos de Activos únicamente al rol activo `administrador_empresarial_inicial` de empresas activas con administrador inicial activo y al activarse los futuros. No modifica concesiones de otros roles. Todas las rutas bajo `/api/v1/organizacion/activos` requieren sesión empresarial, `activos.consultar` y `sedes.consultar`. Las escrituras validan además la membresía contra la sesión, la protección CSRF y el permiso específico.

| Operación | Permiso adicional | Alcance |
|---|---|---|
| GET / y GET /{id} | Ninguno | Búsqueda paginada y ficha de activos sin archivar de la empresa de la sesión. |
| GET /opciones | `activos.crear` o `activos.editar` | Sedes propias sin archivar. Solo identificador y nombre de puestos propios sin archivar y responsables con persona, cuenta y membresía activas. |
| POST / | `activos.crear` | Acrónimo opcional, único por empresa si se informa, ignorando mayúsculas y espacios repetidos entre registros sin archivar. |
| POST /{id}/editar | `activos.editar` | Versión vigente y referencias propias. Se permiten sedes, puestos y responsables independientes, todos opcionales. |
| POST /{id}/eliminar | `activos.eliminar` | Versión vigente y archivado lógico sin cascadas. |

El recuento en Organizaciones exige también `organizacion.consultar`. Los activos sin archivar, incluso inactivos, bloquean el archivado de sus sedes y puestos propietarios. No hay entidades persistidas que referencien todavía un activo. Al incorporar una, revisar sus bloqueos antes de habilitarla. No se otorgan permisos de gestión de puestos, personas, archivos o agrupaciones de sedes.

## Departamentos — alcance aprobado el 14 de diciembre de 2026

La 018 concede `departamentos.consultar`, `departamentos.crear`, `departamentos.editar` y `departamentos.eliminar` al rol activo `administrador_empresarial_inicial` de empresas activas con administrador inicial activo y en activaciones futuras. No se amplían otros roles. Todas las rutas bajo `/api/v1/organizacion/departamentos` exigen sesión empresarial y los permisos `departamentos.consultar`, `sedes.consultar` y `procesos.consultar`. El servidor deriva la empresa de la sesión. La membresía enviada en escrituras solo sirve de comprobación contra la sesión.

| Operación | Permiso adicional | Alcance |
|---|---|---|
| GET / y GET /{id} | Ninguno | Listado paginado y detalle propios sin archivados. Total de hijos directos. |
| GET /opciones | Crear o editar departamentos | Sedes, procesos, superiores y personas propias. Solo identificador y nombre del responsable con persona, cuenta y membresía activas. |
| POST / | `departamentos.crear` | Nombre único por sede entre registros sin archivar, ignorando espacios repetidos y mayúsculas. Sede obligatoria, proceso y superior opcionales en la misma sede. |
| POST /{id}/editar | `departamentos.editar` | Versión vigente. Sin ciclos ni autorreferencias. Reasignar hijos antes de cambiar la sede. |
| POST /{id}/eliminar | `departamentos.eliminar` | Archivar con versión vigente y sin hijos no archivados. No hay borrado físico. |

El recuento en Organizaciones requiere además `organizacion.consultar`. Un departamento inactivo sigue vinculado hasta el archivado. Un vínculo vigente impide archivar su sede o proceso y trasladar ese proceso a otra sede. Los conflictos devuelven 409. Los identificadores de departamentos ajenos se tratan como inexistentes y las referencias incompatibles se rechazan.

## Procesos — alcance aprobado el 14 de diciembre de 2026

La migración 017 concede únicamente los cuatro permisos de Procesos al rol empresarial inicial activo para administradores iniciales actuales y al activarse los futuros. No amplía otros roles. Todas las operaciones bajo `/api/v1/organizacion/procesos` exigen sesión empresarial, `procesos.consultar` y `sedes.consultar`. Las escrituras validan además membresía coincidente, origen y CSRF.

| Operación | Permiso adicional | Límites |
|---|---|---|
| GET / | Ninguno | Procesos propios sin archivar. Los recuentos de Organizaciones y Sedes requieren además acceso a la ficha correspondiente. |
| GET /{id} | Ninguno | Ficha propia con sede y disponibilidad de vínculos. Sin datos de otros procesos, puestos ni archivos. |
| POST / | `procesos.crear` | Nombre único por empresa entre procesos sin archivar, sin distinguir mayúsculas ni espacios repetidos. Sede activa propia. |
| POST /{id}/editar | `procesos.editar` | Versión actual. Nombre, sede, tipo y descripción. El cambio de sede se bloquea con padre, subprocesos activos o puestos vinculados. |
| POST /{id}/eliminar | `procesos.eliminar` | Versión actual y archivado sin cascadas. Se bloquea con subprocesos activos o puestos vinculados. |

## Sedes — alcance aprobado el 14 de diciembre de 2026

La migración 016 concede los cuatro permisos de Sedes exclusivamente al rol empresarial activo `administrador_empresarial_inicial` de administradores iniciales activos existentes y al activar nuevas membresías iniciales. No modifica roles globales ni otros roles empresariales. Todas las rutas bajo `/api/v1/organizacion` exigen sesión empresarial. Las escrituras de Sedes requieren también la membresía coincidente, origen permitido y CSRF.

| Ruta relativa | Permisos empresariales | Alcance |
|---|---|---|
| GET /sedes | `sedes.consultar` | Listado propio sin archivadas, búsqueda y paginación. Para ver el recuento en la ficha de la organización se requiere también `organizacion.consultar`. |
| GET /sedes/{id} | `sedes.consultar` | Ficha propia y existencia de dependencias, sin datos de registros vinculados. |
| POST /sedes | `sedes.consultar` y `sedes.crear` | Denominación obligatoria y única por empresa entre sedes sin archivar, ignorando mayúsculas y espacios repetidos. Acrónimo opcional sin unicidad. |
| POST /sedes/{id}/editar | `sedes.consultar` y `sedes.editar` | Versión vigente y los seis campos de sede. Enviar null para vaciar campos opcionales. |
| POST /sedes/{id}/eliminar | `sedes.consultar` y `sedes.eliminar` | Archivado con versión vigente, bloqueado por procesos o puestos vinculados. Sin borrado en cascada. |

## Organización propia — alcance aprobado el 14 de diciembre de 2026

La migración 015 concede los dos permisos siguientes al rol activo `administrador_empresarial_inicial` para administradores iniciales activos y al aceptar nuevas invitaciones iniciales. No se conceden a otros roles ni al ámbito global. La sesión y los permisos vigentes se comprueban por operación.

| Operación | Permisos empresariales necesarios | Alcance |
|---|---|---|
| GET /api/v1/organizacion | `organizacion.consultar` | Ficha de la empresa activa propia. Sin estructura ni vínculos a otros módulos. |
| POST /api/v1/organizacion/editar | `organizacion.consultar` y `organizacion.editar` | Solo nombre comercial, correo de contacto y teléfono. La membresía enviada debe coincidir con la de la sesión y la versión debe estar vigente. |

Las propuestas más amplias de la matriz histórica siguen pendientes. RUC, razón social, domicilio fiscal, estado, moneda y zona horaria no se pueden modificar mediante estas operaciones.

## Incremento autorizado: alta empresarial pendiente (2026-12-09)

`empresas.crear` ya está autorizado e implementado mediante POST /api/v1/administracion/empresas. Migración 011 aplicada solo en test, concesión exclusiva al rol global inicial; no cambia empresas.consultar ni empresas.invitacion_inicial. DTO de alta con los mismos ocho campos administrativos. Crea empresa/cuenta/membresía pendientes, persona inactiva y rol empresarial inicial sin concesiones; sin credencial, puesto, sesión, invitación ni activación automática. No reabre el CLI.

RUC duplicado o correo existente: 409 controlado, sin modificar ni vincular identidades existentes. Reutilización de cuentas continúa pendiente de un flujo específicamente autorizado. Valida campos explícitos y usa una función SQL acotada con autorización de sesión/permiso, bloqueo, auditoría y rollback. No concede escrituras generales al runtime. Detalles, validaciones y pruebas en ESTADO-PROYECTO.md.

Dev verificado mediante solo lectura: 001–010 aplicadas, permisos de consulta/invitación presentes; 011 pendiente. Pruebas manuales de consulta satisfactorias comunicadas por el propietario. Las propuestas restantes de la matriz (delegación, último administrador, bajas, revocación por transiciones, etc.) no quedan autorizadas por esta implementación.

Revisión focalizada del código local de `nero`, 9 de diciembre de 2026. No es una auditoría de los 24 módulos. La matriz es una propuesta de autorización: **no se crean permisos ni se asignan roles** en esta tarea.

Actualización de la fase posterior: el propietario aprobó `empresas.consultar` global y la proyección administrativa de ocho campos. Implementados ambos GET del catálogo en `backend/src/dominios/empresas`; migración 010 aplicada solo en test, con concesión exclusiva al rol inicial. Las demás capacidades de la matriz siguen siendo propuestas. Consulta de solo lectura confirmó 001–009 aplicadas en dev, por lo que quedan superadas las referencias históricas a 006–009 pendientes. Véase ESTADO-PROYECTO.md para pruebas y siguientes pasos. No se implementó delegación, baja, protección del último administrador ni CRUD de roles; esas reglas requieren aprobación específica.

## Mecanismos y dependencias existentes

| Área | Implementación observada | Evidencia |
| --- | --- | --- |
| Administración de plataforma | Listado/búsqueda/filtro de empresas, alta y ficha. Alta demo crea empresa y administrador pendientes. Abrir una empresa activa cambia la identidad local al administrador inicial: no debe trasladarse al backend como suplantación. | `app/plataforma/empresas/page.tsx`, `nueva/page.tsx`, `[empresaId]/ficha-empresa.tsx`; `contexto/demostracion.tsx`, `agregarEmpresa` y `seleccionarEmpresa` |
| Organización empresarial | Empresa y Organización son el mismo registro. Consulta de empresa activa y estructura; edición de identidad/perfil solo para Administrador demo. Creación y eliminación empresarial no disponibles. | `app/gestion/organizacion/page.tsx`; `configuracion/formulario-empresa.tsx`; `actualizarEmpresa` en el contexto |
| Equipo e invitaciones | Lista y filtros, detalles, invitación local, edición de nombre/correo/rol/puesto y eliminación con dependencias. Administrador inicial protegido. La aceptación demo por identificador no equivale a aceptación segura por secreto. | `app/gestion/personas/usuarios/page.tsx`, `invitar/page.tsx`; `componentes/organizacion/editor-usuario.tsx`; `contexto/demostracion.tsx` |
| Roles demo | Administrador, Operador y Consulta son descripciones propuestas; la propia interfaz advierte que no restringe todas las operaciones por rol. | `datos-demo/usuarios.ts`; `app/gestion/personas/usuarios/roles-equipo.tsx` |
| Puestos y niveles | CRUD, relaciones empresariales, importación Excel y descarga de ficha PDF. Niveles Sin acceso/Lectura/Edición/Revisión/Aprobación por función; no equivalen a concesiones backend. | `componentes/organizacion/gestor-estructura.tsx`, `importar-puestos.tsx`, `pdf-puesto.ts`; `datos-demo/organizacion.ts` |
| Verificación y log demo | Consulta y registro de observaciones de revisión. No cambia roles, permisos, estado o invitaciones. El log reúne altas y revisiones locales, no accesos autenticados. | `componentes/modulos/personas-accesos.tsx` |
| Modelo relacional | Cuenta separada de persona empresarial; persona con cuenta opcional mediante membresía; una membresía activa por cuenta y un rol empresarial por membresía. Puesto pertenece a persona. FKs compuestas evitan referencias entre empresas. | `backend/prisma/schema.prisma`; migraciones 001/002; `DISENO-POSTGRESQL.md` |
| Autorización real | Identidad reconstruida por sesión y estados vigentes; permisos consultados en cada petición. Roles y concesiones globales separados de empresariales. `enEmpresa` exige empresa y permiso explícito. | `backend/src/dominios/autenticacion/{repositorio,servicio,sesiones}.ts` |
| Invitación inicial | Único permiso administrativo real identificado: `empresas.invitacion_inicial`, global. Emisión/revocación/reemplazo limitados a empresas pendientes; aceptación transaccional mediante secreto. Entrega solo en test; sin CRUD general. | `backend/src/dominios/invitaciones/`; migraciones 006/007 |

El formulario de alta demo ofrece país PE y moneda PEN, pero `crearEmpresa` transmite solo razón social, nombre comercial, RUC y administrador/correo. No asumir que todos los campos visibles tienen persistencia equivalente en PostgreSQL. El backend deberá mapear explícitamente los campos admitidos, sin importar instantáneas demo.

## Matriz preliminar por operación

Los códigos siguientes, salvo `empresas.invitacion_inicial`, son **candidatos**, no permisos concedidos. Tener rol Administrador demo no concede ninguno. Una operación empresarial requiere sesión empresarial vigente, permiso explícito y comprobación de objeto/referencias en su empresa.

| Ámbito / funcionalidad | Operación real | Permiso candidato o existente | Límites y decisión pendiente |
| --- | --- | --- | --- |
| Global / catálogo de empresas | Consultar listado y ficha administrativa | `empresas.consultar` | Definir proyección mínima: no habilita estructura, personas, documentos ni perfil interno de otras empresas. |
| Global / alta empresarial | Crear empresa pendiente y preparar administrador inicial | `empresas.crear` | Reutilizar invariantes del aprovisionamiento, sin reutilizar ni reabrir su bloqueo de un solo uso. No activar ni conceder permisos automáticamente. |
| Global / invitación inicial | Emitir, revocar, reemplazar | `empresas.invitacion_inicial` **existente** | Mantener permiso acotado y controles actuales; no convertirlo en administrador genérico de empresas. |
| Empresarial / organización | Consultar detalles y resumen propio | `organizacion.consultar` | Contadores/enlaces no autorizan por sí mismos a leer el recurso de destino. |
| Empresarial / configuración de organización | Editar identidad, contacto y preferencias | `organizacion.editar` | Lista explícita de campos; no aceptar estado, propietario, RUC u otros atributos no editables en el formulario como escritura masiva. Logo requiere futuro almacenamiento privado validado. |
| Empresarial / personas del equipo | Consultar, buscar, filtrar y ver detalles | `personas.consultar` | Proyección de personas/membresías; no entregar credenciales, tokens ni datos globales de la cuenta. |
| Empresarial / equipo | Invitar | `membresias.invitar` | Invitaciones ordinarias todavía no implementadas; definir cuenta existente, cambio de empresa, caducidad/reemplazo y roles asignables. |
| Empresarial / equipo | Editar datos de persona | `personas.editar` | Separar nombre/puesto de correo de autenticación. Editar correo global de cuenta necesita regla propia confirmada. |
| Empresarial / equipo | Cambiar rol empresarial | `membresias.asignar_rol` | Separar del formulario de datos generales. Definir quién asigna qué roles; impedir autoescalamiento y proteger administrador inicial. |
| Empresarial / equipo | Eliminar registro demo | Sin código final hasta resolver semántica | No traducir a borrar `cuenta`. Acordar desactivar membresía, archivar persona o eliminar cuando proceda; respetar dependencias y auditoría. |
| Empresarial / puestos | Consultar / crear / editar / eliminar | `puestos.consultar`, `puestos.crear`, `puestos.editar`, `puestos.eliminar` | Entidad laboral, no rol. Validar sedes/procesos/personas y dependencias. No importar los niveles demo como concesiones. |
| Empresarial / puestos | Importar Excel / descargar plantilla y ficha PDF | `puestos.importar`, `puestos.descargar` | Importación existe y merece operación independiente; validar filas/referencias y límites antes de confirmar. No hay exportación genérica de todas las entidades acreditada aquí. |
| Empresarial / revisión de accesos demo | Consultar / registrar revisión | `revisiones_personas.consultar`, `revisiones_personas.crear` | Solo observaciones. No es aprobación, habilitación ni cambio de permisos. Modelo persistente de revisiones fuera del núcleo actual. |
| Empresarial / log demo | Consultar eventos locales | Sin permiso de auditoría real derivado | El futuro acceso a auditoría debe especificar alcance, campos y finalidad; no inventar edición/eliminación. |
| Empresarial / roles y mapa propuesto | Consultar descripción/niveles | Catálogo de roles y capacidades por definir | No hay CRUD de roles funcional demostrado por `RolesEquipo`. Administración de concesiones requiere aprobación de la matriz y de límites de delegación. |

**Aprobar:** ninguna operación de aprobación real identificada en este alcance. El rótulo de nivel «Aprobación» no basta para crear permisos. **Exportar:** no se añade a empresas/cuentas/roles porque no se observó esa operación. **Administrar/configurar:** se descompone en acciones explícitas; no se propone un permiso comodín. **Eliminar empresa/global account:** no se propone a partir de botones deshabilitados o funciones inexistentes.

Login, logout, recuperación y gestión de sesiones propias siguen los controles actuales de identidad/secreto/CSRF; no necesitan permisos funcionales inventados. La aceptación inicial se autoriza por secreto válido, no por un rol empresarial todavía pendiente.

## Hallazgos y corrección de RLS

1. **Reproducido:** con `aytana_app`, sin GUC de identidad, en test se podían leer 83 cuentas, 75 credenciales, 86 sesiones y 29 asignaciones globales (solo se consultaron y mostraron recuentos). Los filtros de servicios no constituían RLS en esas cuatro tablas.
2. **Código vulnerable a mezcla de ámbitos:** las políticas de descubrimiento de membresía propia dependían de cuenta, no de ámbito. Una cuenta con ambos roles podía obtener filas empresariales bajo contexto global. Se añadió una prueba de identidad dual, sin conceder acceso empresarial al rol global.
3. **Corrección 009:** FORCE RLS en `cuenta`, `credencial`, `sesion`, `cuenta_rol_global`; lecturas propias, búsqueda inicial acotada por correo o hash de sesión, inserción/revocación de sesión propia. Las cuatro políticas de descubrimiento empresarial exigen ámbito empresarial. Sin grants nuevos a `aytana_app`, sin modificar migraciones aplicadas.
4. **Servidor:** lecturas iniciales de login en transacción; `SET LOCAL` mediante `set_config(..., true)`. Resuelve identidad después de comprobar contraseña/sesión, limpia correo/hash de búsqueda y empresa previa al cambiar contexto. Conserva bloqueo de cuenta y relectura del hash después de esperar, para evitar login concurrente con contraseña sustituida.
5. **Límite explícito:** los GUC son contexto de servidor, no credenciales verificables por PostgreSQL. Esto protege consultas con contexto omitido o filtros incompletos; no protege frente a un atacante con acceso SQL capaz de establecer GUC arbitrarios. Autorización por operación y consultas parametrizadas siguen siendo obligatorias.
6. **Excepción de mantenimiento:** las cuatro tablas nuevas tienen política exclusiva `identidad_mantenimiento` para `aytana_migrator`, propietario de esquema y operador offline. Necesaria para bootstrap y funciones SECURITY DEFINER existentes que resuelven identidad antes de conocer la cuenta. No se concede al runtime ni se elimina FORCE RLS. Responsable de revisión: mantenimiento backend. Controles: conexión separada, sin membresías de roles, sin BYPASSRLS/superusuario, EXECUTE restringido, `search_path` fijo y validación de secreto/alcance en las funciones. Regresiones de invitaciones/recuperación y privilegios verifican este límite; no se modifican esas funciones.
7. **Catálogos compartidos:** `permiso`, `rol_global`, `rol_global_permiso` conservan lectura de definiciones globales no asociadas a una identidad. Sin escritura runtime; las asignaciones a cuentas sí quedan protegidas. Excepción limitada al catálogo actual, a revisar por mantenimiento backend antes de añadir información sensible. No autoriza listar cuentas ni empresas. Estructura comprueba grants y pruebas de identidad comprueban asignaciones propias.

Solo se aplicó 009 en `aytana_test`. **En dev continúan pendientes 006–009** y esta defensa no se declara desplegada allí. No se activó la empresa pendiente ni se concedieron permisos funcionales reales. Los fixtures ficticios quedan desactivados y sus sesiones revocadas; se conserva la auditoría.

## Secuencia concreta de endpoints (propuesta, no implementados)

1. **Confirmar matriz y proyecciones.** Resolver decisiones de abajo; definir capacidades asignables sin importar roles/permisos demo. Conservar `GET /api/v1/auth/session` para identidad propia. No agregar un selector de empresa que suplante usuarios.
2. **Lecturas administrativas globales:** `GET /api/v1/administracion/empresas` y `GET /api/v1/administracion/empresas/:id`, con `empresas.consultar`, campos mínimos y mecanismo SQL acotado. No habilitar un `SET empresa_id` arbitrario para dar acceso a todas las tablas. Pruebas: global sin permiso, empresarial, UUID ajeno y exclusión de datos internos.
3. **Alta global pendiente:** `POST /api/v1/administracion/empresas`, con `empresas.crear`, transacción de empresa/persona/cuenta pendiente/membresía y rol permitido predefinido. Reutilizar validaciones/invariantes; definir caso de correo existente antes de implementarlo. Integrar el endpoint ya existente `POST /api/v1/invitaciones/inicial` sin ampliar su permiso. La entrega sigue bloqueada fuera de test.
4. **Consultas empresariales:** `GET /api/v1/empresa`, `/personas`, `/membresias`, `/roles` y catálogo de permisos empresariales asignables. Derivar empresa de la sesión, proyección por recurso, paginación, exclusión de cuentas ajenas. La lectura de cuenta global no se obtiene por compartir empresa: el DTO combina datos empresariales autorizados, no abre RLS de todas las cuentas.
5. **Edición propia de organización/personas:** `PATCH /api/v1/empresa` y `/personas/:id`, solo campos permitidos. Resolver previamente perfil/logo y cambio de correo. Pruebas de referencias cruzadas, mass assignment, estado/rol manipulados y rollback.
6. **Roles y membresías:** primero consultas; después `POST/PATCH /api/v1/roles`, sustitución controlada de sus permisos y cambio de rol de membresía, únicamente tras acordar límites de delegación. Un rol empresarial nunca recibe permisos globales. No se propone CRUD de roles globales ni creación manual de cuentas con contraseña por otro usuario.
7. **Invitaciones ordinarias y bajas:** implementar una vez confirmados cuentas existentes, protección del administrador inicial, transición de membresía e impacto sobre sesiones. Revocación/archivado según entidad; no ofrecer DELETE de cuentas como equivalente al borrado demo. Probar concurrencia y conservación de historial/auditoría.

Cada incremento requiere OpenAPI, Zod, autorización por acción, RLS real con rol app, pruebas IDOR/BOLA y regresión de sesiones/permisos antes de conectarlo al frontend. No se han registrado estos endpoints ni nuevos permisos en esta tarea.

## Decisiones empresariales pendientes

- Concesiones exactas de Administrador, Operador y Consulta; quién puede crear/editar roles y qué permisos puede delegar. No basta con que el editor posea un permiso para asumir que puede concederlo.
- Campos globales visibles/editables en la ficha administrativa versus perfil interno; autorización de las capacidades globales propuestas y quién las recibirá.
- Cuenta ya existente al crear una empresa o invitar: reuso de identidad, historial y membresía activa única; no rechazar permanentemente una cuenta por un registro histórico ni activarla implícitamente.
- Cambio del correo de autenticación y de administrador inicial; continuidad mínima de administración y separación de persona/membresía/cuenta.
- Baja de usuario, empresa o rol: desactivar, archivar o eliminar; dependencias, sesiones, auditoría y conservación. No se fijan plazos de retención.
- Persistencia de campos de perfil empresarial y revisiones locales que no están definidos en el núcleo; no agregar tablas o campos automáticamente.

## Validación y alcance

- Regresión en PostgreSQL 18.7 test: autenticación/HTTP, invitaciones, recuperación/sesiones, infraestructura, integridad, estructura, concurrencia y configuración. **62 resultados únicos cubiertos y aprobados tras corregir la aserción estructural**, sin fallos pendientes ni omitidos. Primera ejecución: 60 aprobados y 2 fallidos (el test estructural y su contenedor, por representar `pg_policies.roles` como array en vez del texto devuelto); se repitieron solo esos 2 y aprobaron.
- Cuatro nuevos casos: cero lecturas de identidad sin contexto; lecturas propias y bloqueo de inserción/revocación ajena; identidad dual global/empresarial; misma conexión tras commit/rollback y cambio de cuenta. Se verifican 20 tablas, 133 restricciones, 45 índices, 33 políticas y 17 tablas FORCE RLS; los privilegios runtime no se amplían.
- Build/TypeScript backend correcto. Lint general sin errores; permanecen dos avisos previos (`detalle-operativo.tsx`, `seguimiento.tsx`). Build frontend correcto, sin modificar frontend. No se repitió navegación ni auditoría de módulos.
- `git diff --check` correcto; Git avisa de normalización LF/CRLF en archivos locales. Archivos de esta tarea: este informe, `ESTADO-PROYECTO.md`, migración `202612090009_identidad_rls/migration.sql`, autenticación `repositorio.ts` y `servicio.ts`, pruebas `autenticacion.test.mjs` y `estructura.test.mjs`. Las demás diferencias locales pertenecen a trabajos anteriores y se conservaron.
- Graphify: comprobación previa detectó 31 diferencias sobre 108 fuentes indexables. Se usaron búsquedas focalizadas; no se confió en el grafo obsoleto ni se regeneró. Backend no pertenece a sus raíces autorizadas.
- Siguiente tarea: aprobar las capacidades/proyección del catálogo administrativo global e implementar únicamente sus endpoints de lectura y pruebas, antes del alta empresarial general.

## Normas y objetivos · 021 y 022

Ámbito empresarial. La 022 concede los seis permisos solo al rol activo administrador_empresarial_inicial de las empresas activas actuales y futuras mediante el flujo de membresía inicial. El administrador global no hereda acceso. Las operaciones se restringen a la empresa de la sesión.

| Operación | Permisos |
| --- | --- |
| Listado, detalle e historial de acciones y fechas | normas.consultar |
| Alta | normas.consultar y normas.crear |
| Edición con versión | normas.consultar y normas.editar |
| Archivado con versión | normas.consultar y normas.archivar |
| Restauración con versión | normas.consultar y normas.restaurar |
| CSV de la vista filtrada completa | normas.consultar y normas.exportar |

Sin borrado definitivo, carga de archivos ni permisos sobre otros módulos. Los nombres sin archivar son únicos por empresa y tipo, incluidos los de registros inactivos.

## Personalización de interfaz · 023

Las rutas tienen el prefijo /api/v1/organizacion/personalizacion. Las preferencias se comparten entre miembros de una misma empresa.

| Operación | Requisito |
| --- | --- |
| GET /inicio | Sesión empresarial válida con acceso al dashboard. Solo paneles e indicadores. |
| GET en la raíz | personalizacion.consultar. Incluye la versión. |
| POST /editar | personalizacion.consultar y personalizacion.editar, membresía inicial y rol administrador_empresarial_inicial activos, CSRF y versión. |

Se conceden ambos permisos al rol empresarial inicial de empresas activas actuales y futuras. El dashboard no requiere concederlos a otros roles. La visibilidad no concede acceso a módulos ni a sus datos.

## Organización — Configuración empresarial (024)

| Operación bajo /api/v1/organizacion | Autorización y alcance |
|---|---|
| GET /configuracion | Membresía activa de administrador inicial con rol administrador_empresarial_inicial, organizacion.consultar y organizacion.configurar. Empresa de la sesión. |
| POST /configuracion/editar | Mismos requisitos, CSRF y versión vigente. Solo nombre comercial, correo de contacto, teléfono y actividad. Evento organizacion.configurar. |
| POST /editar | Se conservan organizacion.consultar y organizacion.editar. Solo los tres campos de contacto e identidad comercial previos, sin actividad. |

La 024 concede únicamente organizacion.configurar al rol inicial de empresas activas existentes y al activarse nuevas empresas. Ambos formularios utilizan empresa.version. Un conflicto devuelve 409 y exige recargar. Sin permisos globales ni escritura directa de aytana_app. País fijo de la interfaz peruana, sin nueva columna. Ubicación, identidad fiscal, forma jurídica, tipo de contribuyente, moneda y zona horaria no se modifican. Logotipo pendiente de almacenamiento privado.
