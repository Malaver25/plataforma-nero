# Verificación de módulos 9–11

Fecha: 5 de diciembre de 2026. Rama nero. Sin commit ni push.

Ninguno de los tres módulos se declara terminado. Falta aceptación visual en escritorio/móvil. PARCIAL + pruebas significa implementación y cobertura focalizada, sin acreditar todos los campos ni todas las combinaciones.

| Apartado | Estado anterior | Cambios | Estado actual | Pruebas ejecutadas | Pendientes / límites |
|---|---|---|---|---|---|
| 9 · Planificación | PARCIAL | Permisos, fechas/horas, presentación y relaciones | PARCIAL + pruebas | Alta, fechas/horarios inválidos, archivo/restauración y dependencia de tipo | Recorrido visual y todos los campos |
| 9 · Resultados | PARCIAL | Resultado aprobado vinculado por periodo; adjuntos | PARCIAL + pruebas | Referencia inválida, informe/conclusiones y periodo aprobado | Vínculo de No conformidades y descargas visuales |
| 9 · Tipos | PARCIAL | Duplicados normalizados y dependencias | PARCIAL + pruebas | Alta, edición, eliminación, duplicado y tipo utilizado | Búsqueda/modal visual |
| 9 · Calendario y seguimiento | PARCIAL | Años, eventos derivados, búsqueda, paginación y avisos | PARCIAL + pruebas | Tres recurrencias; periodo realizado y aviso próximo/desactivado | Navegación/enlaces visuales |
| 9 · Configuración | PARCIAL | Defaults de responsable/frecuencia; anticipación/avisos | PARCIAL + pruebas | Preferencias aplicadas a plan y cálculo de aviso | Guardar/cancelar visual; sin avisos externos |
| 10 · Procesos disponibles | PARCIAL | Fechas, destinatario interno, permiso, búsqueda/estado/paginación | PARCIAL + pruebas | Excluye externos/fechas futuras; selección en JSX | Filtros visuales; sin publicación externa |
| 10 · Validaciones pendientes | PARCIAL | Tres etapas filtradas por validador y permiso | PARCIAL + pruebas | Tres etapas; rechaza actor distinto al usuario activo | Bandeja/botones visuales |
| 10 · Procesos | PARCIAL | Diseño, condiciones, tres validadores y edición | PARCIAL + pruebas | Alta con defaults; diseño inválido rechazado | Versionado de diseños históricos sin definir |
| 10 · Solicitudes | PARCIAL | Proceso y respuestas validados; edición según preferencia | PARCIAL + pruebas | Alta, respuesta editada, tres etapas, protección tras aprobación | Detalles/formulario visual |
| 10 · Packs | PARCIAL | Referencias válidas y únicas | PARCIAL + pruebas | Alta; referencia inexistente/repetida rechazada | Edición/eliminación visual |
| 10 · Categorías | PARCIAL | Duplicados, permisos y dependencias | PARCIAL + pruebas | Alta y bloqueo de eliminación por producto | CRUD visual completo |
| 10 · Inventario | FUNCIONAL | Stock derivado conservado; moneda en formulario | FUNCIONAL demo; visual pendiente | Alta, categoría, dependencia y saldo | Moneda es etiqueta; sin conversión de precios |
| 10 · Movimientos | FUNCIONAL | Conserva inmutabilidad y controles de saldo | FUNCIONAL demo; visual pendiente | Salida, exceso/negativo, impedir eliminar/archivar | Correcciones por movimiento inverso; visual pendiente |
| 10 · Completar proceso | NO VERIFICADO | Disponibilidad y campos; respuestas con identificadores | PARCIAL + pruebas | Controlador JSX: selección, campo, envío y solicitud | JSX simulado no acredita interacción visual |
| 10 · Configuración | PARCIAL | Defaults de validador/edición; moneda en inventario | PARCIAL + pruebas | Preferencias y aplicación a proceso nuevo | No cambia procesos anteriores ni convierte precios |
| 11 · Previsualizar canal | NO VERIFICADO | Anonimato, contacto, plazo y seguimiento público limitado | PARCIAL + pruebas | JSX: envío no anónimo y consulta sin datos internos | No es canal público; visual pendiente |
| 11 · Comunicaciones recibidas | PARCIAL | Responsable/plazo aplicados; contacto editable | PARCIAL + pruebas | Alta, respuesta pública, relación protegida, aislamiento | Anonimato y CRUD visual completo |
| 11 · Investigaciones | PARCIAL | Referencias, fechas, permisos y presentación | PARCIAL + pruebas | Alta, edición/cierre, referencia inválida, archivo/restauración | CRUD visual completo |
| 11 · Estadísticas | PARCIAL | Recuento por apartado/estado/búsqueda | PARCIAL + pruebas | Recuento filtrado y empresa vacía | Filtros visuales |
| 11 · Historial | PARCIAL | Actividad persistida, solo lectura | PARCIAL + pruebas | Eventos de creación/edición y recuperación | Borrar un registro elimina su historial: no es log de seguridad |
| 11 · Configuración | PARCIAL | Nombre, anonimato, responsable y plazo efectivos | PARCIAL + pruebas | Rechazo de anónimos/contacto inválido; plazo calculado | Nombre y formulario visuales |

## Arquitectura y componentes

- Reutilizados: EncabezadoApartado, IndicadoresApartado, BarraFiltros, TablaResponsiva, Paginacion, EstadoVacio, ResumenAdjuntos, useFormatoFechas, AccionesRegistro/ModalRegistro, CamposFormulario, ArchivosDemo y Disenador.
- modulos/gestion-verificada.ts centraliza permisos existentes, fechas/horas, calendario y estadísticas. modulos/formulario-digital.ts comparte diseño, disponibilidad, respuestas y validador de etapa. No almacenan estado.
- contexto/modulos-demo.tsx valida mutaciones; conserva ambos contextos e IndexedDB. Los defaults se aplican a nuevos registros. Cambiar configuración no modifica registros anteriores.
- datos-demo/gestion-verificada.ts complementa únicamente una nueva semilla Norte, mediante crearEstadoDemo. Costa y empresas nuevas conservan escenarios vacíos. No modifica instantáneas recuperadas ni regenera eliminaciones.
- Corrección compartida indispensable: confirmación de eliminación muestra las dependencias antes de ejecutar. Detalles de estos tres módulos conservan archivos y metadatos descargables.
- Sin backend, dependencias nuevas ni almacenes paralelos. Permisos locales no constituyen seguridad de producción.

## Evidencia automatizada

- scripts/comprobar-modulos-9-11.cjs: reglas del proveedor real con hooks simulados; además controladores reales de formulario digital y canal mediante JSX/FormData simulados. No sustituye una prueba de navegador.
- scripts/comprobar-flujos.cjs: regresiones compartidas de documentos, referencias, permisos, inventario y eliminación. Fixture actualizado con rol explícito para el administrador ficticio.
- scripts/comprobar-persistencia-demo.cjs: inicialización única, reapertura de conexiones, CRUD, archivos/versiones, empresas, referencias, migraciones, conflictos, cuota/rollback y restablecimiento; IndexedDB simulado por el script existente.
- scripts/comprobar-enlace-persistencia.cjs: hidratación y enlace React simulados, guardado ordenado, errores/reintento y confirmación del restablecimiento.
- Resultados de lint, TypeScript, build y diff al cierre en ESTADO-PROYECTO.md.

## Navegador y revisión manual pendiente

Una consulta de disponibilidad: ningún navegador accesible, error The browser access host is unavailable. No se ejecutaron recorridos en Chromium, cierre/reapertura real, descargas desde interfaz ni capturas.

Con npm run dev y datos ficticios en un perfil de prueba:
1. Auditorías: crear/editar/cancelar un plan, detalle/adjunto, bloqueo de eliminación del tipo, archivo/restauración y navegación del calendario.
2. Procesos: formulario con condiciones y obligatorios; envío, edición de borrador permitida/desactivada, tres validadores con su usuario asignado. Revisar fechas/destinatarios, filtros y stock antes/después de entradas/salidas.
3. Canal: nombre, anonimato y plazo; envío y consulta por código, investigación y respuesta pública sin exponer información interna.
4. Recargar/reabrir, descargar adjuntos incluso con nombres repetidos, cambiar empresa y revisar estados vacíos, filtros, paginación y cancelación. Probar escritorio/móvil y guardar solo una captura por módulo.

Límites: edición de respuestas históricas valida contra el diseño vigente; definir versionado del formulario requiere una tarea específica. El historial local no es una auditoría de seguridad. La moneda es una preferencia de presentación, no conversión ni historial de divisas.
