# Estado de AYTANA

Actualizado: 4 de diciembre de 2026. Base confirmada: `f2343fe`; cambios posteriores locales, sin commit ni despliegue.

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
- Aviso de almacenamiento demo, recuperación previa a montar las pantallas, estado de guardado, errores con bloqueo/reintento y restablecimiento confirmado de todas las empresas locales. localStorage se limita a preferencias no sensibles.

## Estándar y componentes compartidos

Aplicar las secciones 6, 7 y 14 de [AGENTS.md](AGENTS.md). `presentacion-compartida.tsx` reúne encabezados, indicadores, filtros, tablas/tarjetas, estados vacíos, paginación y adjuntos; `formato-fechas.ts` formatea fechas. Reutilizar acciones, modales, selectores, archivos y formularios documentales existentes. La adopción visual está limitada al piloto; no autoriza rediseñar los demás módulos.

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

Con Chromium disponible, comprobar el almacenamiento real en el mismo origen y perfil: crear/editar/eliminar y archivar registros, recargar, cerrar y reabrir el navegador, recuperar/descargar adjuntos y versiones, cambiar empresa, verificar ausencia de duplicados, cancelar/confirmar restablecimiento y probar conflictos entre dos pestañas. Revisar los avisos y el diálogo en escritorio/móvil. El resultado esperado ahora es conservar los datos guardados; recargar no restablece la demo. Después, abordar los avisos de dependencias y una tarea frontend de la auditoría con alcance explícito.
