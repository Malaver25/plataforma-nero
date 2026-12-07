# AYTANA — Auditoría del modelo de datos y diseño preliminar para PostgreSQL

Fecha: 7 de diciembre de 2026. Rama: `nero`. Estado: propuesta de diseño, no esquema aprobado ni implementación. Alcance: 24 módulos, estructura multiempresa, persistencia demo e identidad. No se modifican frontend, IndexedDB, permisos ni reglas de negocio; no se generan SQL ni migraciones.

## 1. Evidencia y límites

Se contrastaron los contextos, interfaces TypeScript, catálogo final compuesto, formularios especializados, datos iniciales, validación de almacenamiento y documentación. Graphify: 105 fuentes versionadas verificadas por SHA-256 y conjunto de archivos; 665 nodos, 2351 relaciones. Consulta `path crearEstadoDemo ProveedorModulosDemo`: conecta la inicialización, la semilla de contratistas y el contexto de registros. Es un grafo de dependencias de código, **no un diagrama de relaciones de datos**; una importación de tipos tampoco acredita una dependencia de ejecución. Las relaciones funcionales de este informe se obtienen del código.

Las tres fuentes nuevas de recuperación de contraseña sin seguimiento quedan fuera del grafo y se revisan directamente. No se actualiza Graphify por esta tarea documental. No se ejecutaron pruebas funcionales, lint, build ni consultas a PostgreSQL. Las validaciones citadas son reglas presentes en código, no resultados de nuevas pruebas de comportamiento. El inventario declarativo del anexo se extrae del catálogo evaluado, incluidas ampliaciones; los campos añadidos por componentes se documentan aparte.

Referencias de continuidad: [AGENTS](AGENTS.md), [estado](ESTADO-PROYECTO.md), [auditoría frontend](AUDITORIA-FRONTEND.md), [contratistas](componentes/modulos/CONTRATISTAS.md), [persistencia](almacenamiento/README.md). La auditoría frontend es histórica: navegar a una pantalla no acredita una entidad ni un flujo completo.

## 2. Arquitectura de almacenamiento actual

| Capa | Datos reales del modelo demo | Fuente |
|---|---|---|
| Estructura | Empresas, usuarios, sedes, procesos, puestos, selección de empresa y usuario | [contexto](contexto/demostracion.tsx), [modelo](almacenamiento/modelo-demo.ts) |
| Operaciones | `Registro[]`, revisiones locales y mapa de configuraciones | [contexto de módulos](contexto/modulos-demo.tsx) |
| Definición UI | Módulos, apartados, campos, estados y referencias; no son filas empresariales | [catálogo](modulos/catalogo.ts), [definiciones](modulos/definiciones.ts), [ampliaciones](modulos/ampliaciones.ts) |
| Persistencia | Una instantánea de todas las empresas y adjuntos, revisión de concurrencia y esquema versionado | [adaptador](almacenamiento/indexeddb-demo.ts), [validación](almacenamiento/validacion-demo.ts) |
| Inicialización | Semillas ficticias solo al inicializar/restablecer; no regenerar eliminaciones al recargar | [estado inicial](datos-demo/estado-inicial.ts), [registros](datos-demo/registros.ts), [contratistas](datos-demo/contratistas.ts), [gestión](datos-demo/gestion-verificada.ts) |

`Registro` contiene `id`, `empresaId`, `clave` (módulo/apartado), `nombre`, `estado`, `valores: Record<string,string>`, `archivado`, `archivos: File[]`, `historial: {fecha,accion}[]` y `versiones?: {fecha,nombre,estado,valores,archivos}[]`. No hay una interfaz persistente independiente por cada tipo documental. Números, booleanos, fechas, JSON y listas de referencias se almacenan frecuentemente como texto. No trasladar esa bolsa de valores íntegramente como única tabla de producción.

La revisión UUID protege la instantánea completa frente a escrituras de pestañas obsoletas; no equivale a versiones independientes por entidad. IndexedDB utiliza blobs y metadatos para los archivos. `AlmacenDemo` abstrae cargar/guardar/restablecer, pero su contrato de instantánea completa no es una API multiempresa adecuada para producción. Se pueden reutilizar sus límites y DTO como referencia, no enviar todos los datos de todos los tenants al cliente.

## 3. Entidades fundamentales observadas

Los nombres de campos siguientes son los del código; los nombres de entidades propuestos no fijan todavía nombres SQL.

| Entidad actual | Atributos | Relaciones / cardinalidad actual |
|---|---|---|
| Empresa = Organización | `id, razonSocial, nombreComercial, ruc, administrador, correo, estado, perfil` | 1:N usuarios, sedes, procesos, puestos y registros. No existe otra entidad Organización. |
| PerfilEmpresa | `tipoPersona, formaJuridica, actividad, correoContacto, telefono, direccion, region, ciudad, codigoPostal, moneda, zonaHoraria, logo` | Objeto 1:1 embebido en empresa; no catálogo de países o identificadores fiscales generalizado. |
| Usuario | `id, empresaId, nombre, correo, rol, estado, principal, puestoId?, camposAdicionales?, avisoInterno?, altaDemo?` | N:1 empresa; puesto opcional de esa empresa. `camposAdicionales` guarda pares etiqueta/valor. Mezcla identidad, pertenencia, persona y autorización. |
| Sede | `id, empresaId, nombre, direccion, acronimo?, localidad?, provincia?, pais?` | N:1 empresa; 1:N procesos y puestos. «Denominación» es presentación de `nombre`. |
| Proceso organizativo | `id, empresaId, sedeId, nombre, tipo, descripcion, padreId?, adjunto?` | N:1 sede; padre opcional del mismo tenant; adjunto `File`. Tipos Estratégico/Operativo/Apoyo. |
| Puesto | `id, empresaId, sedeId, nombre, responsabilidades, procesoIds[], permisos, requisitos?, riesgo?, revision?, requiereValidacionPeriodica?, descripcionPuesto?, otrosDetalles?, caracteristicasVisibles?` | N:1 sede; N:M procesos; permisos por clave de módulo/apartado; usuarios vinculados. No confundir con rol de seguridad. |
| Revisión local de usuario | `id, empresaId, usuarioId, revisorId, fecha, nota` | Dos referencias a usuarios de la empresa; revisión manual, no sesión ni acceso autenticado. |
| Configuración | Clave `empresaId:modulo/apartado` y valores de texto | Dependencia de empresa y ámbito funcional; ciertos valores son referencias. Separar preferencias y políticas operativas. |

Fuentes: [empresas](datos-demo/empresas.ts), [usuarios](datos-demo/usuarios.ts), [organización](datos-demo/organizacion.ts), [contextos](contexto/modulos-demo.tsx). Los departamentos, normas y activos son registros genéricos, no parte de las cinco colecciones estructuradas.

## 4. Inventario funcional de los 24 módulos

**P** = datos operativos persistidos en la demo; **C** = catálogo administrable; **A** = ajustes; **D** = resultado/vista calculada; **I** = informativo o pendiente. La clasificación no acredita completitud funcional. Cada fila incluye entidades lógicas existentes, no una tabla nueva por pestaña. El anexo aporta atributos declarados, estados, referencias y campos obligatorios.

| # | Dominio / módulo | Entidades y clasificación | Dependencias y observaciones |
|---|---|---|---|
| 1 | Organización | Empresa, sede, proceso, departamento, activo **P**; norma **C/P**; personalización **A** | Departamento → sede/proceso/responsable/departamento padre. Activo → sede/responsable/puesto propietario. Estructura es vista, no otra entidad. |
| 2 | Personas | Usuario, puesto, documento personal, plan documental, evaluación, acción formativa, asistencia, curso, matrícula, consulta/monitorización manual **P**; tipos/clasificaciones/cuestionarios/campos de alta **C**; ajustes de puestos **A** | Documentos N:M destinatarios; matrícula → curso + usuario; asistencia → formación + usuario. Campus/Mis Documentos/mapa de permisos/Analytics son vistas, no copias de los registros. |
| 3 | Documentos | Documento controlado/no controlado, carpeta, registro asociado, versión **P**; configuración **A**; biblioteca **D** | Carpetas jerárquicas, responsables/revisores/aprobadores. Registro → documento controlado. Revisión documental no es revisión de login. |
| 4 | Objetivos | Objetivo planificado, medición, tarea **P**; preferencias **A**; pendientes/seguimiento **D** | Mediciones y tareas → objetivo; sede/proceso/norma/responsable. Meta, unidad y periodicidad son entradas; cumplimiento es derivado. |
| 5 | Riesgos | Evaluación, riesgo, propuesta, control, tratamiento, seguimiento de control, oportunidad **P**; escala **A**; matriz/metodología **D/I** | Riesgo → evaluación, proceso, controles actual/planificado. Tratamiento → riesgo/control. Seguimiento aquí sí tiene registros propios. |
| 6 | Comunicaciones | Comunicación interna, informe, encuesta, cuestionario, respuesta **P/C**; preferencias **A**; bandeja/responder **D** | Destinatarios N:M usuarios; encuesta → cuestionario; respuesta → encuesta/persona. No equiparar con comunicados de contratistas. |
| 7 | Indicadores | Definición de indicador, medición **P**; agrupación **C**; preferencias **A**; pendientes/estadística/seguimiento **D** | Indicador → sede/proceso/norma/responsable/agrupación; mediciones → indicador. Definición de indicador no equivale a valor calculado. |
| 8 | No conformidades | Hallazgo/no conformidad, acción correctiva, tarea **P**; ajustes **A** | Hallazgo → proveedor/auditoría opcionales; acción → hallazgo/evaluador; tarea → acción. Evitar borrados en cascada de evidencias. |
| 9 | Auditorías | Plan, resultado **P**; tipo de auditoría **C**; ajustes **A**; seguimiento **D** | Plan → norma/sede/proceso/responsable/tipo; resultado → plan/hallazgo. Hallazgos también pueden apuntar al plan; ordenar altas para evitar dependencia circular obligatoria. |
| 10 | Infinity | Proceso digital, solicitud/respuestas, pack, producto, movimiento **P**; categoría **C**; ajustes **A**; disponibles/validaciones **D** | Proceso digital ≠ proceso organizativo. Pack N:M procesos; solicitud → proceso y validadores por etapas; producto → categoría; movimientos → producto. |
| 11 | Denuncias | Caso/comunicación, investigación **P**; configuración del canal **A**; estadísticas/previsualización **D**; accesos **I** | Investigación → caso/responsable. Anonimato/contacto y respuesta pública requieren separación de acceso sensible. No existe portal anónimo seguro. |
| 12 | Proveedores | Tercero proveedor, documento, evaluación, contrato, factura, licitación, oferta **P**; preferencias **A**; portal **D**, analytics **I** | Documentos/evaluaciones/contratos/facturas → proveedor; oferta → licitación/proveedor. No asumir contabilidad o facturación fiscal completas. |
| 13 | Clientes | Tercero cliente, documento, evaluación, contrato, factura, orden de servicio **P**; preferencias **A**; portal **D**, analytics **I** | Entidades análogas a proveedores; orden → cliente/responsable. Unificar tercero es una decisión pendiente, no fusión automática. |
| 14 | Equipamientos | Equipo, plan de calibración, mantenimiento, intervención **P**; ajustes **A**; seguimiento **D** | Equipo → sede/responsable; intervención → exactamente una calibración o un mantenimiento. Diferente de herramientas y vehículos de contratistas. |
| 15 | Proyectos | Proyecto interno, hito, tarea **P**; preferencias **A**; avance/estadística **D** | Hito → proyecto; tarea → proyecto/hito; coherencia de ambos vínculos. No es el proyecto de contratistas. |
| 16 | Ayuda | Recurso de ayuda **P**; idioma **A**; tutoriales/espacio/permisos **D**; guía/integraciones/versiones/acuerdo **I** | Pantalla de contraseña demo no es almacén de credenciales. Recursos y cursos pueden compartir presentación sin ser la misma entidad. |
| 17 | Indicadores de contratistas | Indicadores, consolidados, faltantes y verificación **D**; configuración **I** | Consume empresa/proyectos/trabajadores/conductores/vehículos/equipos/documentos. No almacén paralelo de porcentajes o habilitados. |
| 18 | Proyectos de contratistas | Proyecto, asignación de trabajadores, datos SST, IPERC, plan de emergencia, PETS **P**; configuración **I** | Proyecto N:M trabajadores; contratista es texto, no FK a Empresa/Proveedor. Datos SST embebidos. Documentos → proyecto. |
| 19 | Trabajadores de contratistas | Perfil laboral y seis familias documentales **P**; riesgos de trabajo **C estático**; restantes tipos **I** | Perfil opcionalmente vinculado a Usuario; documento N:M trabajadores excepto tipos individuales. Ver apartados pendientes abajo. |
| 20 | Documentación general de contratistas | Certificación DIGESA de clínica **P**; configuración **I** | Registro de empresa con razón social de clínica textual y certificado; no existe entidad maestra Clínica ni relación clínica-trabajador implementada. |
| 21 | Conductores | Perfil de conductor, tipos de licencia asociados y cuatro familias documentales **P/C estático** | Conductor → trabajador existente; documento → conductor + tipo de licencia. No duplicar identidad personal. |
| 22 | Vehículos y maquinarias | Vehículo/maquinaria y nueve familias documentales **P**; tipos **C estático**; póliza TREC **I/lectura** | Vehículo → proyecto, placa única por empresa; póliza todo riesgo agrega comprobante. TREC no tiene formulario confirmado. |
| 23 | Equipos y herramientas | Equipo/herramienta, certificado de operatividad, inspección **P**; consolidados **D** | Código único por empresa; equipo → proyecto. Inspección es adaptación AYTANA, no regla de habilitación confirmada. |
| 24 | Comunicación con el cliente | Comunicado informativo o que requiere respuesta **P de escenario**; grupos/recuentos **D** | `gosst-comunicacion/inicio`: `valores.tipo`, `valores.detalle` y estado. Flujo real de emisión/respuesta/evaluación pendiente. |

Fuentes del inventario: [gestión interna](modulos/gestion-interna.ts), [operaciones](modulos/operaciones.ts), [ampliaciones](modulos/ampliaciones.ts), [contratistas](modulos/gosst.ts), [despachador](componentes/modulos/pantalla-modulo.tsx). La navegación consolidada de Personas y Organización agrupa varias claves de registros; conservar rutas no implica conservar una tabla por ruta.

## 5. Campos y relaciones fuera del catálogo básico

### Personas y formularios configurables

- [Documentación personal](modulos/documentacion-personas.ts): `persona` conserva un ID o varios separados por `|`. El modelo vigente **no usa `destinatarios` como campo canónico**. Proponer una asociación documento–persona sin perder compatibilidad con documentos de destinatario único.
- [Catálogos internos](modulos/personas-pendientes.ts): tipos de planes, tipos de documentos de personal, clasificaciones, documentos a solicitar/facilitar, diligencias, cuestionarios de puestos, preguntas, campos adicionales de alta, consultas y monitorizaciones locales. No todos tienen ruta propia. `tipoCatalogo`/`clasificacionDocumentoCatalogo` pueden acompañar etiquetas históricas `tipo`/`clasificacionDocumento`; distinguir FK y etiqueta conservada.
- Pregunta de puesto → cuestionario; documentos/diligencias/cuestionarios → varios puestos. Campos de alta tienen formato y obligatoriedad; respuestas actuales embebidas en Usuario. Consultas/monitorizaciones guardan tipo definido por empresa, usuarios objetivo, fecha, resultado, observaciones y frecuencia en monitorización. No representan vigilancia automática ni eventos de autenticación.
- [Formulario digital](modulos/formulario-digital.ts): `valores.diseno` contiene JSON de preguntas `{id,titulo,tipo,requerida,opciones,depende,respuesta}`; compatibilidad con líneas en `campos`/`preguntas`. Respuestas JSON contienen ID, pregunta y respuesta. Versionar diseño y respuestas vinculadas antes de permitir cambios posteriores en producción; conservar texto histórico. Opciones usan `;`, otra relación textual que requiere decisión de normalización.
- [Configuración de puestos](modulos/configuracion-puestos.ts) conserva escalas de 3/5 niveles y compatibilidad con `riesgoPuesto`; no recodificar riesgos históricos automáticamente. [Componente](componentes/modulos/configuracion-puestos.tsx) combina catálogos y preferencias; no crear once entidades solo por sus once botones.

### Contratistas y archivos

- [Trabajadores](modulos/trabajadores-contratistas.ts): tipo/número de documento, nombres/apellidos, persona vinculada, puesto, nacimiento, prevencionista y trabajos de alto riesgo. La edad se calcula. `catalogoTrabajadores()` une perfiles con usuarios aún sin ficha: los IDs seleccionables pueden proceder de dos colecciones. Esta compatibilidad debe resolverse a una identidad laboral inequívoca antes de establecer FK de producción.
- El campo de edición `proyectos` se usa para coordinar asignaciones; la relación operativa se mantiene en proyectos mediante `trabajadores`. La migración debe inspeccionar y reconciliar ambos formatos, no construir dos relaciones independientes. El vínculo `persona` de una ficha existente no puede cambiarse según la validación actual.
- Documentos de trabajadores: `trabajadores`, `detalle`, `observaciones`, `codigo`, `fechaRegistro`, `fechaEvaluacion`, `inicioVigencia`, `finVigencia`, `meses`, `evidencias`, `auxiliares`, `pagos`, `tipoCertificado` según tipo. Hoja de vida y certificado de alto riesgo son individuales; otros admiten varios destinatarios. Los contadores separan posiciones de `File[]`, no son entidades de archivo con identidad propia.
- [Documentos de proyecto](componentes/modulos/proyectos-contratistas.tsx): `proyecto,codigo,observacion,fechaRegistro,fechaEvaluacion,cantidadEvidencias`; archivos de evidencia y procedimiento adicional IPERC. No inventar vigencia donde no está definida.
- [Formulario compartido](componentes/modulos/formulario-documento-contratista.tsx): documentos de conductor/vehículo/equipo agregan `inicioVigencia,meses,finVigencia,evidencias,pagos` a su referencia, además de metadatos generados por el contexto. [Clínica](modulos/clinica-contratista.ts) añade razón social, certificado y fechas; plazo demo de un año.
- Evaluación y vigencia son dimensiones distintas. Los formularios registran Pendiente de evaluación; escenarios ficticios admiten otros estados para consulta. No crear aprobaciones reales a partir de esas semillas. `fechaEvaluacion` vacía no es fecha de registro ni vencimiento.
- Proponer Archivo + asociación a documento/versión con finalidad (evidencia, auxiliar, pago, procedimiento), orden y metadatos. Archivos homónimos son distintos. Decidir posteriormente almacenamiento binario y política de conservación; no almacenar una URL temporal de navegador como archivo permanente.
- Pendientes sin atributos confirmados: prevencionista documental, certificado laboral, habilitación médica, seguro vida, identidad, inducción SSOMA y cinco capacitaciones de trabajadores; formulario TREC; respuestas de comunicados, evaluación y habilitación efectiva. Tipo Certificado es texto provisional; no definir su catálogo como definitivo.

## 6. Persistencia, catálogos y cálculos

| Clase | Conservar como fuente | No duplicar como fuente independiente |
|---|---|---|
| Operación | Documentos/versiones, asignaciones, movimientos, mediciones, solicitudes, respuestas, planes, acciones y estados de flujo | Filas de dashboards, listas de pendientes y reportes |
| Catálogo empresarial | Tipos/clasificaciones de Personas, tipos de auditoría, agrupaciones de indicadores, categorías de Infinity | Una copia por formulario o por selector |
| Opciones de código | Roles actuales, niveles de permiso, estados por sección, tipos de vehículo/licencia, duraciones demo | Tablas administrables sin requisito de edición confirmado |
| Configuración | Empresa + ámbito + valores definidos y versionados cuando afectan interpretación histórica | Falsos ajustes de módulos que solo tienen pantalla informativa |
| Derivado | Edad desde nacimiento, vigencia desde fechas, condición de conductor desde perfil, avance desde tareas, riesgo desde escalas/factores, stock desde saldo y movimientos | Booleano habilitado basado solo en asignación o carga de archivos |
| Preferencia UI | Idioma, paneles, filtros/días de aviso según ámbito existente | Permisos de seguridad o sesión en localStorage |

Fuentes de cálculo: [flujos](modulos/flujos.ts), [vigencia](modulos/vigencia-documental.ts), [indicadores de contratistas](modulos/indicadores-contratistas.ts). Los indicadores de contratistas calculan cobertura parcial por tipos documentales visibles conformes; cumplimiento global y obligaciones de acceso no están definidos. No diseñar todavía una tabla de requisitos obligatorios con datos inventados. Una eventual decisión de habilitación tendría fecha, actor y fundamento, pero su flujo requiere confirmación.

## 7. Inconsistencias, duplicidades y riesgos de integridad

| Prioridad | Hallazgo sustentado | Consecuencia para diseño / acción previa |
|---|---|---|
| Alta | Usuario contiene `empresaId`, rol, puesto y datos personales; `principal` se mezcla con administración | Separar identidad de membresía y permisos, sin habilitar multiempresa por usuario por defecto. |
| Alta | Empresa repite nombre/correo de administrador presentes en Usuario | Elegir vínculo a membresía administradora; preservar etiquetas históricas solo si son requeridas, no dos fuentes editables. |
| Alta | `valores` convierte tipos y FK en texto; listas usan `|`; formularios dinámicos usan JSON textual | Tipar importes, fechas, booleanos y referencias; asociaciones N:M con restricciones; JSON validado para contenido realmente dinámico. |
| Alta | Restauración valida referencias declaradas, pero `buscarSeccion(r.clave)?.campos || []` no rechaza por sí solo una clave desconocida ni cubre toda relación especializada | Definir contratos por dominio; validar configuración, versiones y atributos fuera de catálogo, no depender de la UI. |
| Alta | Trabajador compatible puede ser un Usuario o Registro; nombre/puesto se repiten al completar ficha | Resolver identidad y mapeo legado; distinguir persona, empleo/perfil laboral y cuenta. No deduplicar por nombre. |
| Alta | No hay identidad autenticada ni rol global; selección de empresa sustituye al usuario por su administrador | No importar selección demo como sesión ni `principal` como superadministrador. |
| Alta | Autorización desigual entre módulos; `puedeGestionar` no es una política transversal de servidor | Matriz de acciones y ámbito, denegación por defecto y comprobación central en Express. |
| Alta | Historial de Registro solo tiene fecha/acción; revisiones locales no son accesos autenticados | Separar historial funcional, auditoría de cambios y eventos de autenticación. No convertir mensajes demo en evidencia de seguridad. |
| Alta | Relación contratista–empresa–cliente/proveedor no está modelada; contratista y responsable SST son textos | Confirmar alcance comercial y propiedad de los datos antes de crear relaciones entre tenants. |
| Media | Proyectos internos/contratistas; activos/equipamientos/vehículos/herramientas; clientes/proveedores tienen atributos parecidos | Son dominios distintos hoy. Solo compartir tipos/metadatos demostrablemente comunes; no fusionar por similitud de nombres. |
| Media | Estados están en strings heterogéneos y semillas pueden representar estados no elegibles al crear | Inventariar por tipo y transición; no un enum global ni equivalencia automática entre Completado/Aprobado/Activo. |
| Media | Relaciones padre, proyecto–hito–tarea y departamento–sede requieren validación compuesta | Mismo tenant en ambas puntas; impedir ciclos y cambios que invaliden dependientes, no solo validar existencia de ID. |
| Media | Referencias de etiquetas de catálogos conservan texto histórico; riesgo de puestos tiene compatibilidad de escala | Política explícita de historia frente a valor actual; conservar datos al retirar opciones. |
| Media | Files y versiones embebidos; finalidad por posición/contador | Asociación explícita y conservación de metadatos, versiones y archivos repetidos. |
| Media | Snapshot completo con una revisión para todas las empresas | Diseñar transacciones por operación y concurrencia por recurso/agregado; no trasladar el guardado total del navegador. |
| Media | RUC validado como 11 dígitos y correo único global en la demo | No afirmar soporte fiscal multinacional. Decidir país/tipo/número y alcance de unicidad antes de ampliar. |
| Media | `CONTRATISTAS.md` aún describe reset de todos los datos locales, pero `restablecerEmpresaDemo` y README limitan a empresa activa | Tomar implementación/estado actualizado como evidencia; corregir documentación en una tarea separada, sin cambiarla aquí. |

Reglas existentes reutilizables: unicidad de RUC/correo, perfil laboral por persona y documento normalizado, placa/código por empresa; restricciones de administrador inicial, eliminación por dependencias, ciclos, pertenencia a sede/proyecto, fechas y estados. Su existencia no garantiza que todos los caminos tengan la misma cobertura. Véanse [contexto estructural](contexto/demostracion.tsx), [contexto de módulos](contexto/modulos-demo.tsx) y [validación](almacenamiento/validacion-demo.ts).

## 8. Propuesta de núcleo multiempresa e identidad (todavía no implementado)

| Entidad propuesta | Atributos conceptuales mínimos | Relación y decisión |
|---|---|---|
| Cuenta de usuario | Identificador, correo de acceso normalizado, estado de cuenta, verificación de correo | Identidad de autenticación; no incluir `empresaId` ni puesto como autoridad global. |
| Persona / perfil personal | Identificador, datos personales necesarios del modelo actual | Cuenta opcional: un trabajador puede existir sin acceso. Alcance global o por empresa pendiente; no compartir PII entre tenants por documento sin autorización. |
| Membresía empresarial | Identificador, empresa, cuenta, estado, referencia a persona empresarial cuando aplique | Separación lógica incluso conservando la regla actual de una empresa por usuario. No autorizar múltiples membresías activas hasta decisión expresa. |
| Rol global y asignación global | Código, descripción, cuenta vinculada | Administrador de plataforma separado de roles empresariales. Quién lo concede y si puede consultar datos internos pendiente. |
| Rol empresarial y asignación | Empresa, código/denominación, membresía | Partir de Administrador/Operador/Consulta; personalización y número de roles por membresía pendientes. |
| Permiso y concesión | Acción, recurso funcional; rol/ámbito asociado | Reutilizar claves estables del catálogo; convertir lectura/edición/revisión/aprobación en acciones explícitas, no asumir herencia total. |
| Puesto y asignación a persona/membresía | Empresa, sede, funciones, procesos; vínculo a titular | Rol laboral separado del rol de seguridad. Hoy un usuario tiene un puesto opcional; no inventar varios ni historial obligatorio. Decidir si los permisos del puesto son plantilla o concesión efectiva. |
| Perfil de trabajador y conductor | Empresa, persona laboral, atributos actuales; conductor → trabajador | Conservar trabajador sin cuenta y conductor sin copia de identidad. Migración con mapa de IDs de Usuarios/Registro. |

Cardinalidades propuestas: Empresa 1:N membresías; Cuenta 1:N membresías **a nivel estructural**, con regla inicial que mantenga una sola empresa por usuario hasta confirmación; membresía–rol mediante asignación según cardinalidad aprobada; rol–permiso N:M; puesto–proceso N:M; documento personal–destinatario N:M; proyecto contratista–trabajador N:M. La cuenta global administradora no debe recibir acceso a datos empresariales implícitamente.

Para PostgreSQL: columnas empresariales explícitas y referencias que comprueben también empresa, unicidad en el ámbito correcto, restricciones de tipos y nulabilidad; transacciones para crear empresa/invitar administrador, reasignar trabajadores y registrar documentos/versiones. Una política RLS puede añadirse como defensa adicional, pero no sustituye autorización en Express ni resuelve sola los roles globales. UUID es una opción futura: los IDs actuales incluyen textos de semilla y deben mapearse, no convertirse a UUID directamente.

## 9. Autenticación, sesiones, invitaciones y recuperación

Estas entidades **no existen como seguridad real**. El login navega a gestión; volver al acceso no invalida sesión. Recuperación solo valida un formulario y no guarda credenciales. Invitación actual es Usuario Pendiente y aceptación por ID; no hay prueba de posesión del correo ni token firmado/de un solo uso.

| Propuesta | Datos mínimos de diseño | Límites / decisión pendiente |
|---|---|---|
| Credencial de contraseña | Cuenta, hash y parámetros/algoritmo, fecha de cambio | Nunca texto claro; separar de perfil y DTO frontend. Algoritmo/política se decidirán en diseño de seguridad. |
| Sesión | Cuenta, identificador opaco o hash de secreto, creación, expiración, revocación; contexto empresarial autorizado cuando aplique | Elegir sesión de servidor o estrategia equivalente; no imponer JWT por defecto. Logout y caducidad deben invalidar en servidor. |
| Invitación | Empresa, correo objetivo, rol/puesto propuestos, invitador, estado, vencimiento, hash del secreto, aceptación/revocación | Una invitación no autentica hasta validación; no reutilizar IDs públicos como secretos. |
| Recuperación de contraseña | Cuenta, hash de secreto aleatorio, solicitud, caducidad, consumo/revocación | Uso único, respuesta no enumeradora, límites de abuso; consumo y cambio de credencial atómicos. |
| Verificación de correo | Cuenta/correo objetivo, hash de secreto, caducidad y consumo | Separar finalidad de invitación/recuperación; necesidad exacta pendiente. |
| Evento de autenticación / auditoría | Actor cuando exista, acción, instante, resultado y contexto mínimo | No almacenar contraseñas/tokens. Retención y metadatos de dispositivos/red requieren decisión; no reconstruir accesos reales desde historial demo. |

Fuentes: [login](app/login/page.tsx), [invitación](app/aceptar-invitacion/formulario-invitacion.tsx), [recuperación demo](componentes/acceso/recuperacion-demo.tsx), [layouts](app/plataforma/layout.tsx), [selección/aceptación](contexto/demostracion.tsx). Los controles del navegador se mantienen como UX; el futuro servidor obtiene actor y empresa de una sesión autorizada, no de parámetros confiados ciegamente.

## 10. Decisiones pendientes antes de aprobar el esquema

1. Confirmar una sola empresa activa por cuenta y excepciones del administrador global; diferenciar empresa propia, cliente, proveedor y contratista externa.
2. Confirmar si Persona es empresarial o global y cómo enlazar trabajador sin cuenta sin exponer datos cruzados.
3. Determinar precedencia entre rol y permisos por puesto, acciones exactas de cada nivel y acceso global a tenants.
4. Confirmar estados y transiciones por dominio, especialmente evaluación documental y habilitación. No derivar reglas legales de plazos demo.
5. Decidir catálogos configurables frente a opciones estáticas, compatibilidad histórica y versiones de escalas/formularios.
6. Definir retención/archivo/borrado, auditoría, privacidad de denuncias y límites de adjuntos; no asumir cascadas.
7. Confirmar identidad fiscal multinacional y unicidades. Elegir tratamiento de usuarios/personas inactivos, correo normalizado y registros archivados duplicados.
8. Confirmar si saldo inicial del inventario y cambios posteriores deben registrarse como movimientos; hoy conviven cantidad inicial y movimientos calculados.
9. Resolver los formularios pendientes de contratistas antes de diseñar atributos específicos; decidir relación de clínicas y autorizaciones médicas cuando se especifique.
10. Definir almacenamiento binario, ciclo de vida y permisos de descarga; contratos API y volumen esperado antes de diseñar índices o particionado.

## 11. Orden propuesto de implementación posterior

| Fase | Alcance | Dependencias / condición de cierre |
|---|---|---|
| 0 — Diseño | Aprobar decisiones 1–7, diccionario, cardinalidades, matriz de autorización y estrategia de IDs legados | Sin SQL todavía; separar hechos del frontend de requisitos confirmados. |
| 1 — Núcleo | Empresa, cuenta/persona/membresía, roles globales/empresariales, permisos, sesión, credenciales, invitación y recuperación | Pruebas de aislamiento, roles, sesión y operaciones atómicas antes de exponer datos reales. |
| 2 — Estructura y soporte | Sedes, procesos, departamentos, puestos, activos/normas; catálogos, archivos/versiones, auditoría y ajustes | Jerarquías sin ciclos, integridad empresarial y política de borrado. |
| 3 — Personas y documentos | Documentación/planes, cursos/matrículas/asistencia/evaluaciones; documentos/carpetas y cuestionarios compartidos | FK a estructura, destinatarios N:M, diseños y respuestas versionados; no migrar vistas calculadas como tablas. |
| 4 — Contratistas | Proyectos/trabajadores/asignaciones → conductores/vehículos/equipos → documentos confirmados/comunicados → indicadores | Datos de empresa/puestos/archivos disponibles; contratista definida; acceso sigue sin deducirse de asignación. |
| 5 — Gestión y terceros | Directorios de clientes/proveedores, proyectos internos, objetivos/indicadores, riesgos/controles, auditorías/no conformidades, equipamientos | Crear primero catálogos y padres; relaciones opcionales auditoría–hallazgo se completan después. |
| 6 — Operaciones especializadas | Contratos/facturas/licitaciones/ofertas/órdenes; Infinity e inventario; denuncias e investigaciones; comunicaciones/ayuda restantes | Reglas de estado, anonimato, validación por etapas y stock aprobadas. Componentes de cuestionarios pueden adelantarse como dependencia de fase 3. |
| 7 — Integración gradual | Adaptadores Express por dominio, consultas calculadas/reportes, importación de datos autorizados y reemplazo gradual de llamadas demo | Comparar resultados del frontend; pruebas de concurrencia/aislamiento/archivos; mantener IndexedDB hasta transición explícita. |

No es una estimación temporal ni obliga a migrar todas las semillas. Las semillas son ficticias, no datos de producción. La futura migración necesita mapa de IDs, detección de huérfanos/duplicados, conversión tipada, reconciliación de etiquetas y listas, preservación de versiones y pruebas con las dos empresas aisladas. No copiar aprobaciones demo como aprobaciones reales ni el usuario seleccionado como sesión.

## 12. Uso del inventario declarativo siguiente

El anexo enumera **todas** las secciones del catálogo final y los registros internos de Personas. `*` significa requerido en la definición del campo, no una decisión final de `NOT NULL`; validaciones adicionales viven en los contextos/componentes. Cada registro genérico también tiene los atributos comunes de la sección 2. `→` indica referencia declarada; `[]` selección múltiple; opciones y estados son valores actuales de la demo. «Especial», «lectura», «consulta» e «información» no implican por sí solos que existan entidades nuevas. Las pantallas especializadas con campos propios deben cruzarse con las secciones 3 y 5.

### A1. Organización (`organizacion`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `organizacion/` | Estructura · propia | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `organizacion/sedes` | Sedes · propia | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `organizacion/procesos` | Procesos · propia | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `organizacion/departamentos` | Departamentos · registros | `proceso` (seleccion) → `procesos`<br>`responsable` (seleccion) → `usuarios`<br>`descripcion` (area)<br>`sede`* (seleccion) → `sedes`<br>`padre` (seleccion) → `organizacion/departamentos` | Activo / Inactivo |
| `organizacion/normas` | Normas y objetivos · registros | `tipo`* (seleccion): Norma / Objetivo<br>`descripcion` (area) | Activa / Inactiva |
| `organizacion/activos` | Activos · registros | `sede` (seleccion) → `sedes`<br>`codigo` (texto)<br>`tipo` (seleccion): Información / Tecnología / Instalación / Otro<br>`responsable` (seleccion) → `usuarios`<br>`clasificacion` (seleccion): Pública / Interna / Confidencial<br>`descripcion` (area)<br>`puestoPropietario` (seleccion) → `puestos`<br>`configuracionActivo` (area) | Activo / Inactivo |
| `organizacion/personalizacion` | Personalización de interfaz · configuracion | `paneles` (casilla)<br>`indicadores` (casilla) | No declarados |
| `organizacion/configuracion` | Configuración · propia | Sin campos declarados; consultar modelo propio/vista | No declarados |

### A2. Personas (`personas`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `personas/usuarios` | Usuarios · propia | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `personas/puestos` | Puestos y permisos · propia | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `personas/documentacion` | Documentación · registros | `persona`* (seleccion) → `usuarios` []<br>`accion` (seleccion): Solicitar / Entregar / Guardar<br>`codigo` (texto)<br>`version` (texto)<br>`norma` (seleccion) → `organizacion/normas`<br>`proceso` (seleccion) → `procesos`<br>`responsable` (seleccion) → `usuarios`<br>`fechaFin` (fecha)<br>`descripcion` (area)<br>`lectura` (casilla)<br>`tipo` (texto)<br>`clasificacionDocumento` (texto) | Pendiente / En proceso / Completado |
| `personas/planes-documentales` | Planes documentales · registros | `tipo`* (texto)<br>`frecuencia` (seleccion): Única / Semanal / Mensual / Trimestral / Semestral / Anual<br>`responsable` (seleccion) → `usuarios`<br>`destinatario` (seleccion) → `usuarios`<br>`descripcion` (area)<br>`caracteristicas` (area) | Pendiente / En proceso / Completado |
| `personas/mis-documentos` | Mis documentos · consulta | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `personas/evaluaciones` | Evaluaciones · registros | `persona`* (seleccion) → `usuarios`<br>`responsable` (seleccion) → `usuarios`<br>`fechaFin` (fecha)<br>`cuestionario` (seleccion) → `comunicaciones/cuestionarios`<br>`descripcion` (area) | Pendiente / En proceso / Completado |
| `personas/formacion` | Acciones formativas · registros | `responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`modalidad` (seleccion): Presencial / Virtual / Mixta<br>`duracion` (numero); mín. 0<br>`objetivos` (area)<br>`tipoAccion`* (seleccion): Nueva acción formativa / Actualización de formación (propuesta AYTANA)<br>`destinatario` (texto)<br>`actividades` (area)<br>`formadores` (texto)<br>`sedes` (seleccion) → `sedes` []<br>`participantes` (seleccion) → `usuarios` []<br>`temario` (area)<br>`contratada` (casilla) | Planificada / En curso / Realizada / Cancelada |
| `personas/campus` | Campus · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `personas/analytics` | Analytics · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `personas/verificacion-accesos` | Verificación de accesos · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `personas/accesos` | Historial de actividad · lectura | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `personas/log-accesos` | Log de Accesos · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `personas/mapa-permisos` | Mapa de permisos de puestos · consulta | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `personas/configuracion-puestos` | Configuración de puestos · configuracion | `nivelesRiesgo` (seleccion): 3 / 5<br>`riesgoPuesto` (seleccion): Bajo, Medio, Alto / Sin clasificación / Extremo, Alto, Moderado, Bajo, Muy Bajo<br>`revision` (casilla)<br>`documentacion` (casilla) | No declarados |
| `personas/asistencias` | Asistencia y formación · registros | `formacion`* (seleccion) → `personas/formacion`<br>`persona`* (seleccion) → `usuarios`<br>`asistencia` (seleccion): Pendiente / Asistió / Ausente<br>`nota` (numero); mín. 0; máx. 100 | Pendiente / Completado |
| `personas/seguimiento` | Calendario y seguimiento · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `personas/cursos` | Recursos del campus · registros | `descripcion` (area)<br>`contenido` (area)<br>`duracion` (numero); mín. 0 | Borrador / Disponible |
| `personas/matriculas` | Matrículas y progreso · registros | `curso`* (seleccion) → `personas/cursos`<br>`persona`* (seleccion) → `usuarios`<br>`avance` (numero); mín. 0; máx. 100 | En curso / Completado |
| `personas/configuracion` | Configuración · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |

### A3. Documentos (`documentos`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `documentos/controlados` | Controlados · registros | `codigo` (texto)<br>`version` (texto)<br>`norma` (seleccion) → `organizacion/normas`<br>`proceso` (seleccion) → `procesos`<br>`responsable` (seleccion) → `usuarios`<br>`fechaFin` (fecha)<br>`descripcion` (area)<br>`carpeta` (seleccion) → `documentos/carpetas`<br>`revisor`* (seleccion) → `usuarios`<br>`aprobador`* (seleccion) → `usuarios`<br>`conservacion` (numero); mín. 1; máx. 99<br>`descarga` (casilla) | Borrador / En revisión / Pendiente de aprobación / Aprobado / Obsoleto |
| `documentos/carpetas` | Carpetas · registros | `descripcion` (area)<br>`padre` (seleccion) → `documentos/carpetas`<br>`responsable` (seleccion) → `usuarios`<br>`revisor` (seleccion) → `usuarios`<br>`aprobador` (seleccion) → `usuarios` | Disponible / Archivada |
| `documentos/no-controlados` | No controlados · registros | `carpeta` (seleccion) → `documentos/carpetas`<br>`responsable` (seleccion) → `usuarios`<br>`descripcion` (area) | Disponible / Archivado |
| `documentos/registros` | Registros pendientes · registros | `documento`* (seleccion) → `documentos/controlados`<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`descripcion` (area) | Pendiente / En proceso / Completado |
| `documentos/biblioteca` | Biblioteca documental · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `documentos/configuracion` | Configuración · configuracion | `responsable` (seleccion) → `usuarios`<br>`revisor` (seleccion) → `usuarios`<br>`aprobador` (seleccion) → `usuarios`<br>`conservacion` (numero); mín. 1; máx. 99<br>`codificacion` (casilla) | No declarados |

### A4. Objetivos (`objetivos`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `objetivos/planificacion` | Planificación · registros | `sede` (seleccion) → `sedes`<br>`proceso` (seleccion) → `procesos`<br>`norma` (seleccion) → `organizacion/normas`<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`frecuencia` (seleccion): Única / Semanal / Mensual / Trimestral / Semestral / Anual<br>`meta` (numero); mín. 0<br>`unidad` (texto)<br>`descripcion` (area)<br>`minimo` (numero); mín. 0<br>`maximo` (numero); mín. 0<br>`seguimiento` (seleccion) → `usuarios`<br>`fuente` (area) | Planificado / En seguimiento / Cumplido / No cumplido |
| `objetivos/mediciones` | Mediciones · registros | `origen`* (seleccion) → `objetivos/planificacion`<br>`fecha`* (fecha)<br>`valor` (numero); mín. 0<br>`unidad` (texto)<br>`responsable` (seleccion) → `usuarios`<br>`observaciones` (area)<br>`periodo` (fecha) | Registrada / Validada |
| `objetivos/pendientes` | Mediciones pendientes · consulta | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `objetivos/tareas` | Tareas · registros | `objetivo`* (seleccion) → `objetivos/planificacion`<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`descripcion` (area) | Pendiente / En proceso / Completado |
| `objetivos/seguimiento` | Calendario y seguimiento · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `objetivos/configuracion` | Configuración · configuracion | `responsable` (seleccion) → `usuarios`<br>`frecuencia` (seleccion): Única / Semanal / Mensual / Trimestral / Semestral / Anual<br>`diasAviso` (numero); mín. 0; máx. 365<br>`alertas` (casilla) | No declarados |

### A5. Riesgos (`riesgos`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `riesgos/evaluaciones` | Evaluaciones · registros | `sede` (seleccion) → `sedes`<br>`proceso` (seleccion) → `procesos`<br>`norma` (seleccion) → `organizacion/normas`<br>`responsable` (seleccion) → `usuarios`<br>`enfoque` (seleccion): Procesos / Activos / Estructura libre<br>`descripcion` (area) | En preparación / En evaluación / Aprobada / Cerrada |
| `riesgos/registro` | Registro de riesgos · registros | `evaluacion`* (seleccion) → `riesgos/evaluaciones`<br>`proceso` (seleccion) → `procesos`<br>`causa` (area)<br>`consecuencia` (area)<br>`probabilidad`* (numero); mín. 1; máx. 5<br>`impacto`* (numero); mín. 1; máx. 5<br>`responsable` (seleccion) → `usuarios`<br>`control` (seleccion) → `riesgos/controles`<br>`probabilidadResidual` (numero); mín. 1; máx. 5<br>`impactoResidual` (numero); mín. 1; máx. 5<br>`controlPlanificado` (seleccion) → `riesgos/controles` | Identificado / En tratamiento / Controlado |
| `riesgos/propuestos` | Riesgos propuestos · registros | `proceso` (seleccion) → `procesos`<br>`responsable` (seleccion) → `usuarios`<br>`causas` (area)<br>`efectos` (area)<br>`descripcion` (area) | Propuesto / En revisión / Aceptado / Rechazado |
| `riesgos/controles` | Biblioteca de controles · registros | `responsable` (seleccion) → `usuarios`<br>`frecuencia` (seleccion): Única / Semanal / Mensual / Trimestral / Semestral / Anual<br>`naturaleza` (seleccion): Preventivo / Detectivo / Correctivo<br>`descripcion` (area)<br>`eficacia` (numero); mín. 0; máx. 100<br>`evidencia` (area)<br>`categoriaControl`* (seleccion): Específico / Genérico<br>`aplicacion` (numero); mín. 1; máx. 5<br>`ejecucion` (numero); mín. 1; máx. 5<br>`responsabilidad` (numero); mín. 1; máx. 5<br>`prevencion` (numero); mín. 1; máx. 5<br>`documentacion` (numero); mín. 1; máx. 5 | Propuesto / Implementado / En revisión |
| `riesgos/tratamiento` | Tratamiento · registros | `riesgo`* (seleccion) → `riesgos/registro`<br>`control` (seleccion) → `riesgos/controles`<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`descripcion` (area) | Pendiente / En proceso / Completado |
| `riesgos/seguimiento` | Seguimiento · registros | `control`* (seleccion) → `riesgos/controles`<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`descripcion` (area)<br>`resultado` (seleccion): Sin incidencias / Con incidencias | Pendiente / En proceso / Completado |
| `riesgos/oportunidades` | Oportunidades · registros | `proceso` (seleccion) → `procesos`<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`descripcion` (area)<br>`impactoEsperado` (area) | Propuesta / En análisis / Aceptada / Rechazada / Implementada |
| `riesgos/metodologia` | Metodología · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `riesgos/matriz` | Matriz de riesgos · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `riesgos/configuracion` | Configuración · configuracion | `niveles` (seleccion): 3 niveles / 4 niveles / 5 niveles<br>`responsable` (seleccion) → `usuarios`<br>`propuestas` (casilla) | No declarados |

### A6. Comunicaciones (`comunicaciones`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `comunicaciones/internas` | Internas · registros | `fechaFin` (fecha)<br>`mensaje` (area)<br>`confirmacion` (casilla)<br>`destinatarios`* (seleccion) → `usuarios` []<br>`cuestionario` (seleccion) → `comunicaciones/cuestionarios` | Borrador / Enviada en demo / Archivada |
| `comunicaciones/informes` | Informes de cumplimiento · registros | `responsable` (seleccion) → `usuarios`<br>`prioridad` (seleccion): Ordinaria / Urgente<br>`descripcion` (area)<br>`acciones` (area) | Pendiente / En proceso / Completado |
| `comunicaciones/encuestas` | Encuestas · registros | `cuestionario`* (seleccion) → `comunicaciones/cuestionarios`<br>`fechaFin` (fecha)<br>`anonima` (casilla)<br>`descripcion` (area) | Borrador / Activa en demo / Cerrada |
| `comunicaciones/cuestionarios` | Cuestionarios · registros | `categoria` (seleccion): Satisfacción / Evaluación / Cumplimiento / Otro<br>`preguntas` (area) | Borrador / Disponible |
| `comunicaciones/respuestas` | Respuestas de encuestas · registros | `encuesta`* (seleccion) → `comunicaciones/encuestas`<br>`persona` (seleccion) → `usuarios`<br>`fecha`* (fecha)<br>`descripcion` (area) | Registrada |
| `comunicaciones/bandeja` | Bandeja de mensajes · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `comunicaciones/responder` | Responder encuesta · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `comunicaciones/configuracion` | Configuración · configuracion | `lectura` (casilla)<br>`anonimas` (casilla)<br>`responsable` (seleccion) → `usuarios` | No declarados |

### A7. Indicadores (`indicadores`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `indicadores/registro` | Indicadores · registros | `sede` (seleccion) → `sedes`<br>`proceso` (seleccion) → `procesos`<br>`norma` (seleccion) → `organizacion/normas`<br>`responsable` (seleccion) → `usuarios`<br>`frecuencia` (seleccion): Única / Semanal / Mensual / Trimestral / Semestral / Anual<br>`unidad` (texto)<br>`meta` (numero); mín. 0<br>`formula` (area)<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`minimo` (numero); mín. 0<br>`maximo` (numero); mín. 0<br>`seguimiento` (seleccion) → `usuarios`<br>`fuente` (area)<br>`agrupacion` (seleccion) → `indicadores/agrupaciones`<br>`tipo` (seleccion): Numérico / KRI | Activo / Inactivo |
| `indicadores/mediciones` | Mediciones · registros | `origen`* (seleccion) → `indicadores/registro`<br>`fecha`* (fecha)<br>`valor` (numero); mín. 0<br>`unidad` (texto)<br>`responsable` (seleccion) → `usuarios`<br>`observaciones` (area)<br>`periodo` (fecha) | Registrada / Validada |
| `indicadores/pendientes` | Mediciones pendientes · consulta | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `indicadores/agrupaciones` | Agrupaciones · registros | `descripcion` (area) | Activa / Inactiva |
| `indicadores/estadisticas` | Estadísticas · estadisticas | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `indicadores/seguimiento` | Calendario y seguimiento · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `indicadores/configuracion` | Configuración · configuracion | `responsable` (seleccion) → `usuarios`<br>`frecuencia` (seleccion): Única / Semanal / Mensual / Trimestral / Semestral / Anual<br>`diasAviso` (numero); mín. 0; máx. 365<br>`alertas` (casilla) | No declarados |

### A8. No conformidades (`no-conformidades`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `no-conformidades/registro` | No conformidades · registros | `referencia` (texto)<br>`sede` (seleccion) → `sedes`<br>`proceso` (seleccion) → `procesos`<br>`norma` (seleccion) → `organizacion/normas`<br>`responsable` (seleccion) → `usuarios`<br>`deteccion` (fecha)<br>`fechaFin` (fecha)<br>`origen` (seleccion): Auditoría interna / Auditoría externa / Reclamo / Revisión interna<br>`descripcion` (area)<br>`causa` (area)<br>`correccion` (area)<br>`coste` (numero); mín. 0<br>`repetitiva` (casilla)<br>`proveedor` (seleccion) → `proveedores/directorio`<br>`auditoria` (seleccion) → `auditorias/planificacion` | Abierta / En proceso / Cerrada |
| `no-conformidades/acciones` | Acciones correctivas · registros | `hallazgo`* (seleccion) → `no-conformidades/registro`<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`descripcion` (area)<br>`evaluador` (seleccion) → `usuarios`<br>`eficacia` (seleccion): Pendiente de evaluación / Eficaz / No eficaz<br>`fechaEvaluacion` (fecha)<br>`evidencia` (area) | Planificada / En proceso / Cerrada |
| `no-conformidades/tareas` | Tareas · registros | `accion`* (seleccion) → `no-conformidades/acciones`<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`descripcion` (area) | Pendiente / En proceso / Completado |
| `no-conformidades/configuracion` | Configuración · configuracion | `responsable` (seleccion) → `usuarios`<br>`frecuencia` (seleccion): Única / Semanal / Mensual / Trimestral / Semestral / Anual<br>`diasAviso` (numero); mín. 0; máx. 365<br>`alertas` (casilla) | No declarados |

### A9. Auditorías (`auditorias`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `auditorias/planificacion` | Planificación · registros | `norma` (seleccion) → `organizacion/normas`<br>`sede` (seleccion) → `sedes`<br>`proceso` (seleccion) → `procesos`<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`alcance` (area)<br>`criterios` (area)<br>`equipo` (texto)<br>`tipo`* (seleccion) → `auditorias/tipos`<br>`horaInicio` (texto)<br>`horaFin` (texto)<br>`frecuencia` (seleccion): Única / Semanal / Mensual / Trimestral / Semestral / Anual<br>`objetivo` (area)<br>`competencias` (area) | Programada / En ejecución / Pendiente de informe / Finalizada |
| `auditorias/resultados` | Resultados · registros | `auditoria`* (seleccion) → `auditorias/planificacion`<br>`conclusiones` (area)<br>`hallazgo` (seleccion) → `no-conformidades/registro`<br>`oportunidades` (area)<br>`periodo` (fecha)<br>`fecha` (fecha) | Borrador / Revisado / Aprobado |
| `auditorias/tipos` | Tipos de auditoría · registros | `descripcion` (area) | Activo / Inactivo |
| `auditorias/seguimiento` | Calendario y seguimiento · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `auditorias/configuracion` | Configuración · configuracion | `responsable` (seleccion) → `usuarios`<br>`frecuencia` (seleccion): Única / Semanal / Mensual / Trimestral / Semestral / Anual<br>`diasAviso` (numero); mín. 0; máx. 365<br>`alertas` (casilla) | No declarados |

### A10. Procesos digitales (`infinity`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `infinity/disponibles` | Procesos disponibles · consulta | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `infinity/validaciones` | Validaciones pendientes · consulta | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `infinity/procesos` | Procesos · registros | `destino` (seleccion): Personal interno / Proveedores / Clientes<br>`frecuencia` (seleccion): Única / Semanal / Mensual / Trimestral / Semestral / Anual<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`campos` (area)<br>`validador` (seleccion) → `usuarios`<br>`segundoValidador` (seleccion) → `usuarios`<br>`tercerValidador` (seleccion) → `usuarios`<br>`edicion` (casilla) | En diseño / Preparado / Archivado |
| `infinity/solicitudes` | Solicitudes · registros | `procesoDigital`* (seleccion) → `infinity/procesos`<br>`responsable` (seleccion) → `usuarios`<br>`descripcion` (area) | Borrador / Pendiente de validación / Segunda validación / Tercera validación / Aprobada / Rechazada |
| `infinity/packs` | Packs de procesos · registros | `descripcion` (area)<br>`procesos` (seleccion) → `infinity/procesos` [] | Borrador / Preparado |
| `infinity/categorias` | Categorías de inventario · registros | `descripcion` (area) | Activa / Inactiva |
| `infinity/inventario` | Inventario · registros | `categoria` (seleccion) → `infinity/categorias`<br>`cantidad` (numero); mín. 0<br>`minimo` (numero); mín. 0<br>`unidad` (texto)<br>`precio` (numero); mín. 0<br>`descripcion` (area) | Activo / Inactivo |
| `infinity/movimientos` | Movimientos de inventario · registros | `producto`* (seleccion) → `infinity/inventario`<br>`tipo`* (seleccion): Entrada / Salida<br>`cantidad`* (numero); mín. 0.01<br>`fecha`* (fecha)<br>`responsable` (seleccion) → `usuarios`<br>`descripcion` (area) | Registrado |
| `infinity/ejecutar` | Completar proceso · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `infinity/configuracion` | Configuración · configuracion | `validador` (seleccion) → `usuarios`<br>`edicion` (casilla)<br>`moneda` (seleccion): PEN / USD | No declarados |

### A11. Canal de denuncias (`denuncias`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `denuncias/previsualizar` | Previsualizar canal · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `denuncias/registro` | Comunicaciones recibidas · registros | `origen` (seleccion): Registro manual / Canal público / Correo<br>`categoria` (seleccion): Ética / Conflicto de interés / Otro<br>`anonima` (casilla)<br>`hechos` (area)<br>`responsable` (seleccion) → `usuarios`<br>`fechaFin` (fecha)<br>`contacto` (email)<br>`respuestaPublica` (area) | Recibida / En análisis / En investigación / Cerrada / Descartada |
| `denuncias/investigaciones` | Investigaciones · registros | `caso`* (seleccion) → `denuncias/registro`<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`descripcion` (area)<br>`conclusiones` (area) | Propuesta / Abierta / En análisis / Cerrada |
| `denuncias/estadisticas` | Estadísticas · estadisticas | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `denuncias/accesos` | Historial de actividad · lectura | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `denuncias/configuracion` | Configuración · configuracion | `nombreCanal` (texto)<br>`anonimas` (casilla)<br>`responsable` (seleccion) → `usuarios`<br>`plazo` (numero); mín. 1; máx. 365 | No declarados |

### A12. Proveedores (`proveedores`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `proveedores/directorio` | Proveedores · registros | `identificacion` (texto)<br>`correo` (email)<br>`telefono` (texto)<br>`riesgo` (seleccion): Sin evaluar / Bajo / Medio / Alto<br>`descripcion` (area)<br>`pais` (texto)<br>`direccion` (texto)<br>`categoria` (texto) | Pendiente / En evaluación / Aprobado / Rechazado |
| `proveedores/documentacion` | Documentación · registros | `tercero`* (seleccion) → `proveedores/directorio`<br>`codigo` (texto)<br>`version` (texto)<br>`norma` (seleccion) → `organizacion/normas`<br>`proceso` (seleccion) → `procesos`<br>`responsable` (seleccion) → `usuarios`<br>`fechaFin` (fecha)<br>`descripcion` (area) | Solicitado / Recibido / En revisión / Aceptado / Vencido |
| `proveedores/evaluaciones` | Evaluaciones · registros | `tercero`* (seleccion) → `proveedores/directorio`<br>`responsable` (seleccion) → `usuarios`<br>`fechaFin` (fecha)<br>`cuestionario` (seleccion) → `comunicaciones/cuestionarios`<br>`descripcion` (area)<br>`resultado` (numero); mín. 0; máx. 100<br>`dictamen` (seleccion): Pendiente / Homologado / Condicionado / No homologado | Pendiente / En proceso / Completado |
| `proveedores/contratos` | Contratos · registros | `tercero`* (seleccion) → `proveedores/directorio`<br>`referencia` (texto)<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`importe` (numero); mín. 0<br>`moneda` (seleccion): PEN / USD<br>`condiciones` (area) | Borrador / Pendiente de aceptación / Aceptado / Rechazado / Finalizado |
| `proveedores/facturas` | Facturas · registros | `tercero`* (seleccion) → `proveedores/directorio`<br>`referencia`* (texto)<br>`emision` (fecha)<br>`importe` (numero); mín. 0<br>`moneda` (seleccion): PEN / USD<br>`descripcion` (area) | Registrada / En revisión / Validada / Rechazada |
| `proveedores/licitaciones` | Licitaciones · registros | `fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`presupuesto` (numero); mín. 0<br>`modalidad` (seleccion): Abierta / Por invitación<br>`requisitos` (area) | Borrador / Abierta / En evaluación / Adjudicada / Cerrada |
| `proveedores/analytics` | Analytics · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `proveedores/portal` | Vista del portal · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `proveedores/ofertas` | Ofertas recibidas · registros | `licitacion`* (seleccion) → `proveedores/licitaciones`<br>`tercero`* (seleccion) → `proveedores/directorio`<br>`importe` (numero); mín. 0<br>`descripcion` (area) | Presentada / Seleccionada / Descartada |
| `proveedores/configuracion` | Configuración · configuracion | `portal` (casilla)<br>`documentacion` (casilla)<br>`evaluacion` (casilla)<br>`responsable` (seleccion) → `usuarios` | No declarados |

### A13. Clientes (`clientes`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `clientes/directorio` | Clientes · registros | `identificacion` (texto)<br>`correo` (email)<br>`telefono` (texto)<br>`riesgo` (seleccion): Sin evaluar / Bajo / Medio / Alto<br>`descripcion` (area)<br>`pais` (texto)<br>`direccion` (texto)<br>`categoria` (texto) | Pendiente / En evaluación / Aprobado / Rechazado |
| `clientes/documentacion` | Documentación · registros | `tercero`* (seleccion) → `clientes/directorio`<br>`codigo` (texto)<br>`version` (texto)<br>`norma` (seleccion) → `organizacion/normas`<br>`proceso` (seleccion) → `procesos`<br>`responsable` (seleccion) → `usuarios`<br>`fechaFin` (fecha)<br>`descripcion` (area) | Solicitado / Recibido / En revisión / Aceptado / Vencido |
| `clientes/evaluaciones` | Evaluaciones · registros | `tercero`* (seleccion) → `clientes/directorio`<br>`responsable` (seleccion) → `usuarios`<br>`fechaFin` (fecha)<br>`cuestionario` (seleccion) → `comunicaciones/cuestionarios`<br>`descripcion` (area)<br>`resultado` (numero); mín. 0; máx. 100<br>`dictamen` (seleccion): Pendiente / Homologado / Condicionado / No homologado | Pendiente / En proceso / Completado |
| `clientes/contratos` | Contratos · registros | `tercero`* (seleccion) → `clientes/directorio`<br>`referencia` (texto)<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`importe` (numero); mín. 0<br>`moneda` (seleccion): PEN / USD<br>`condiciones` (area) | Borrador / Pendiente de aceptación / Aceptado / Rechazado / Finalizado |
| `clientes/facturas` | Facturas · registros | `tercero`* (seleccion) → `clientes/directorio`<br>`referencia`* (texto)<br>`emision` (fecha)<br>`importe` (numero); mín. 0<br>`moneda` (seleccion): PEN / USD<br>`descripcion` (area) | Registrada / En revisión / Validada / Rechazada |
| `clientes/ordenes-servicio` | Órdenes de servicio · registros | `tercero`* (seleccion) → `clientes/directorio`<br>`referencia` (texto)<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`descripcion` (area) | Borrador / En ejecución / Finalizada / Cancelada |
| `clientes/analytics` | Analytics · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `clientes/portal` | Vista del portal · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `clientes/configuracion` | Configuración · configuracion | `portal` (casilla)<br>`documentacion` (casilla)<br>`evaluacion` (casilla)<br>`responsable` (seleccion) → `usuarios` | No declarados |

### A14. Equipamientos (`equipamientos`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `equipamientos/equipos` | Equipos · registros | `codigo` (texto)<br>`serie` (texto)<br>`modelo` (texto)<br>`sede` (seleccion) → `sedes`<br>`responsable` (seleccion) → `usuarios`<br>`propiedad` (seleccion): Propio / Tercero<br>`descripcion` (area)<br>`fabricante` (texto)<br>`ubicacion` (texto)<br>`garantia` (fecha)<br>`coste` (numero); mín. 0<br>`instrucciones` (area) | Disponible / En uso / En mantenimiento / Fuera de servicio |
| `equipamientos/calibraciones` | Calibraciones · registros | `equipo`* (seleccion) → `equipamientos/equipos`<br>`responsable` (seleccion) → `usuarios`<br>`frecuencia` (seleccion): Única / Semanal / Mensual / Trimestral / Semestral / Anual<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`resultado` (seleccion): Pendiente / Conforme / No conforme<br>`descripcion` (area)<br>`realizada` (fecha)<br>`incidencias` (area) | Pendiente / En proceso / Completado |
| `equipamientos/mantenimientos` | Mantenimiento · registros | `equipo`* (seleccion) → `equipamientos/equipos`<br>`tipo` (seleccion): Preventivo / Correctivo<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`descripcion` (area)<br>`coste` (numero); mín. 0<br>`frecuencia` (seleccion): Única / Semanal / Mensual / Trimestral / Semestral / Anual<br>`realizada` (fecha)<br>`informe` (area) | Pendiente / En proceso / Completado |
| `equipamientos/intervenciones` | Intervenciones realizadas · registros | `calibracion` (seleccion) → `equipamientos/calibraciones`<br>`mantenimiento` (seleccion) → `equipamientos/mantenimientos`<br>`periodo`* (fecha)<br>`fecha`* (fecha)<br>`resultado`* (seleccion): Conforme / No conforme<br>`responsable` (seleccion) → `usuarios`<br>`informe` (area) | Realizada |
| `equipamientos/seguimiento` | Calendario y seguimiento · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `equipamientos/configuracion` | Configuración · configuracion | `responsable` (seleccion) → `usuarios`<br>`frecuencia` (seleccion): Única / Semanal / Mensual / Trimestral / Semestral / Anual<br>`diasAviso` (numero); mín. 0; máx. 365<br>`alertas` (casilla) | No declarados |

### A15. Proyectos (`proyectos`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `proyectos/registro` | Proyectos · registros | `sede` (seleccion) → `sedes`<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`presupuesto` (numero); mín. 0<br>`descripcion` (area)<br>`recursos` (area)<br>`seguimiento` (seleccion) → `usuarios`<br>`medicion` (seleccion) → `usuarios`<br>`costeReal` (numero); mín. 0 | Pendiente de inicio / En curso / En pausa / Finalizado |
| `proyectos/hitos` | Hitos · registros | `proyecto`* (seleccion) → `proyectos/registro`<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`descripcion` (area) | Pendiente / En proceso / Completado |
| `proyectos/tareas` | Tareas · registros | `proyecto`* (seleccion) → `proyectos/registro`<br>`hito` (seleccion) → `proyectos/hitos`<br>`responsable` (seleccion) → `usuarios`<br>`fechaInicio` (fecha)<br>`fechaFin` (fecha)<br>`descripcion` (area)<br>`avance` (numero); mín. 0; máx. 100 | Pendiente / En proceso / Completado |
| `proyectos/estadisticas` | Estadísticas · estadisticas | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `proyectos/seguimiento` | Calendario y seguimiento · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `proyectos/configuracion` | Configuración · configuracion | `responsable` (seleccion) → `usuarios`<br>`frecuencia` (seleccion): Única / Semanal / Mensual / Trimestral / Semestral / Anual<br>`diasAviso` (numero); mín. 0; máx. 365<br>`alertas` (casilla) | No declarados |

### A16. Ayuda (`ayuda`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `ayuda/permisos` | Permisos asignados · consulta | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `ayuda/idioma` | Idioma de aplicación · configuracion | `idioma` (seleccion): Español / Inglés | No declarados |
| `ayuda/guia` | Guía de uso · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `ayuda/integraciones` | API SOFIDYA · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `ayuda/espacio` | Espacio consumido · consulta | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `ayuda/versiones` | Control de versiones · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `ayuda/acuerdo` | Acuerdo de servicio · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `ayuda/tutoriales` | Videotutoriales · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `ayuda/contrasena` | Modificar contraseña · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `ayuda/recursos` | Gestionar tutoriales · registros | `descripcion` (area)<br>`contenido` (area) | Borrador / Disponible |
| `ayuda/configuracion` | Configuración · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |

### A17. Indicadores de contratistas (`gosst-indicadores`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `gosst-indicadores/indicadores` | Indicadores de la contratista · lectura | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-indicadores/consolidados` | Consolidados generales · lectura | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-indicadores/documentos-pendientes` | Documentos por completar · lectura | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-indicadores/verificacion-acceso` | Verificación de acceso de trabajadores y vehículos · lectura | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-indicadores/configuracion` | Configuración · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |

### A18. Proyectos de contratistas (`gosst-proyectos`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `gosst-proyectos/proyectos` | Proyectos en curso · registros | `codigo`* (texto)<br>`contratista`* (texto)<br>`fechaInicio`* (fecha)<br>`fechaFin`* (fecha)<br>`descripcion` (area)<br>`responsableSst` (texto)<br>`telefonoSst` (texto)<br>`correoSst` (email)<br>`trabajadores` (seleccion) → `trabajadores-compatibles` [] | En curso / Finalizado |
| `gosst-proyectos/trabajadores` | Trabajadores asignados · especial | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-proyectos/iperc` | Matriz de riesgos (IPERC) · registros | `proyecto`* (seleccion) → `gosst-proyectos/proyectos`<br>`codigo`* (texto)<br>`observacion` (area) | Pendiente de evaluación |
| `gosst-proyectos/plan-emergencia` | Plan de emergencia · registros | `proyecto`* (seleccion) → `gosst-proyectos/proyectos`<br>`codigo`* (texto)<br>`observacion` (area) | Pendiente de evaluación |
| `gosst-proyectos/pets` | Procedimiento escrito de trabajo seguro (PETS) · registros | `proyecto`* (seleccion) → `gosst-proyectos/proyectos`<br>`codigo`* (texto)<br>`observacion` (area) | Pendiente de evaluación |
| `gosst-proyectos/configuracion` | Configuración · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |

### A19. Trabajadores (`gosst-trabajadores`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `gosst-trabajadores/registro` | Registro de trabajadores · registros | `persona` (seleccion) → `usuarios`<br>`tipoDocumento`* (seleccion): DNI / Pasaporte / Carné de extranjería / Otros<br>`numeroDocumento`* (texto)<br>`nombre`* (texto)<br>`apellidos`* (texto)<br>`proyectos` (seleccion) → `gosst-proyectos/proyectos` []<br>`prevencionista`* (seleccion): Sí / No<br>`puesto`* (seleccion) → `puestos`<br>`nacimiento`* (fecha)<br>`altoRiesgo` (seleccion) []: Trabajos en altura / Trabajos en caliente / Espacios confinados / Trabajos eléctricos / Izaje de cargas / Montaje, armado y desmontaje de andamios / Excavaciones y zanjas / Operador de grúa / MATPEL / Rigger / Ítem de rescatista / Bloqueo de energías peligrosas | Activo / Inactivo |
| `gosst-trabajadores/hoja-vida` | Hoja de vida · registros | `trabajadores`* (seleccion) → `gosst-trabajadores/registro` []<br>`detalle` (area)<br>`observaciones` (area) | Pendiente de evaluación |
| `gosst-trabajadores/sctr` | SCTR · registros | `trabajadores`* (seleccion) → `gosst-trabajadores/registro` []<br>`detalle` (area)<br>`observaciones` (area) | Pendiente de evaluación |
| `gosst-trabajadores/cargo-reglamento` | Cargo reglamento del cliente · registros | `trabajadores`* (seleccion) → `gosst-trabajadores/registro` []<br>`detalle` (area)<br>`observaciones` (area) | Pendiente de evaluación |
| `gosst-trabajadores/epp` | Equipos de protección personal · registros | `trabajadores`* (seleccion) → `gosst-trabajadores/registro` []<br>`detalle` (area)<br>`observaciones` (area) | Pendiente de evaluación |
| `gosst-trabajadores/inducciones-sst` | Inducciones SST de la contratista · registros | `trabajadores`* (seleccion) → `gosst-trabajadores/registro` []<br>`detalle` (area)<br>`observaciones` (area) | Pendiente de evaluación |
| `gosst-trabajadores/capacitacion-alto-riesgo` | Certificado de capacitación para trabajo de alto riesgo · registros | `trabajadores`* (seleccion) → `gosst-trabajadores/registro` []<br>`detalle` (area)<br>`observaciones` (area) | Pendiente de evaluación |
| `gosst-trabajadores/prevencionista` | Prevencionista · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-trabajadores/certificado-laboral` | Certificado único laboral · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-trabajadores/habilitacion-medica` | Habilitación médica por clínica · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-trabajadores/seguro-vida` | Seguro vida ley · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-trabajadores/identidad` | Documento de identidad · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-trabajadores/induccion-ssoma` | Inducción SSOMA del cliente · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-trabajadores/capacitaciones` | Procedimiento de trabajo · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-trabajadores/capacitacion-politica` | Difusión de política de seguridad del cliente · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-trabajadores/capacitacion-incidentes` | Reporte de accidentes e incidentes · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-trabajadores/capacitacion-puesto` | Capacitación por puesto de trabajo · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-trabajadores/capacitacion-iperc` | Capacitación de IPERC de la contratista · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-trabajadores/configuracion` | Configuración · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |

### A20. Documentos generales (`gosst-documentos`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `gosst-documentos/clinica` | Clínica (Certificación DIGESA) · registros | `razonSocial`* (texto) | Pendiente de evaluación |
| `gosst-documentos/configuracion` | Configuración · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |

### A21. Conductores (`gosst-conductores`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `gosst-conductores/registro` | Registro de conductores · registros | `trabajador`* (seleccion) → `gosst-trabajadores/registro`<br>`licencias`* (seleccion) []: Maquinaria (equipos de línea amarilla) / Vehículos livianos / Camiones grúas / Vehículos de materiales y/o residuos peligrosos | Registrado |
| `gosst-conductores/licencia` | Licencia de conducir · registros | `conductor`* (seleccion) → `gosst-conductores/registro`<br>`tipoLicencia`* (seleccion): Maquinaria (equipos de línea amarilla) / Vehículos livianos / Camiones grúas / Vehículos de materiales y/o residuos peligrosos | Pendiente de evaluación |
| `gosst-conductores/capacitacion-vial` | Certificado de capacitación en normas de tránsito y manejo defensivo · registros | `conductor`* (seleccion) → `gosst-conductores/registro`<br>`tipoLicencia`* (seleccion): Maquinaria (equipos de línea amarilla) / Vehículos livianos / Camiones grúas / Vehículos de materiales y/o residuos peligrosos | Pendiente de evaluación |
| `gosst-conductores/historial-manejo` | Historial de manejo o récord del conductor · registros | `conductor`* (seleccion) → `gosst-conductores/registro`<br>`tipoLicencia`* (seleccion): Maquinaria (equipos de línea amarilla) / Vehículos livianos / Camiones grúas / Vehículos de materiales y/o residuos peligrosos | Pendiente de evaluación |
| `gosst-conductores/certificado-operador` | Certificado de operador de maquinaria · registros | `conductor`* (seleccion) → `gosst-conductores/registro`<br>`tipoLicencia`* (seleccion): Maquinaria (equipos de línea amarilla) / Camiones grúas | Pendiente de evaluación |
| `gosst-conductores/configuracion` | Configuración · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |

### A22. Vehículos y maquinarias (`gosst-vehiculos`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `gosst-vehiculos/registro` | Registro de vehículos y maquinarias · registros | `placa`* (texto)<br>`tipo`* (seleccion): Camión cisterna / Maquinaria (equipos de línea amarilla) / Vehículos livianos / Camiones grúas / Vehículos de materiales y/o residuos peligrosos / Remolque / Vehículos pesados (tracto)<br>`marca`* (texto)<br>`anio`* (numero); mín. 1; máx. 9999<br>`detalle` (area)<br>`proyecto`* (seleccion) → `gosst-proyectos/proyectos` | Registrado |
| `gosst-vehiculos/inspeccion-tecnica` | Inspección técnica · registros | `vehiculo`* (seleccion) → `gosst-vehiculos/registro` | Pendiente de evaluación |
| `gosst-vehiculos/poliza-todo-riesgo` | Póliza contra todo riesgo · registros | `vehiculo`* (seleccion) → `gosst-vehiculos/registro` | Pendiente de evaluación |
| `gosst-vehiculos/soat` | SOAT · registros | `vehiculo`* (seleccion) → `gosst-vehiculos/registro` | Pendiente de evaluación |
| `gosst-vehiculos/propiedad` | Tarjeta o constancia de propiedad · registros | `vehiculo`* (seleccion) → `gosst-vehiculos/registro` | Pendiente de evaluación |
| `gosst-vehiculos/operatividad` | Certificado de operatividad · registros | `vehiculo`* (seleccion) → `gosst-vehiculos/registro` | Pendiente de evaluación |
| `gosst-vehiculos/programa-mantenimiento` | Programa de mantenimiento preventivo · registros | `vehiculo`* (seleccion) → `gosst-vehiculos/registro` | Pendiente de evaluación |
| `gosst-vehiculos/certificado-mantenimiento` | Certificado de mantenimiento preventivo · registros | `vehiculo`* (seleccion) → `gosst-vehiculos/registro` | Pendiente de evaluación |
| `gosst-vehiculos/permiso-transporte` | Permiso especial para transporte de mercancía · registros | `vehiculo`* (seleccion) → `gosst-vehiculos/registro` | Pendiente de evaluación |
| `gosst-vehiculos/poliza-trec` | Póliza TREC · lectura | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-vehiculos/circulacion-mtc` | Tarjeta de circulación MTC · registros | `vehiculo`* (seleccion) → `gosst-vehiculos/registro` | Pendiente de evaluación |
| `gosst-vehiculos/configuracion` | Configuración · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |

### A23. Equipos y herramientas (`gosst-equipos`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `gosst-equipos/inicio` | Equipos/Herramientas · registros | `codigo`* (texto)<br>`tipo`* (seleccion): Equipo / Herramienta<br>`descripcion`* (area)<br>`anio`* (numero); mín. 1; máx. 9999<br>`proyecto`* (seleccion) → `gosst-proyectos/proyectos` | Registrado |
| `gosst-equipos/operatividad` | Certificado de operatividad · registros | `equipo`* (seleccion) → `gosst-equipos/inicio` | Pendiente de evaluación |
| `gosst-equipos/inspeccion` | Inspección · registros | `equipo`* (seleccion) → `gosst-equipos/inicio` | Pendiente de evaluación |
| `gosst-equipos/configuracion` | Configuración · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |

### A24. Comunicación con el cliente (`gosst-comunicacion`)

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `gosst-comunicacion/inicio` | Comunicados · lectura | Sin campos declarados; consultar modelo propio/vista | No declarados |
| `gosst-comunicacion/configuracion` | Configuración · informacion | Sin campos declarados; consultar modelo propio/vista | No declarados |

### B. Registros internos de Personas sin submenú independiente

Fuente: `modulos/personas-pendientes.ts`. Se resuelven mediante `buscarSeccion()`.

| Clave | Título / modo | Atributos declarados | Estados declarados |
|---|---|---|---|
| `personas/tipos-planes` | Tipos de planes documentales · registros | Sin campos declarados; consultar modelo propio/vista | Activo |
| `personas/tipos-personal` | Tipos de Documentos de Personal · registros | Sin campos declarados; consultar modelo propio/vista | Activo |
| `personas/clasificaciones-personal` | Clasificaciones de documentos · registros | Sin campos declarados; consultar modelo propio/vista | Activo |
| `personas/documentos-solicitar` | Documentos Solicitar · registros | `puestos` (seleccion) → `puestos` []<br>`instrucciones` (area) | Activo |
| `personas/documentos-facilitar` | Documentos Facilitar · registros | `puestos` (seleccion) → `puestos` []<br>`contenido` (area) | Activo |
| `personas/diligencias` | Diligencias Adicionales · registros | `puestos` (seleccion) → `puestos` []<br>`pasos`* (area) | Activo |
| `personas/cuestionarios-puestos` | Cuestionarios a Puestos · registros | `puestos` (seleccion) → `puestos` []<br>`descripcion` (area) | Activo |
| `personas/preguntas-puestos` | Preguntas Cuestionarios · registros | `cuestionario`* (seleccion) → `personas/cuestionarios-puestos`<br>`respuesta`* (seleccion): Texto / Sí / No<br>`obligatoria` (casilla) | Activo |
| `personas/campos-alta` | Campos Adicionales Alta · registros | `formato`* (seleccion): Texto / Correo / Fecha<br>`obligatorio` (casilla) | Activo |
| `personas/consultas-locales` | Consultas · registros | `tipo`* (texto)<br>`personas`* (seleccion) → `usuarios` []<br>`fecha`* (fecha)<br>`resultado`* (seleccion): Sin revisar / Sin hallazgos / Requiere revisión<br>`observaciones` (area) | Activa / Cerrada |
| `personas/monitorizaciones-locales` | Monitorizaciones · registros | `tipo`* (texto)<br>`personas`* (seleccion) → `usuarios` []<br>`fecha`* (fecha)<br>`resultado`* (seleccion): Sin revisar / Sin hallazgos / Requiere revisión<br>`observaciones` (area)<br>`frecuencia`* (seleccion): Diaria / Semanal / Mensual | Activa / Pausada / Cerrada |

### Control del inventario

24 módulos; 187 secciones del catálogo compuesto; 11 definiciones internas adicionales de Personas. Son recuentos de definiciones, **no de tablas PostgreSQL ni de entidades independientes**. No se deducen atributos para pantallas pendientes.
