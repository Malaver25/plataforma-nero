# AYTANA

AYTANA es un prototipo de frontend para la gestión organizacional. El paquete se llama `aytana-gestion`. Identidad visual: amarillo, blanco y azul oscuro.

## Ejecutar

    npm install
    npm run dev

Abrir http://localhost:3000/gestion. La administración de empresas está en /plataforma.
Las antiguas rutas /panel, /panel/configuracion y /panel/usuarios redirigen a sus equivalentes nuevos.

## Estado del proyecto

Hay 24 módulos de gestión (16 generales y 8 de Gestión de contratistas) y una página de inicio. El catálogo incluye 187 apartados auditados; este recuento no acredita su finalización. Consulta [ESTADO-PROYECTO.md](ESTADO-PROYECTO.md) para retomar el desarrollo y [AUDITORIA-FRONTEND.md](AUDITORIA-FRONTEND.md) para el estado por apartado. Las pantallas de gestión permiten crear y editar registros ficticios, buscar, filtrar, consultar detalles, archivar, restaurar y exportar CSV. Los campos y estados están definidos por módulo. Los archivos demo se recuperan como objetos File desde IndexedDB y pueden descargarse tras recargar.

Las sedes, procesos, puestos y usuarios forman la base de organización. Las referencias entre módulos permiten relacionar documentos y registros, auditorías y hallazgos, proyectos e hitos, entre otros.

En el modo demo, los datos ficticios y adjuntos se conservan localmente en IndexedDB al navegar, recargar o reabrir el mismo navegador, una vez confirmado el guardado. Documentos, solicitudes, auditorías y no conformidades tienen transiciones y validaciones locales. Otros estados se registran manualmente. Este modo no ofrece autenticación ni autorización reales. El modo API conecta el acceso global y empresarial, la consulta y alta de empresas y la interfaz de invitación inicial con Express y PostgreSQL local. No incluye almacenamiento de archivos en servidor ni correo real.

Los portales de terceros y el canal de denuncias tienen vistas internas de simulación; todavía no se publican ni autentican externos. Campus permite recursos propios temporales, matrícula y progreso de prueba; no integra un proveedor ni emite certificados oficiales. Analytics y verificación de accesos continúan sin servicio real. La sección de facturas registra información; no emite comprobantes.


## Almacenamiento de demostración

Los 24 módulos comparten la capa documentada en [almacenamiento/README.md](almacenamiento/README.md). IndexedDB guarda ambos contextos y sus archivos en una transacción. localStorage solo se utiliza para preferencias no sensibles. Los datos iniciales se crean una vez: los registros eliminados no reaparecen al recargar.

Espera a «Cambios guardados en este navegador» antes de cerrar. Ante errores de cuota o acceso, la última copia permanece intacta y los cambios pendientes se mantienen en memoria con un aviso y opción de reintento. Dos pestañas no sobrescriben silenciosamente sus cambios: una revisión desactualizada bloquea el guardado.

«Restablecer datos de demostración» solicita confirmación y restaura únicamente los registros y archivos operativos, revisiones y configuraciones de módulos de la empresa activa. Conserva su identidad, perfil, personas, sedes, procesos, puestos y todas las demás empresas. Una empresa creada por el usuario sin semilla conserva esa estructura y queda sin registros operativos. Si las relaciones son incompatibles o la revisión cambió en otra pestaña, no se borra nada. Véase [alcance y pruebas manuales](almacenamiento/README.md). No afecta otros navegadores ni preferencias visuales. El almacenamiento puede desaparecer si el navegador lo borra; no es un respaldo permanente. Usa únicamente información y archivos ficticios: no guardes datos reales, contraseñas, credenciales ni tokens. La separación local por empresa no es seguridad de producción.

Prueba focalizada: `node scripts/comprobar-persistencia-demo.cjs`. La prueba usa IndexedDB simulado; la comprobación real de cierre/reapertura del navegador se registra por separado en ESTADO-PROYECTO.md.

## Flujos ampliados del frontend

- Inicio: indicadores, pendientes y fecha de corte; visibilidad de paneles configurable.
- Organización: procesos anidados, departamentos con padre y comprobación de ciclos. Puestos con requisitos, revisión y permisos propuestos por apartado.
- Documentos: biblioteca en árbol, búsqueda y estado, carga múltiple, revisión y aprobación simuladas por participante, historial de revisiones y nuevas versiones conservando adjuntos anteriores.
- Objetivos e indicadores: calendarios anuales, mediciones por periodo, pendientes por fecha, evolución gráfica, meta y rango. Las agrupaciones están conectadas con los indicadores.
- Riesgos: matriz filtrable, clasificación por niveles y cálculo de protección de cinco factores, residual y planificado para un control por riesgo. La valoración residual observada se muestra aparte del cálculo por vulnerabilidad.
- Comunicaciones: bandejas de prueba, destinatarios múltiples, confirmación de lectura, diseñador de preguntas y respuestas de encuestas.
- Procesos digitales: campos tipados, condiciones, formularios ejecutables y tres etapas de validación; inventario con entradas, salidas y control de existencias.
- No conformidades y auditorías: creación de registros relacionados desde el detalle, cierre condicionado a evidencia/eficacia y resultados aprobados. Los tipos de auditoría alimentan la planificación.
- Terceros: vista por cliente/proveedor, entrega de documentos, aceptación de contratos y presentación de ofertas ficticias.
- Denuncias: formulario interno de vista previa, código de seguimiento y respuesta para el comunicante. No es un canal anónimo real.
- Equipos: datos de garantía y uso, etiqueta QR descargable, calendario e intervenciones por periodo. El QR contiene identificación; no publica una ficha externa. Generación local con [node-qrcode](https://github.com/soldair/node-qrcode).
- Proyectos: avance consolidado, vínculos de hitos y tareas, calendario y copia como plantilla con fechas desplazadas y progreso reiniciado.
- Formación y ayuda: asistencia, catálogo interno, matrícula, videos temporales, recursos de lectura y validación del formulario de cambio de contraseña sin almacenar credenciales.

Los detalles y formularios aceptan enlaces con `?registro=ID` y `?crear=1`. Los enlaces siguen resolviendo registros guardados en este origen y perfil del navegador, salvo eliminación o restablecimiento de la demo.

## Recorridos para revisar

### Organización y Personas

1. En `/plataforma/empresas/nueva`, crea una empresa ficticia y abre su invitación desde la ficha.
2. Acepta la invitación de prueba; abre la estructura de la empresa. Las claves de prueba no se guardan.
3. Crea una sede, un proceso y, si corresponde, subprocesos y departamentos de esa misma sede.
4. Crea un puesto, vincula sus procesos y configura los permisos propuestos. Se mantiene un puesto por sede.
5. Invita a un usuario seleccionando su puesto, acepta su invitación y comprueba la asignación en el listado.
6. Usa Editar para cambiar nombre, correo, rol o puesto. El administrador principal conserva su rol y sus datos se sincronizan con la ficha de empresa.
7. Usa Cambiar empresa en demo y, desde una ficha activa, Abrir empresa en la demo. Cambia el contexto al administrador principal sin recargar ni perder los datos temporales.

Las validaciones del proveedor comprueban formato y duplicados de correo/RUC de prueba, pertenencia de sedes/puestos/procesos, permisos admitidos y ciclos de jerarquía. No comprueban existencia tributaria ni sustituyen controles de servidor. El editor de procesos bloquea también los cambios de sede incompatibles con registros de módulos vinculados.

### Otros módulos

1. `/gestion/documentos/biblioteca`: crear carpeta y documento, adjuntar archivo, asignar revisor/aprobador, enviar, revisar, aprobar y crear una nueva versión.
2. `/gestion/indicadores/seguimiento`: abrir un periodo, guardar la medición y volver al calendario; los otros periodos deben seguir pendientes.
3. `/gestion/comunicaciones/cuestionarios`: diseñar preguntas; crear una encuesta activa y responderla desde `responder`.
4. `/gestion/infinity/procesos`: preparar formulario, completarlo en `ejecutar` y recorrer las validaciones desde el detalle de la solicitud.
5. `/gestion/proveedores/portal`: seleccionar tercero y probar documentos/contratos; para ofertas debe existir una licitación abierta.
6. `/gestion/proyectos/registro`: crear hitos/tareas y copiar el proyecto como plantilla desde su detalle.

## Estructura para estudiar el código

- app/gestion: páginas y rutas del sistema.
- app/plataforma: alta y administración de empresas.
- app/gestion/[...ruta]/page.tsx: resuelve las pestañas registradas en el catálogo; las rutas desconocidas muestran la página de no encontrado.
- componentes/estructura: cabecera, menú lateral y pestañas.
- componentes/organizacion: formularios de sedes, procesos y puestos.
- componentes/modulos: listados, detalle, formularios y configuración compartidos.
- contexto/demostracion.tsx: estado de interfaz de empresas, organización y usuarios, conectado a la persistencia local.
- contexto/modulos-demo.tsx: estado de interfaz de los registros de los demás módulos, conectado a la misma persistencia.
- datos-demo: datos ficticios iniciales de la estructura.
- modulos/definiciones.ts: tipos de campos y constructores sencillos.
- modulos/gestion-interna.ts y modulos/operaciones.ts: campos, estados y apartados de cada módulo.
- modulos/ampliaciones.ts: relaciones y pantallas de los flujos especializados.
- modulos/flujos.ts: reglas puras de recurrencias, riesgo, inventario y transiciones.
- componentes/modulos/vista-especial.tsx: selecciona bibliotecas, calendarios, matrices, portales y formularios especializados.
- app/globals.css: Tailwind CSS 4, tokens de marca y estilos reutilizables hechos con `@apply` (sin hojas CSS separadas).
- Los componentes usan clases semánticas `nero-*` y variables de color `--color-nero-*`. Estos nombres son identificadores internos de Tailwind y CSS.

Los componentes compartidos evitan copiar el mismo listado y formulario en decenas de archivos. Para cambiar los campos de una pestaña, empieza por su definición en modulos; para cambiar su comportamiento común, revisa componentes/modulos.

## Comprobaciones

    npm run build
    node scripts/comprobar-frontend.cjs
    node scripts/comprobar-frontend.cjs http://localhost:3000
    node scripts/comprobar-flujos.cjs
    node scripts/comprobar-organizacion.cjs

La comprobación del catálogo revisa sus referencias y duplicados. La variante con URL también comprueba que cada apartado devuelve contenido. No sustituye una revisión visual ni pruebas de seguridad.

La comprobación HTTP necesita el servidor encendido. `comprobar-flujos.cjs` no lo necesita: verifica recurrencias de fin de mes, mediciones por periodo, riesgo, condiciones de cierre, ciclos, revisión documental, versiones, existencias, copia de proyectos y separación de registros por empresa en el estado de demostración. Usa un arnés de estado para el proveedor; no sustituye pruebas de interacción en navegador ni de autorización real.

`comprobar-organizacion.cjs` ejercita el proveedor de Organización/Personas: alta y activación de una empresa nueva, creación de sus primeras sedes y procesos, jerarquías, puestos y permisos, invitación/asignación, edición de usuarios, protección del rol principal y cambio de contexto entre empresas. Incluye la regresión que impedía crear procesos nuevos cuando existían procesos raíz de otras sedes.

La revisión visual de este recorrido sigue pendiente. El acceso directo al navegador no estaba disponible y el intento de control de Windows fue detenido porque no pudo determinar la URL con suficiente confianza. No se hicieron más acciones en el navegador tras ese bloqueo.

## Supuestos y trabajo siguiente

- Una organización por empresa y un usuario interno vinculado a una empresa.
- Un puesto pertenece a una sede en esta primera versión.
- Roles generales y permisos por puesto son propuestas para validar con negocio.
- Se debe acordar el flujo real de revisión/aprobación documental, el alcance por sede y el acceso de terceros.
- Falta cerrar la equivalencia completa con las capturas: traducción integral, autorizaciones por carpeta/puesto, combinaciones de varios controles y métodos de activos, asignación multisede, importadores masivos específicos e informes PDF/Excel. El catálogo de pestañas no mide la terminación de esos flujos.
- Las preferencias que no se consumen todavía por un flujo son propuestas; no activan servicios externos. Algunas vistas de administración siguen usando el formulario compartido.
- La comprobación visual en escritorio/móvil queda pendiente: el puente del navegador no estuvo disponible durante esta ampliación. No se afirma haber probado todos los controles de las pantallas nuevas.
- Antes de usar datos reales: autenticación y permisos en servidor, persistencia, archivos privados, trazabilidad, copias de seguridad y pruebas de acceso.

## Acceso global y empresarial mediante API local

No instalar dependencias adicionales. Con las dependencias y `backend/.env` privados ya preparados, ejecutar en dos terminales PowerShell:

**Terminal 1 — backend** (usa `APP_DATABASE_URL` de `backend/.env`, rol `aytana_app`):

```powershell
cd C:\plataforma-nero\backend
$env:HOST = 'localhost'
$env:PORT = '4000'
$env:CORS_ORIGINS = 'http://localhost:3000'
npm run build
npm start
```

**Terminal 2 — frontend API**:

```powershell
cd C:\plataforma-nero
$env:NEXT_PUBLIC_AYTANA_MODE = 'api'
$env:NEXT_PUBLIC_AYTANA_API_URL = 'http://localhost:4000/api/v1'
npm run dev -- --hostname localhost --port 3000
```

Abrir `http://localhost:3000/login`. Introducir las credenciales únicamente en el formulario. Ambos servicios deben usar **localhost**: no mezclar con `127.0.0.1`. La API recibe cookies mediante `credentials: include`; los POST incluyen `X-AYTANA-CSRF: 1` y el navegador aporta Origin. No desactivar CORS/CSRF. No incluir variables PostgreSQL en el frontend.

Las variables `NEXT_PUBLIC_*` se fijan al compilar: reiniciar desarrollo o reconstruir al cambiar de modo. API sin URL válida, host incompatible o backend caído muestra error y nunca recurre a la demo. Cada carga recupera la sesión del servidor. Al navegar o volver a enfocar la ventana, las comprobaciones se espacian al menos 30 segundos. El buscador espera 400 ms después de escribir. Si se alcanza una cuota, la interfaz respeta Retry-After. Un 401 retira la sesión; un 403 informa denegación. Logout revoca la sesión en el servidor.

Listado, búsqueda, estado, paginación, ficha y alta utilizan la API. El alta persiste una empresa pendiente y su administrador pendiente, sin credencial, activación ni invitación automática. Los módulos operativos y la recuperación desde la interfaz siguen bloqueados en modo API. No se escriben sesiones reales en IndexedDB/localStorage.

### Invitación inicial en modo API

1. Desde la ficha de una empresa pendiente, el administrador global con `empresas.invitacion_inicial` puede solicitar emisión, reemplazo o revocación. El servidor vuelve a validar sesión, permiso y empresa.
2. Con la sesión cerrada, pulsar **Activar mi cuenta** desde el correo. Verificar la razón social y confirmar una contraseña de 15 a 256 caracteres. El enlace caduca a las 48 horas. Solo la aceptación válida consume la invitación y activa empresa, cuenta, persona y membresía en una transacción. Si se recarga la página antes de confirmar, volver a abrir el correo.
3. Iniciar sesión seleccionando Empresa. El panel `/empresa` muestra la razón social, el nombre y correo de la cuenta y el rol de la membresía activa. Al recargar, la API reconstruye la identidad desde la sesión. El cierre de sesión revoca la cookie en el servidor.

El menú y las tarjetas comparten el catálogo de 24 módulos. En modo API, una ruta operativa requiere una integración explícita en `contexto/acceso-api.tsx` y el permiso empresarial recibido del servidor. Organización tiene conectados Organizaciones, Sedes, Procesos, Departamentos y Activos en `/empresa/organizacion`. Cada operación se autoriza en Express bajo el contexto RLS de la membresía. Consulta los permisos y dependencias en [la matriz de administración](MATRIZ-PERMISOS-ADMINISTRACION.md). Las vistas de `/gestion`, sus indicadores y la persistencia IndexedDB quedan reservadas a la demo.

Sin adaptador de entrega autorizado, la API devuelve HTTP 503 para las operaciones de invitación y aceptación. Para capturar invitaciones de desarrollo, consultar [Mailpit en Windows](backend/README.md#mailpit-en-windows). La entrega en memoria está reservada a pruebas en `aytana_test`. Para comprobar el flujo desde la raíz:

```powershell
cd backend
npm run test:invitaciones
```

**Volver a demo**, con el servidor frontend detenido:

```powershell
cd C:\plataforma-nero
$env:NEXT_PUBLIC_AYTANA_MODE = 'demo'
Remove-Item Env:\NEXT_PUBLIC_AYTANA_API_URL -ErrorAction SilentlyContinue
npm run dev -- --hostname localhost --port 3000
```

La ausencia de `NEXT_PUBLIC_AYTANA_MODE` conserva demo como valor predeterminado, también para Vercel. Un valor diferente de `demo`/`api` bloquea la aplicación con un aviso. La demo conserva sus proveedores e IndexedDB y no necesita Express/PostgreSQL. Cambiar de modo no borra datos demo.

Prueba del contrato del cliente: `node --test scripts/comprobar-integracion-api.cjs` (fetch simulado, no sustituye navegador). Regresiones reales se ejecutan en `backend/` sobre `aytana_test`; nunca utilizar dev para escrituras automatizadas. Antes de considerar cerrada la integración, comprobar en Chromium login, recarga, ruta protegida, cookies, alta/409 en test, logout/401, desconexión y presentación responsive. El host Chromium no estuvo disponible durante esta implementación.
