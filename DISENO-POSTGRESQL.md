# AYTANA — Fase 2: diseño relacional del núcleo

Fecha: 7 de diciembre de 2026. Estado: **diseño autorizado; implementación no iniciada**. Base: [MODELO-DATOS.md](MODELO-DATOS.md), apartados 3 y 7–11. No se repite el inventario de módulos. Este documento propone un esquema lógico concreto; no contiene migraciones ejecutables.

**Actualización de autorización:** se inicia la implementación de infraestructura y esquema en `backend/`, según la tarea posterior del propietario. Quedan aprobados un rol por membresía, una membresía activa por cuenta, separación global/empresarial, alta global y activación tras aceptación inicial, RUC peruano, Argon2id, sesiones de 8 horas, recuperación de 30 minutos e invitaciones de 48 horas. RLS es defensa requerida antes de datos reales. Las menciones históricas a «implementación no iniciada» o duraciones pendientes describen el diseño previo; esta actualización las sustituye exclusivamente en esos puntos. Endpoints, retención, importación de permisos demo y reglas de negocio restantes no quedan autorizados implícitamente. Estado de ejecución y limitaciones en ESTADO-PROYECTO.md.

## 1. Alcance y decisiones

**Aprobado por el propietario:** Next.js/TypeScript/Tailwind existentes; futura API Node.js/Express/TypeScript, PostgreSQL, Prisma y Zod; monolito modular en el mismo repositorio, API en `backend/`. Cuenta, persona empresarial y membresía separadas; inicialmente una membresía activa por cuenta; roles globales/empresariales separados de puestos; denegación por defecto; UUID; Argon2id; sesiones revocables; secretos de invitación/recuperación aleatorios, con hash, caducidad y uso único; archivos privados externos; Decimal; instantes UTC y fechas civiles.

**Propuestas técnicas de este documento:** un rol empresarial por membresía inicialmente (como el rol único actual); cuenta vinculada a persona únicamente a través de membresía; un puesto actual opcional por persona; claves empresariales compuestas; estados como `text` + CHECK; borrado restringido; correo canónico único; hashes SHA-256 para secretos de alta entropía; 32 bytes aleatorios para secretos. No son nuevas reglas de contratistas ni autorizaciones operativas aprobadas.

**Fuera del núcleo:** documentos operativos, evaluación/habilitación, directorios comerciales, contabilidad, requisitos legales, retención y formularios pendientes. Se incluyen sedes, procesos y relación puesto–proceso porque los puestos actuales los necesitan. No se crea otra entidad Organización: sigue siendo Empresa. Departamentos y activos se incorporarán en su fase, no son dependencias obligatorias del núcleo de identidad.

Se consultaron AGENTS y ESTADO-PROYECTO y se reutilizó la auditoría. No fue necesaria una nueva exploración del grafo: los archivos y dependencias del núcleo ya están identificados y esta tarea diseña relaciones, no cambia código indexado. Graphify no sustituye un ER ni requiere actualización por documentación. Versiones de PostgreSQL y Prisma **pendientes de fijar**; las capacidades específicas se contrastaron con documentación oficial y deben verificarse con las versiones elegidas antes de generar migraciones.

## 2. Diagrama entidad-relación

Las líneas representan relaciones lógicas. Las FK compuestas, roles de actor y nulabilidad detallada se especifican en el diccionario; Mermaid no expresa todas las restricciones. La asociación Cuenta–Persona existe exclusivamente a través de Membresía.

```mermaid
erDiagram
  EMPRESA ||--o{ SEDE : contiene
  EMPRESA ||--o{ PERSONA : contiene
  EMPRESA ||--o{ MEMBRESIA : delimita
  EMPRESA ||--o{ ROL_EMPRESARIAL : define
  SEDE ||--o{ PROCESO : ubica
  SEDE ||--o{ PUESTO : ubica
  PROCESO o|--o{ PROCESO : padre
  PUESTO ||--o{ PUESTO_PROCESO : vincula
  PROCESO ||--o{ PUESTO_PROCESO : vincula
  PUESTO o|--o{ PERSONA : puesto_actual
  CUENTA ||--o{ MEMBRESIA : pertenece
  PERSONA ||--o| MEMBRESIA : acceso_opcional
  ROL_EMPRESARIAL ||--o{ MEMBRESIA : autoriza
  ROL_EMPRESARIAL ||--o{ ROL_EMPRESARIAL_PERMISO : concede
  PERMISO ||--o{ ROL_EMPRESARIAL_PERMISO : especifica
  CUENTA ||--o{ CUENTA_ROL_GLOBAL : recibe
  ROL_GLOBAL ||--o{ CUENTA_ROL_GLOBAL : asigna
  ROL_GLOBAL ||--o{ ROL_GLOBAL_PERMISO : concede
  PERMISO ||--o{ ROL_GLOBAL_PERMISO : especifica
  CUENTA ||--o| CREDENCIAL : autentica
  CUENTA ||--o{ SESION : inicia
  MEMBRESIA o|--o{ SESION : contexto_empresarial
  EMPRESA ||--o{ INVITACION : destino
  PERSONA ||--o{ INVITACION : destinataria
  ROL_EMPRESARIAL ||--o{ INVITACION : rol_propuesto
  CUENTA ||--o{ RECUPERACION_CONTRASENA : solicita
  EMPRESA o|--o{ EVENTO_AUDITORIA : ambito
  CUENTA o|--o{ EVENTO_AUDITORIA : actor
  EMPRESA ||--o{ ARCHIVO : propietaria
  CUENTA ||--o{ ARCHIVO : carga
  ARCHIVO o|--o| EMPRESA : logo
  ARCHIVO o|--o{ PROCESO : adjunto
```

El diagrama permite varias membresías por cuenta estructuralmente; el índice parcial limita las activas a una. Una persona empresarial puede no tener membresía ni cuenta. Varias personas en empresas diferentes pueden corresponder a la misma cuenta a lo largo del tiempo, sin fusionar sus datos personales.

## 3. Convenciones comunes del diccionario

- N = nullable; NN = NOT NULL. Campos listados juntos comparten tipo/nulabilidad. No hay columnas implícitas salvo los grupos expresamente indicados a continuación.
- **B**: `id uuid NN PK`, `creado_en timestamptz(3) NN`, `actualizado_en timestamptz(3) NN`, `version integer NN DEFAULT 1`. UUID generado en servidor; timestamps de servidor; `version > 0`, incremento condicionado al actualizar para concurrencia optimista. No usar fecha como versión.
- **T**: B + `empresa_id uuid NN FK empresa(id)` y `UNIQUE(empresa_id,id)`. Se aplica solo a tablas indicadas T. Aunque `id` sea único globalmente, la clave candidata compuesta permite FK que comprueban tenant.
- Tablas de unión/seguridad/eventos tienen columnas completas propias: no heredan B/T salvo indicación expresa.
- FK por defecto: `ON DELETE RESTRICT`, `ON UPDATE RESTRICT`. Los IDs y pertenencia empresarial no se cambian; trasladar datos entre empresas no es una edición corriente. No se define cascada de datos operativos.
- `text` para nombres/códigos; límites de interfaz actuales se validan en Zod y se reflejan en CHECK cuando sean reglas confirmadas. No inventar límites de negocio nuevos.
- `date` para nacimiento y otras fechas civiles. `timestamptz(3)` para eventos, caducidad y auditoría; representa instantes y se intercambia como ISO UTC, la visualización es local. Zona horaria empresarial: identificador IANA validado por la aplicación.
- `numeric(p,s)` → Prisma Decimal para importes futuros; el núcleo no tiene importes y no agrega columnas monetarias artificiales. Precisión/escala y redondeo se fijarán por dominio; nunca Float para dinero ni conversión a Number que pierda precisión.
- Estados técnicos de este documento son propuestas cerradas, independientes de los estados operativos de los 24 módulos. No crear un catálogo global editable de todos los estados.

## 4. Diccionario de tablas

### 4.1 Empresa y estructura necesaria

| Tabla / base | Columnas adicionales: tipo, nulabilidad | Claves y restricciones |
|---|---|---|
| `empresa` / B | `razon_social text NN`; `nombre_comercial text N`; `ruc text NN`; `estado text NN`; `archivado_en timestamptz(3) N`; `tipo_persona, forma_juridica, actividad, correo_contacto, telefono, direccion, region, ciudad, codigo_postal text N`; `moneda text NN`; `zona_horaria text NN`; `logo_archivo_id uuid N` | `UNIQUE(ruc)`. Inicialmente conservar RUC de 11 dígitos de la demo, no afirmar soporte RFC/NIT. Estado propuesto `pendiente/activa/inactiva`; archivado exige `inactiva`. CHECK textos obligatorios no vacíos. FK `(id,logo_archivo_id) → archivo(empresa_id,id)`; NULL permite no tener logo. No requiere UNIQUE adicional: la pertenencia del archivo y la FK compuesta ya impiden usarlo como logo de otra empresa. |
| `sede` / T | `denominacion text NN`; `direccion, acronimo, localidad, provincia, pais text N`; `archivado_en timestamptz(3) N` | No imponer nombre/acrónimo únicos sin confirmación. Archivado no borra procesos/puestos. Equivale a `Sede.nombre` actual. |
| `proceso` / T | `sede_id uuid NN`; `padre_id uuid N`; `nombre text NN`; `tipo text NN`; `descripcion text N`; `adjunto_archivo_id uuid N`; `archivado_en timestamptz(3) N` | FK `(empresa_id,sede_id) → sede(empresa_id,id)`; padre a `(empresa_id,id)` de proceso; archivo a `(empresa_id,id)` de archivo. CHECK tipo `estrategico/operativo/apoyo` y `padre_id <> id`. Ciclos de varios nodos: regla transaccional adicional. No exigir misma sede entre padre/hijo sin requisito confirmado. No imponer exclusividad del archivo entre procesos de una misma empresa sin requisito confirmado; cada proceso conserva como máximo un adjunto actual. |
| `puesto` / T | `sede_id uuid NN`; `nombre text NN`; `responsabilidades, requisitos, riesgo, revision, descripcion_puesto, otros_detalles text N`; `requiere_validacion_periodica boolean N`; `caracteristicas_visibles boolean N`; `archivado_en timestamptz(3) N` | FK empresarial a sede. Se preserva NULL de opciones no configuradas. Riesgo histórico es texto hasta aprobar catálogo/escala; no truncar o recodificar al migrar. **No contiene concesiones de seguridad**. |
| `puesto_proceso` / sin B | `empresa_id, puesto_id, proceso_id uuid NN` | PK `(empresa_id,puesto_id,proceso_id)`; FK compuestas a puesto y proceso. Ambas deben ser de la empresa; no imponer misma sede sin confirmar. |

La empresa no almacena copia de nombre/correo de su administrador. Su equipo administrador se obtiene de membresías y roles; la condición de administrador inicial/protegido se conserva en membresía. El perfil actual se incorpora a Empresa sin una tabla 1:1 innecesaria. Las reglas de unicidad de razón social de la demo deberán confirmarse: no se impone unicidad mundial por razón social como identificador legal.

### 4.2 Cuenta, persona y membresía

| Tabla / base | Columnas adicionales: tipo, nulabilidad | Claves y restricciones |
|---|---|---|
| `cuenta` / B | `correo text NN`; `correo_canonico text NN`; `estado text NN`; `correo_verificado_en timestamptz(3) N`; `desactivada_en timestamptz(3) N` | `UNIQUE(correo_canonico)` incluso desactivada; canonicalización inicial trim + minúsculas, sin quitar puntos ni alias `+`. CHECK canónico igual a normalización acordada. Estados `pendiente/activa/desactivada`; desactivación coherente con timestamp. No empresa, puesto, nombre laboral ni token aquí. |
| `persona` / T | `nombre text NN`; `apellidos text N`; `correo_contacto text N`; `fecha_nacimiento date N`; `puesto_id uuid N`; `estado text NN`; `archivado_en timestamptz(3) N` | FK compuesta a puesto. Estados `activa/inactiva`; archivada implica inactiva. Sin unicidad por nombre o correo de contacto; sin `cuenta_id`. Nombre legado puede conservarse completo si no hay apellidos desglosados, sin inferirlos. Otros atributos de trabajador se definirán en su dominio, no aquí. |
| `membresia` / T | `cuenta_id, persona_id, rol_empresarial_id uuid NN`; `estado text NN`; `activada_en, desactivada_en timestamptz(3) N`; `administrador_inicial boolean NN DEFAULT false` | FK cuenta; FK `(empresa_id,persona_id) → persona(empresa_id,id)` y `(empresa_id,rol_empresarial_id) → rol_empresarial(empresa_id,id)`. `UNIQUE(empresa_id,cuenta_id)`, `UNIQUE(empresa_id,persona_id)`, `UNIQUE(cuenta_id,id)` para sesiones. Estados `pendiente/activa/inactiva`. Índice único parcial sobre `cuenta_id` cuando `estado='activa'`. |

Una membresía existente se reactiva; no se insertan duplicados cuenta–empresa para simular historia. Los cambios de estado quedan en auditoría. La persona puede existir antes de invitación y sin cuenta. Una membresía pendiente/inactiva no concede acceso. Activar requiere cuenta activa, persona activa no archivada, empresa activa no archivada y rol activo; estas condiciones entre tablas no se resuelven con CHECK de fila.

Propuesta de coherencia temporal de membresía mediante CHECK: `pendiente` exige ambas fechas NULL; `activa` exige `activada_en` no NULL y `desactivada_en` NULL; `inactiva` exige `desactivada_en` no NULL y permite activación NULL si nunca llegó a activarse. Las fechas no preceden a `creado_en`; si hay ambas, desactivación no precede a activación. Reactivar actualiza la fecha de activación actual y limpia desactivación; los ciclos anteriores quedan en auditoría. En Cuenta, `desactivada_en` es no NULL si y solo si estado es `desactivada`. Son reglas propuestas del estado actual, no tablas históricas adicionales.

`administrador_inicial` conserva la protección actual; no concede permisos por sí mismo. Propuesta: índice parcial único por `empresa_id` donde sea true para impedir dos iniciales. No obliga a que siempre exista uno desde el primer paso de alta. No eliminar/cambiar su rol desde CRUD ordinario; transferencia, sustitución o recuperación de administración requieren decisión explícita. No se propone una regla nueva de «último administrador» como requisito confirmado.

### 4.3 Roles y permisos

| Tabla | Columnas: tipo, nulabilidad | Claves y restricciones |
|---|---|---|
| `permiso` | `id uuid NN PK`; `codigo text NN`; `ambito text NN`; `recurso text NN`; `accion text NN`; `descripcion text NN` | `UNIQUE(codigo)`, `UNIQUE(ambito,recurso,accion)`, `UNIQUE(id,ambito)`; CHECK ámbito `global/empresarial`. Catálogo técnico controlado por código/migraciones, no permisos arbitrarios editables. |
| `rol_global` | `id uuid NN PK`; `codigo text NN`; `nombre text NN`; `activo boolean NN DEFAULT true` | `UNIQUE(codigo)`. Inicial: administrador de plataforma; no habilita datos tenant por sí mismo. |
| `cuenta_rol_global` | `cuenta_id, rol_global_id uuid NN`; `asignado_en timestamptz(3) NN`; `asignado_por_cuenta_id uuid N` | PK `(cuenta_id,rol_global_id)`; ambas FK; asignador FK a cuenta, NULL únicamente para bootstrap técnico auditado. Revocación elimina asociación y registra evento. |
| `rol_global_permiso` | `rol_global_id, permiso_id uuid NN`; `ambito text NN DEFAULT 'global'` | PK `(rol_global_id,permiso_id)`; FK rol; CHECK ámbito global y FK `(permiso_id,ambito) → permiso(id,ambito)`. Imposible asociar permiso empresarial. |
| `rol_empresarial` / T | `codigo, nombre text NN`; `descripcion text N`; `activo boolean NN DEFAULT true`; `es_base boolean NN DEFAULT true` | `UNIQUE(empresa_id,codigo)`. Iniciales Administrador, Operador, Consulta, instanciados por empresa. Edición de roles personalizados pendiente; la tabla no autoriza esa interfaz. |
| `rol_empresarial_permiso` | `empresa_id, rol_empresarial_id, permiso_id uuid NN`; `ambito text NN DEFAULT 'empresarial'` | PK `(empresa_id,rol_empresarial_id,permiso_id)`; FK rol `(empresa_id,rol_empresarial_id)`; CHECK ámbito empresarial; FK `(permiso_id,ambito)` a permiso. |

No hay permisos directos por usuario, jerarquía de roles, denegaciones excepcionales, múltiples roles empresariales ni tablas puesto–permiso en esta fase. Un rol por membresía reduce ambigüedad. La unión rol–permiso permite acciones explícitas sin convertir Aprobación en permiso universal. La regla futura de conversión de permisos de puestos de la demo debe aprobarse antes de importar; no ignorarlos ni transformarlos automáticamente en privilegios mayores. Puesto seguirá siendo organización laboral. Este es un cambio de diseño propuesto, no un cambio efectuado al frontend.

### 4.4 Credenciales y sesiones

| Tabla | Columnas: tipo, nulabilidad | Claves y restricciones |
|---|---|---|
| `credencial` | `cuenta_id uuid NN PK/FK cuenta`; `hash_argon2id text NN`; `creada_en, cambiada_en timestamptz(3) NN` | 0..1 por cuenta. Formato PHC de Argon2id incluye sal y parámetros; no columnas de contraseña, sal manual ni secreto recuperable. Cuenta pendiente puede carecer de credencial. Costes de Argon2id se calibrarán, no se fijan sin medir servidor. |
| `sesion` | `id uuid NN PK`; `cuenta_id uuid NN FK`; `membresia_id uuid N`; `ambito text NN`; `secreto_hash bytea NN`; `creada_en, expira_en timestamptz(3) NN`; `revocada_en timestamptz(3) N` | `UNIQUE(secreto_hash)`; CHECK longitud hash 32 bytes, expiración posterior a creación y revocación no anterior; ámbito `global/empresarial`; CHECK explícito: `(ambito=global y membresia_id IS NULL)` o `(ambito=empresarial y membresia_id IS NOT NULL)`. FK `(cuenta_id,membresia_id) → membresia(cuenta_id,id)` con MATCH SIMPLE. |

Sesión empresarial deriva su empresa de la membresía: no duplicar un `empresa_id` editable e inconsistente. Sesión global exige un rol global activo en cada autorización; una cuenta común sin membresía activa no entra al panel global. El servidor revalida cuenta, membresía, empresa y rol, no solo la existencia de cookie. Un cambio/revocación de rol no deja privilegios cacheados durante toda la vida de la sesión. No se necesita snapshot de permisos en Sesión. Se revalida también que la persona asociada esté activa y no archivada. Los endpoints de cuenta (logout/recuperación) no reciben por ello facultades empresariales.

Propuesta de transporte: secreto aleatorio de 32 bytes generado con CSPRNG; cookie `__Host-aytana_session`, `HttpOnly`, `Secure`, `Path=/`, sin `Domain`, `SameSite=Lax` si el despliegue lo permite; en BD solo SHA-256. El ID público de sesión no es su secreto. En producción HTTPS obligatorio. Origen de frontend/API pendiente: priorizar un mismo origen mediante proxy, con protección CSRF/Origin en operaciones de cambio; no relajar cookies a ciegas si cambian dominios. No localStorage/IndexedDB para sesión o contraseñas.

No se fijan duraciones, renovación deslizante ni sesiones simultáneas máximas: son decisiones pendientes. Login exitoso crea una sesión nueva; logout la revoca. Desactivar cuenta o recuperar contraseña revoca las sesiones correspondientes en la misma transacción; desactivar membresía revoca sus sesiones empresariales. La consulta de estado sigue siendo obligatoria para cubrir cualquier revocación concurrente.

### 4.5 Invitaciones y recuperación

| Tabla | Columnas: tipo, nulabilidad | Claves y restricciones |
|---|---|---|
| `invitacion` | `id uuid NN PK`; `empresa_id, persona_id, rol_empresarial_id uuid NN`; `correo_canonico text NN`; `secreto_hash bytea NN`; `creada_por_cuenta_id uuid NN`; `creada_en, expira_en timestamptz(3) NN`; `consumida_en, revocada_en timestamptz(3) N`; `consumida_por_cuenta_id uuid N` | FK empresa; FK compuestas persona/rol a mismo tenant; creador/consumidor FK cuenta. `UNIQUE(secreto_hash)` y longitud 32. CHECK caducidad; consumo y consumidor ambos NULL o ambos NN; consumo/revocación mutuamente excluyentes, no anteriores a creación; consumo anterior a expiración. |
| `recuperacion_contrasena` | `id uuid NN PK`; `cuenta_id uuid NN FK`; `secreto_hash bytea NN`; `creada_en, expira_en timestamptz(3) NN`; `consumida_en, revocada_en timestamptz(3) N` | Hash único, 32 bytes; mismas reglas temporales y exclusión consumo/revocación. No contiene contraseña nueva ni hash de contraseña pendiente. |

Secreto de 32 bytes con CSPRNG y SHA-256 en reposo; no usar Argon2id para estos secretos aleatorios ni reutilizar secretos entre finalidades. Se entrega solo por canal de correo confirmado en implementación; no se incluye en auditoría/logs/URLs de telemetría. La aplicación evita filtros que revelen si existe una cuenta.

No persistir `expirada` como estado: se deriva de `expira_en`; «pendiente» es no consumida/no revocada y no vencida. Índice único parcial propuesto para invitaciones abiertas `(empresa_id,correo_canonico)` con consumo/revocación NULL; una invitación vencida continúa ocupando ese índice hasta revocarla al reenviar. No usar `now()` en el predicado del índice. Una invitación no crea ni activa una membresía hasta su aceptación.

Persona destinataria se crea o selecciona dentro de la empresa antes de invitar. Si la cuenta existe, la aceptación debe demostrar control de esa cuenta; el enlace no debe reemplazar su contraseña ni añadir una membresía sin comprobaciones. Si no existe la cuenta, se crea cuenta y credencial y se vincula mediante membresía a la persona ya referenciada por la invitación, sin crear otra persona. No reasignar una persona ya vinculada a otra cuenta.

**Consumo concurrente:** transacción con bloqueos en orden consistente (empresa si aplica, cuenta, persona/membresía y finalmente token), comprobar secreto/finalidad/expiración/estado, actualizar consumo de forma condicional y exigir exactamente una fila; crear o activar membresía o cambiar credencial; registrar auditoría. La restricción de membresía activa decide conflictos entre aceptaciones simultáneas de empresas distintas. Si la cuenta aún no existe, UNIQUE(correo_canonico) arbitra la creación concurrente; el conflicto obliga a releer y demostrar control de la cuenta existente, nunca a sobrescribir su credencial. En recuperación, bloquear cuenta y comprobar token tras el bloqueo; consumir uno, revocar otros pendientes y sesiones de esa cuenta atómicamente. Un fallo revierte toda la operación. Zod valida estructura de entrada; la transacción y las restricciones resuelven la concurrencia.

La relación creador de invitación–empresa es autorización, no simple FK: puede ser un administrador empresarial autorizado o el administrador global durante alta inicial. El global no obtiene por ello membresía ni acceso empresarial. El correo aceptado debe coincidir con el objetivo canónico; esa comparación, el estado del rol/persona y el alcance del creador requieren servicio transaccional, no CHECK entre tablas. No se diseña aún tabla independiente de verificación de correo: su necesidad para altas/cambios de correo debe definirse, sin mezclar tokens de distinta finalidad.

### 4.6 Archivos privados y auditoría

| Tabla / base | Columnas adicionales: tipo, nulabilidad | Claves y restricciones |
|---|---|---|
| `archivo` / T | `clave_objeto text NN`; `nombre_original, mime_declarado text NN`; `tamano_bytes bigint NN`; `sha256 bytea N`; `estado text NN`; `subido_por_cuenta_id uuid NN`; `archivado_en timestamptz(3) N` | `UNIQUE(clave_objeto)` dentro del namespace del proveedor configurado; FK cuenta cargadora; CHECK tamaño ≥0, hash NULL o 32 bytes; estados propuestos `pendiente/disponible/fallido`. No URL pública, credenciales del proveedor ni binario en esta tabla. |
| `evento_auditoria` | `id uuid NN PK`; `empresa_id uuid N FK`; `actor_cuenta_id uuid N FK`; `actor_membresia_id uuid N`; `ocurrido_en timestamptz(3) NN`; `accion text NN`; `resultado text NN`; `tipo_recurso text N`; `recurso_id uuid N`; `correlacion_id uuid NN`; `detalle jsonb NN DEFAULT {}` | FK `(empresa_id,actor_membresia_id) → membresia(empresa_id,id)` y `(actor_cuenta_id,actor_membresia_id) → membresia(cuenta_id,id)`; CHECK si hay membresía ambos empresa/cuenta NN. Recurso tipo/ID ambos presentes o ambos ausentes. `resultado` propuesto `exito/denegado/error`. Recurso es referencia histórica no polimórfica con falsa FK. |

El almacenamiento externo y PostgreSQL no comparten transacción: reservar metadatos pendientes, cargar objeto privado, verificar carga y marcar disponible; tratar fallos y objetos huérfanos con reconciliación posterior. Logo/adjunto solo pueden usarse si archivo disponible y de la empresa; el estado del archivo se comprueba en servicio. No se obliga un proveedor ni se agregan colas/microservicios. Descargar requiere autorización actual y, si se usa URL firmada, validez corta; no guardar URL firmada como identidad permanente.

Auditoría es append-only para el rol de ejecución de la API. La identidad del actor la añade el servidor, nunca el formulario. Actor NULL se permite para eventos anónimos o de sistema, definidos por acción; empresa NULL identifica ámbito global, no derecho de lectura universal. No registrar hashes, tokens, cookies, contraseñas ni cuerpos arbitrarios: JSON de detalles mediante lista permitida por acción. Un error/denegación no debe desaparecer por rollback de la operación que intentaba auditar: distinguir evento de éxito en transacción y evento de fallo posterior. El recurso histórico no bloquea su borrado; las FK de actores sí lo restringen mientras no se apruebe anonimización/retención. No garantiza inmutabilidad frente al propietario de la BD. Acceso a eventos globales y empresariales se separa.

## 5. Restricciones, cardinalidades y ciclo de vida

1. Una empresa tiene muchas personas, sedes, procesos, puestos y roles. Las personas pueden carecer de membresía. Una cuenta puede tener varias membresías históricas/pendientes/inactivas, **como máximo una activa**. Una persona empresarial tiene como máximo una membresía; una cuenta, como máximo una por empresa.
2. Toda referencia empresarial se expresa con `empresa_id` y el ID destino, no con FK solo por ID. Tener UUID difíciles de adivinar no aporta autorización. PK/UNIQUE compuestos son destinos reales de FK; índices parciales no sirven como clave referenciada. [PostgreSQL: restricciones](https://www.postgresql.org/docs/current/ddl-constraints.html).
3. NULL en una FK compuesta opcional solo está permitido para el ID relacionado; `empresa_id` sigue NN. MATCH SIMPLE permite, por ejemplo, persona sin puesto. CHECK de auditoría cubre su combinación especial con empresa/actor opcionales.
4. Actividad de cuenta/persona/empresa/rol y autorización se revisan en cada operación. No intentar un CHECK que consulte otras filas/tablas: usar transacción y bloqueos. Para activación administrativa concurrente con desactivación, servicios toman bloqueos en orden estable empresa → cuenta → persona/membresía → token, si aplica; la transacción vuelve a comprobar estados. Las escrituras ajenas a la API no quedan autorizadas por estos contratos.
5. Archivado conserva historia y relaciones; desactivación impide acceso o nuevos usos según entidad. Propuesta: empresa/persona/sede/proceso/puesto archivados no aceptan nuevas asignaciones; sus referencias históricas siguen legibles con permiso. No vaciar FK históricas para archivar. Cuenta y membresía se desactivan, no se «archivan» para eludir controles.
6. Eliminación física solo para registros sin dependencias y cuando la regla del dominio lo permita. No habilitar borrado de actores, administradores protegidos ni evidencias mientras retención/anonimización estén pendientes. Retención de sesiones/tokens/auditoría no se fija por conveniencia técnica.
7. Jerarquía Proceso: CHECK evita autorreferencia; detectar ciclos multihop con consulta recursiva en transacción. Para garantía ante escritores/concurrencia fuera del servicio, trigger con serialización por empresa; ambas operaciones que cambien padres deben tomar el mismo bloqueo. Un trigger que solo lee sin coordinación no basta ante dos cambios simultáneos.
8. Activación de empresa pendiente por aceptación del primer administrador y protección de administrador inicial requieren confirmar ciclo de alta. El bootstrap se realizará en transacción: empresa pendiente, rol empresarial base, persona destinataria, invitación; luego aceptación y activación según la regla aprobada. No crear cuentas activas con contraseñas por defecto.

## 6. Índices iniciales justificados

PK y UNIQUE ya generan índices: no duplicarlos con índices idénticos. Los siguientes son candidatos iniciales vinculados a consultas concretas, no optimización por volumen supuesto.

| Tabla / índice | Finalidad |
|---|---|
| Cuenta: UNIQUE correo canónico | Login y prevención de cuentas duplicadas. |
| Membresía: UNIQUE cuenta donde activa | Garantía concurrente de una membresía activa por cuenta. |
| Membresía: UNIQUE empresa/cuenta, empresa/persona y cuenta/id; UNIQUE empresa/id por T | Identidad de relación y FK; búsqueda de sesión/contexto. |
| Membresía: `(empresa_id,rol_empresarial_id)` | Miembros por rol y control de dependencias al retirar rol. |
| Membresía: UNIQUE empresa donde administrador_inicial | Como máximo un administrador inicial protegido. |
| Persona/Puesto/Proceso: `(empresa_id,puesto_id)` / `(empresa_id,sede_id)` / `(empresa_id,sede_id)` | Listados de estructura y FK de uso frecuente. |
| Proceso: `(empresa_id,padre_id)`; PuestoProceso: `(empresa_id,proceso_id)` | Descendientes y relación inversa; la PK de la unión ya sirve para procesos por puesto. |
| RolEmpresarial: UNIQUE empresa/código; Permiso: UNIQUE código y ámbito/recurso/acción | Identificación estable y asignaciones sin duplicados. |
| Uniones globales/empresariales: índices por rol o permiso cuando no sean prefijo de PK | Revocación/dependencias; crear únicamente los necesarios para las consultas de administración. |
| Sesión: UNIQUE secreto_hash; `(cuenta_id)`, `(membresia_id)`, `(expira_en)` | Resolver cookie, revocar por cuenta/membresía y localizar expiradas. Expiración no autoriza borrado automático aún. |
| Invitación: UNIQUE secreto_hash; parcial UNIQUE empresa/correo canónico abierta; `(expira_en)` | Consumo y reenvío controlado. Añadir índices FK empresa/persona y empresa/rol para dependencias. |
| Recuperación: UNIQUE secreto_hash; `(cuenta_id)`, `(expira_en)` | Consumo/revocación de otras solicitudes y consulta de caducadas. |
| Auditoría: `(empresa_id,ocurrido_en,id)`, `(actor_cuenta_id,ocurrido_en,id)` | Paginación estable y consulta por tenant/actor autorizados. No GIN global sobre datos sensibles por defecto. |
| Archivo: UNIQUE clave_objeto; `(empresa_id,creado_en,id)` | Identidad externa y listado paginado empresarial. |

Verificar planes de consulta y carga real en implementación; no se propone particionado, búsqueda trigram ni materialización todavía. Estados y nombres no necesitan índices individuales por defecto. Los índices de consulta no sustituyen FK ni autorización.

## 7. Matriz preliminar de autorización

P = propuesta para aprobación de negocio. «Con permiso» exige cuenta/sesión/empresa/membresía/rol activos y acción empresarial concedida. Ausencia de concesión = denegación; no hay comodín implícito.

| Operación | Sin sesión | Cuenta con rol global y sesión global | Administrador empresarial | Operador / Consulta |
|---|---|---|---|---|
| Login, solicitud de recuperación | Sí, con controles antiabuso | Sí | Sí | Sí |
| Consumir invitación/recuperación | Solo prueba de secreto vigente y flujo correspondiente | Mismas pruebas, sin atajo | Mismas pruebas | Mismas pruebas |
| Crear empresa y emitir invitación inicial | No | P: permiso global explícito de alta | No | No |
| Consultar administración de plataforma | No | Solo metadatos globales autorizados | No por su rol empresarial | No |
| Consultar personas, puestos, archivos o datos internos de otra empresa | No | **No** por rol global | No | No |
| Acceder a su empresa | No | Solo mediante membresía propia activa y sesión empresarial separada | Con permiso | Con permiso; Consulta no escribe |
| Editar perfil de empresa | No | No implícito | P: permiso empresarial | No por defecto |
| Gestionar personas/membresías/invitaciones/roles | No | Solo alta inicial autorizada; no administración interna general | P: permisos específicos, sin elevar a rol global | No por defecto |
| Consultar/gestionar puestos y procesos | No | No implícito | Con permiso | P: Operador con acción; Consulta solo lectura concedida |
| Conceder roles globales | No | Pendiente bootstrap/procedimiento de gobierno; no autoservicio por defecto | No | No |
| Consultar auditoría | No | Eventos globales autorizados, no detalles empresariales | P: eventos de su empresa con permiso específico | No por defecto |
| Cerrar su sesión | No aplica | Revoca sesión actual | Revoca sesión actual | Revoca sesión actual |

Una cuenta que tenga rol global y membresía debe elegir ámbito de sesión; no sumar privilegios globales a permisos empresariales. Aprobación/Revisión no se equiparan a Editar para todos los recursos. La matriz funcional de módulos queda fuera de esta fase; su ausencia deniega, no concede. No se importan los permisos demo como autorización definitiva sin correspondencia aprobada.

## 8. Aislamiento multiempresa e integración modular

1. Express autentica la cookie de sesión, obtiene membresía y deriva empresa. Todo repositorio empresarial exige contexto tipado `{cuentaId,membresiaId,empresaId}`; el cuerpo de petición no decide el tenant. Zod rechaza campos no previstos y valida DTO; Prisma ejecuta consultas con ámbito empresarial explícito.
2. FK compuestas impiden enlaces cruzados incluso si un servicio se equivoca. No impiden por sí solas leer filas ajenas: cada SELECT/UPDATE/DELETE, descarga, exportación y búsqueda necesita filtro/autorización. Los endpoints globales acceden únicamente a metadatos administrativos permitidos, no a repositorios empresariales genéricos.
3. RLS como defensa adicional **propuesta, no requisito ya implementado**: si se adopta, usar rol de ejecución sin BYPASSRLS ni propiedad de tablas, políticas por operación y tenant, con SET LOCAL dentro de transacción. Con pool de Prisma, nunca SET persistente en una conexión compartida. Propietario/migrador separados. Probar ausencia de contexto, reuse de conexiones, operaciones globales y relaciones; no afirmar que activar RLS resuelve por sí solo autorizaciones funcionales. [PostgreSQL: seguridad por fila](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).
4. Monolito modular futuro: `backend/` agrupará identidad, empresas, organización, autorización, archivos y auditoría. Un solo servicio desplegable; no crear carpetas ni dependencias ahora. Los servicios coordinan transacciones; las rutas Express no manipulan snapshots globales de IndexedDB. Prisma no sustituye servicio de autorización ni reglas de negocio.
5. El frontend conserva sus DTO/UI; adaptadores traducirán roles, fechas e identificadores. No se elimina IndexedDB ni se conecta a la BD durante diseño. Pruebas demo no acreditan aislamiento de servidor.

## 9. Prisma y SQL complementario

No se generan SQL ni schema.prisma en esta fase. El diseño exige los siguientes mecanismos, aunque la sintaxis concreta depende de la versión que se fije.

| Mecanismo | Expresión prevista / complemento |
|---|---|
| UUID, Date, Decimal, Json, timestamptz, PK, UNIQUE/FK compuestas e índices normales | Modelado Prisma con tipos nativos y restricciones de PostgreSQL; comprobar relaciones con columnas compartidas como empresa_id. Usar FK reales, no emulación de integridad en Prisma. |
| CHECK de estados, coherencia temporal/NULL, ámbito de permisos, longitud de hash | SQL complementario en migraciones si no es expresable por la versión fijada. Debe permanecer en control de versiones y pruebas de migración; Zod no lo reemplaza. |
| Índices parciales de membresía activa, administrador inicial e invitación abierta | Prisma v7 documenta `partialIndexes` y `where`; no afirmar que todos los Prisma carecen de soporte. Si no se adopta esa capacidad/versión, migración SQL complementaria. No usar predicados dependientes del reloj. [Prisma: índices](https://www.prisma.io/docs/orm/v7/prisma-schema/data-model/indexes). |
| Ciclos multihop, bloqueo/consumo condicional y protección de administrador | Lógica transaccional y, cuando se requiera garantía independiente de la API, trigger/procedimiento SQL con bloqueos. Un CHECK no puede validar el estado de otras filas. |
| RLS, GRANT/REVOKE, rol de ejecución y auditoría append-only | SQL de seguridad complementario; Prisma no configura automáticamente el aislamiento ni permisos de la cuenta de conexión. |
| Canonicalización y comparación de correo | Columna canónica NN + UNIQUE y validación determinista; CHECK de normalización SQL. No exigir extensión citext ni índice funcional si la columna explícita basta. |
| Instantáneas demo e IDs textuales | Herramienta de importación futura validada; no convertir bolsas JSON y listas `|` en claves relacionales sin reconciliar. |

Consultar [Prisma: características no representadas](https://www.prisma.io/docs/orm/v7/prisma-schema/data-model/unsupported-database-features) y [PostgreSQL: restricciones](https://www.postgresql.org/docs/current/ddl-constraints.html) al fijar versiones. Las capacidades no soportadas deben añadirse en migraciones revisadas, no manualmente en producción sin historial. No usar `db push` como sustituto de migraciones versionadas que preserven restricciones complementarias.

## 10. Correspondencia de identificadores demo

- UUID nuevos para cada entidad destino; no usar IDs de UI como secretos ni castear `admin-norte`, `norte`, etc. como UUID.
- Manifest de importación controlado, fuera del modelo operativo: `(lote,empresa_origen,tipo_origen,id_origen,tipo_destino) → uuid_destino`. La empresa destino también tiene mapping. Puede ser un artefacto validado de importación; no se crea una tabla polimórfica permanente sin FK para este fin.
- Un Usuario demo puede generar Cuenta + Persona + Membresía; no compartir el mismo UUID entre tablas como identidad conceptual. Una cuenta global inicial no se infiere de `principal` ni del usuario seleccionado.
- Reutilizar mapping al reintentar el mismo lote; comprobar que el destino existe y corresponde al tenant/tipo. No deduplicar por nombre, no mezclar personas de distintas empresas por documento. Colisiones de correo/documento/identificador fiscal requieren resolución explícita.
- Migrar puesto–proceso como filas, etiquetas de roles como códigos aprobados, fechas vacías como NULL, fechas civiles sin conversión horaria y valores monetarios futuros como Decimal. Validar antes de escribir; rollback por agregado transaccional.
- No importar sesiones, secretos, credenciales, autorizaciones efectivas, aprobaciones ficticias ni historial demo como eventos de seguridad. Las cuentas demo no reciben contraseñas compartidas: solo invitaciones/activación según flujo futuro.

## 11. Orden de migraciones futuras y aceptación

Este es orden lógico, **no autorización para ejecutar migraciones**.

| Paso | Contenido | Verificación requerida |
|---|---|---|
| 1 | Fijar versiones y convenciones, preparar conexión/migrador separados del rol de ejecución | Ninguna conexión desde frontend; entorno aislado de prueba. |
| 2 | Cuenta y Empresa (sin FK de logo), permisos y roles globales/empresariales | Unicidades, estados y separación de ámbitos. |
| 3 | Sedes, procesos (sin adjunto), puestos y unión puesto–proceso; personas | FK empresariales, nulos, padre y ciclos concurrentes. |
| 4 | Membresías, asignaciones globales y concesiones por rol | Dos activaciones concurrentes para la misma cuenta: solo una; FK de rol/persona de otro tenant rechazada. |
| 5 | Credenciales, sesiones, invitaciones, recuperación | Revocación real, caducidad, sesión/membresía de la misma cuenta; doble consumo y recuperación concurrente rechazados. |
| 6 | Archivos y FK de logo/adjunto; auditoría | Subida incompleta no disponible; archivo ajeno rechazado; actor/membresía coherentes y auditoría sin secretos. |
| 7 | CHECK/índices parciales/triggers/permisos SQL no declarables y RLS si se aprueba | Forman parte del esquema desde antes de habilitar endpoints; no una protección opcional posterior a producción. |
| 8 | Datos técnicos base y bootstrap global autorizado; importación de prueba mediante mapping | Cero contraseñas por defecto, no privilegios implícitos, reintento idempotente y conservación de relaciones. |

No circularidad de alta: empresa existe antes de roles/personas; persona antes de membresía; archivos dependen de empresa/cuenta y luego se añaden sus FK opcionales a empresa/proceso. Auditoría se habilita antes de publicar cualquier operación. Los pasos 2–7 pueden dividirse en migraciones revisadas y ejecutarse como un conjunto previo al primer despliegue; no abrir la API entre ellos.

Pruebas de aceptación futuras: leer/modificar datos ajenos por UUID; exportación/archivo ajeno; administrador global sin membresía; denegación de rol desactivado; desactivar durante operación; aceptación simultánea en empresas distintas; persona vinculada a otra cuenta; tokens vencidos/consumidos/revocados; cancelación rollback; sesión revocada; última revisión obsoleta; correo normalizado; dependencias de borrado; sin fuga de tenant entre conexiones. No se ejecutaron aquí porque aún no existe implementación.

## 12. Riesgos y decisiones pendientes de negocio

1. Aprobar un rol empresarial por membresía y la conversión de permisos de puestos. No retirar permisos actuales ni elevarlos automáticamente al migrar.
2. Definir quién crea/suspende empresas y concede/revoca roles globales; bootstrap fuera de registro público. Confirmar recuperación/transferencia del administrador inicial y política del último administrador.
3. Confirmar si una cuenta puede mantener membresías pendientes/inactivas en varias empresas y cómo solicita traslado. La restricción confirmada se refiere a **activas**, no a borrar historia.
4. Confirmar ciclo de alta/activación empresarial y de invitación, cambios de correo, verificación de correo y tratamiento de cuenta ya existente.
5. Duraciones de sesión/token, renovación, sesiones simultáneas y política de contraseña; elegir despliegue/origen para cookies y protección CSRF. Argon2id se calibra después.
6. Alcance fiscal: mantener inicialmente RUC existente o aprobar país/tipo/número. Confirmar unicidad de razón social; no inventar normativa internacional.
7. Retención, anonimización, eliminación y visibilidad de auditoría/PII; proveedor de archivos, límites, verificación de contenido y eliminación de huérfanos. Sin plazos inventados.
8. Confirmar catálogos editables y gobierno de roles; opciones técnicas permanecen estáticas hasta autorización. El núcleo no incluye requerimientos de contratistas, evaluación ni habilitación.
9. Elegir versiones de PostgreSQL/Prisma y soporte de índices parciales/CHECK; decidir adopción de RLS y pruebas de su interacción con pool y operaciones globales.

**Resultado de esta fase:** diseño documental para revisión. No tablas creadas, dependencias instaladas, migraciones generadas, frontend modificado ni IndexedDB eliminado. La implementación debe comenzar solo tras resolver los bloqueos de autorización/identidad y autorizar la siguiente tarea concreta.

## 13. Cierre de revisión documental

Se conservaron los apartados ya completados y se revisaron las 20 tablas lógicas del núcleo. Ajustes focalizados: cardinalidad de archivos sin exclusividad no confirmada; nombre de Recuperación consistente entre ER y diccionario; relación bidireccional ámbito–membresía en sesión; timestamps de estado; reutilización de persona al aceptar invitación y orden de bloqueos/colisión de correo al crear cuenta.

| Caso revisado | Garantía prevista | Límite que no debe confundirse con una prueba ejecutada |
|---|---|---|
| Persona, puesto, sede, proceso o rol de empresa ajena | FK compuesta a una clave UNIQUE real `(empresa_id,id)` | Requiere comprobar migraciones PostgreSQL; el documento no ejecuta FK. |
| Dos membresías activas de la misma cuenta | Índice único parcial independiente de empresa | Aplicar desde la primera migración que habilite uso; no basta validar antes de INSERT. |
| Sesión apunta a membresía de otra cuenta | FK `(cuenta_id,membresia_id)` y UNIQUE destino; CHECK de ámbito | Estado efectivo y permisos se revalidan en servicio. |
| Actor de auditoría con membresía ajena a cuenta/empresa | Dos FK compuestas y CHECK que exige cuenta/empresa cuando hay membresía | El servidor debe fijar actor y alcance; un UUID de recurso histórico no demuestra pertenencia. |
| Permiso global asignado a rol empresarial o viceversa | CHECK fijo de ámbito en uniones + FK a `(id,ambito)` de Permiso | Permisos concedidos a cada rol siguen pendientes de aprobación funcional. |
| Persona empresarial sin acceso | Ausencia de membresía, permitida por cardinalidad | No crear cuentas ni sesiones automáticamente por registrar una persona. |
| Administrador global consulta datos empresariales | No existe concesión implícita; sesión empresarial requiere membresía activa | El alta inicial global es una operación estrecha, no un bypass del repositorio empresarial. |
| Uso de archivo de otro tenant | FK compuesta en logo/adjunto | Cargador es cuenta global: su FK no autoriza carga/descarga; el servicio exige contexto empresarial. |
| Doble consumo de secreto o concurrencia de altas | Bloqueos/actualización condicional, unicidades y transacción | No comprobado en BD; mantener estos escenarios como aceptación de implementación. |

Las claves `empresa_id`, `cuenta_id` y `persona_id` de una membresía, así como IDs y ámbito de registros, son inmutables por el servicio. `ON UPDATE RESTRICT` impide cambiar una clave referenciada, pero **no** impide por sí solo modificar la FK de una fila a otra referencia válida: proteger ese cambio en DTO/servicio y con trigger SQL si se exige garantía frente a otros escritores. Las invitaciones no admiten cambiar destinatario, empresa o rol manteniendo el mismo secreto: revocar y emitir otra. Los eventos de auditoría no se editan al cambiar roles o perfiles.

Comprobaciones realizadas: lectura cruzada de ER/diccionario/índices/matriz, existencia de claves candidatas para FK compuestas, revisión de nulos, aislamiento y enlaces locales. No se renderizó Mermaid ni se ejecutó PostgreSQL/Prisma; no se acredita validación física del esquema. No se repitieron la auditoría, pruebas frontend ni Graphify: solo documentación. Quedan decisiones de negocio del apartado 12; ninguna se considera aprobada por esta revisión.
