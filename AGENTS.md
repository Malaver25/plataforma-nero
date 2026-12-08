# AYTANA — Project Agent Instructions

## 1. Project context

- Project: AYTANA, enterprise management platform with 24 modules.
- Stack: Next.js, React, TypeScript and Tailwind CSS.
- Package manager: npm.
- Current development phase: frontend demo plus authorized implementation of the relational core in `backend/` (PostgreSQL, Prisma, TypeScript).
- Express endpoints and frontend integration require their subsequent tasks; preserve IndexedDB and existing demo contexts.
- Active development branch: `nero`.
- Al iniciar cada sesión, consultar `ESTADO-PROYECTO.md`; al finalizar cada tarea de desarrollo, actualizarlo con avances, validaciones, limitaciones y la siguiente tarea concreta.
- Preserve existing routes, module structure and data relationships.
- Preserve internal identifiers, including `nero-*` and existing CSS variables, unless explicitly requested otherwise.

## 2. Development priorities

Follow these priorities in order:

1. Functional correctness.
2. Security and data integrity.
3. Maintainability and component reuse.
4. Consistent user experience.
5. Performance and resource efficiency.

Never sacrifice correctness or necessary verification to reduce execution time or token usage.

## 3. Token and context efficiency

- Inspect only files relevant to the current task and its dependencies.
- Use targeted searches with `rg`, `git grep` or equivalent tools.
- Avoid repeatedly scanning the entire repository.
- Exclude dependencies, generated files, build output and lockfiles unless relevant.
- Read only the necessary sections of documentation.
- Reuse information already collected during the current task.
- Avoid unnecessary tool calls and repeated command executions.
- Limit command output to relevant information.
- Prefer targeted edits instead of rewriting entire files.
- Avoid unrelated refactoring and unnecessary abstractions.
- Do not repeat successful tests unless subsequent changes invalidate their results.
- Keep progress updates and final responses concise.
- For cross-module tasks, identify shared implementations before modifying individual modules.

## 4. Development workflow

- Check `git status --short` before modifying files.
- Inspect the existing implementation before creating new functionality.
- Identify affected files, dependencies and reusable components.
- Execute simple tasks directly.
- Organize complex tasks into logical implementation steps.
- Complete requested functionality without unnecessary interruptions.
- Ask for clarification only when a decision materially affects architecture, business logic, security or data integrity.
- Preserve unrelated user changes.
- Do not modify completed modules unless required by the current task.
- Fix root causes instead of applying temporary patches.
- Do not expand the requested scope unnecessarily.

## 5. Architecture and code quality

- Follow existing project conventions and folder structure.
- Reuse existing components, utilities, hooks and data management mechanisms.
- Avoid duplicated code.
- Use properly typed TypeScript.
- Avoid unnecessary `any`, unsafe type assertions and suppressed errors.
- Separate business logic from presentation when practical.
- Use Server Components when appropriate.
- Use Client Components when client-side interaction or demo persistence requires them.
- Avoid unnecessary dependencies.
- Do not upgrade packages or modify framework configuration without justification.
- Remove obsolete code only when its replacement is verified and no dependencies remain.
- Never hide errors to make lint or build pass.
- Preserve compatibility with existing functionality.

## 6. UI and UX standards

- Preserve AYTANA's existing visual identity.
- Use Tailwind CSS and existing design tokens.
- Maintain consistent typography, spacing, borders, colors and iconography.
- Reuse existing buttons, inputs, cards, tables and modals.
- Maintain responsive layouts for desktop and mobile.
- Include accessible labels, keyboard navigation and focus states.
- Provide appropriate empty, loading, success and error states.
- Keep all user-facing text in Spanish.
- Do not create decorative buttons without working functionality.
- Preserve existing functional filters, search, sorting and pagination.
- Do not redesign unrelated interfaces without explicit instructions.

## 7. Tables and CRUD standards

All editable record-management tables must include an `Acciones` column at the far right, when applicable.

Use the existing shared component:

`componentes/modulos/acciones-registro.tsx`

Do not create alternative implementations without justification.

Use consistent action buttons:

- Details: eye icon, neutral color.
- Edit: pencil icon, blue color.
- Delete: trash icon, red color.

All action buttons must include accessible labels and tooltips.

### Details

- Display the selected record in a read-only modal or detail view.
- Include all relevant information.
- Include associated files and history when applicable and authorized.
- Provide a clear close action.

### Edit

- Reuse existing forms.
- Load current record values automatically.
- Preserve existing validation rules.
- Allow saving and cancellation.
- Refresh affected views after saving.

### Delete

- Require explicit confirmation.
- Identify the selected record by name or identifier.
- Allow cancellation without modifying data.
- Validate dependent records before deletion.
- Protect critical records and the initial administrator.
- Respect permissions and active company boundaries.
- Prevent unintended cascading deletions.
- Refresh affected views after successful deletion.

### Table behavior

- Display stored values as read-only text by default.
- Perform modifications through dedicated forms.
- Avoid unnecessary inline inputs and dropdowns.
- Preserve interactive controls required by specific business workflows.
- Use consistent status badges.
- Preserve responsive table behavior.
- Do not add editing or deletion to immutable records, audit logs, informational tables or calculated results.
- Respect existing record states and business rules.

## 8. Module navigation

- Preserve existing functional routes.
- Avoid duplicated navigation entries.
- Configuration must remain the last submenu of each module.
- Assets belong to the Organization module.
- Risk levels remain informational unless explicitly requested otherwise.
- Preserve consolidated navigation and internal tabs.
- Do not reorganize unrelated modules.

## 9. Frontend demo and authorized backend phase

- Do not implement backend services, APIs or database connections unless explicitly requested.
- Conservar la persistencia local demo mediante `almacenamiento/` y el enlace a los contextos existentes. IndexedDB guarda datos estructurados y adjuntos; localStorage se limita a preferencias no sensibles.
- Inicializar semillas solo si no existe una instantánea local; nunca regenerar registros eliminados al recargar. Restablecer únicamente la empresa activa con confirmación y revisión vigente, conservando identidad, estructura compartida y otras empresas. Bloquear sin borrar si las relaciones no permiten restaurar la semilla.
- Mantener versionado, migraciones, transacciones atómicas, control de revisiones entre pestañas y avisos visibles ante fallos de capacidad o acceso. No declarar guardado antes de confirmar la transacción.
- Maintain consistency between related modules.
- Validate required fields and references.
- Prevent invalid records and unintended duplicates.
- Preserve relationships between users, companies, sites, processes and positions.
- Respect the active company context.
- Do not introduce additional persistence mechanisms without authorization.
- Do not claim that demo authentication or authorization provides production-level security.
- Do not claim that temporary demo data is permanently stored.

The owner has authorized backend infrastructure, schema, local development migrations and Express health/readiness plus login, logout and current-session endpoints. Frontend login integration, password recovery, invitations, module CRUD, remote production databases and automatic demo imports remain outside this phase. Other restrictions remain active.

## 10. Security

- Never expose credentials, secrets, tokens or sensitive environment variables.
- La persistencia de desarrollo admite exclusivamente datos y archivos ficticios. No almacenar contraseñas, credenciales, tokens ni información personal o empresarial real. El aislamiento local no proporciona seguridad de producción.
- Do not introduce hardcoded production credentials.
- Respect existing company isolation and permission rules.
- Validate user input.
- Avoid unsafe HTML rendering.
- Do not disable security controls to resolve development issues.
- Do not send project data to external services without authorization.
- Report security vulnerabilities discovered during implementation.
- Treat frontend permission checks as UI restrictions, not production security boundaries.

## 11. Testing and verification

Select verification according to the scope and risk of the change.

For small changes:

- Review the modified code and diff.
- Run relevant targeted tests or lint checks.

For module-level, architectural or cross-module changes:

- Run `npm run lint`.
- Run `npm run build`.
- Run `git diff --check`.
- Execute relevant existing automated test suites.
- Verify affected workflows in Chromium when available.

For CRUD changes, verify applicable operations:

- Creation.
- Details.
- Editing.
- Deletion.
- Cancellation.
- Field validation.
- Dependency validation.
- Permissions.
- Company isolation.
- Demo persistence.
- Responsive behavior.

For bug fixes, reproduce the original issue when practical and verify that the fix prevents its recurrence.

Never claim that tests passed unless they were actually executed.

Report pre-existing warnings separately from newly introduced issues.

If verification cannot be completed, explain the limitation.

## 12. Git rules

- Preserve existing user changes.
- Keep modifications scoped to the requested task.
- Never use destructive Git commands without explicit authorization.
- Do not switch branches, commit, push or merge unless requested.
- Review the final diff before completing the task.
- Suggest a descriptive commit message using Conventional Commits.
- Follow the repository's existing commit language and naming conventions.

## 13. Completion report

Always respond in Spanish.

Keep the final report concise and include:

- Changes implemented.
- Main files modified.
- Tests executed and their results.
- Existing warnings, pending issues or limitations.
- Suggested commit message when applicable.

Do not repeat the entire implementation.

Do not claim that a module or functionality is complete without sufficient verification.

If no code changes were requested, provide analysis or recommendations without modifying files.

## 14. Estándar obligatorio visual y funcional de AYTANA

- Mantener identidad visual, colores corporativos y tipografía.
- Encabezado con título y descripción breve; acción principal amarilla arriba a la derecha cuando corresponda.
- Indicadores superiores dinámicos y relevantes, sin métricas ni gráficos para rellenar espacio.
- Barra con búsqueda, filtros y exportación cuando corresponda.
- Tablas con encabezados claros, recuentos, paginación y Acciones con iconos, tooltips, Detalles, Editar y Eliminar según permisos y reglas.
- Formularios compactos en columnas cuando el espacio lo permita; modales responsivos con desplazamiento interno y botones accesibles.
- Estados vacíos con icono, explicación y acción útil cuando corresponda.
- Evitar espacios excesivos, textos repetidos y controles decorativos; Configuración siempre al final.
- Reutilizar componentes, parametrizar formularios/listados similares y evitar duplicaciones y almacenes paralelos.
- Mantener relaciones, permisos, aislamiento y funcionalidades existentes. No inventar reglas de negocio. El núcleo de backend/base de datos está autorizado únicamente con el alcance de la sección 9.

### Aceptación del estándar

- HTTP 200 no acredita funcionalidad; compilación correcta no acredita presentación visual.
- Una pantalla informativa no constituye CRUD terminado.
- Probar formularios y acciones con datos ficticios, con registros y sin registros.
- Verificar escritorio, móvil y relaciones con otros módulos.
- Registrar pendientes y operaciones no verificadas.
- No declarar terminado un módulo con requisitos obligatorios pendientes.


### Reglas de legibilidad y controles compartidos

- Usar la clase de contenedor de tablas en un contenedor; definir anchos legibles, ajuste de texto y desplazamiento local. Evitar superposición y filas infladas por detalles anidados.
- Mostrar el número de adjuntos en los listados y conservar todos los archivos, sus metadatos y descargas en Detalles, incluidos archivos con nombres repetidos.
- Presentar fechas civiles como dd/MM/yyyy sin desplazarlas por zona horaria. Mostrar instantes con hora local del navegador después de la hidratación, conservando los valores almacenados y cálculos.
- Reutilizar selectores con búsqueda en presentación compacta cuando corresponda, con acceso por teclado y posibilidad de quitar la selección.
- Mantener visibles y accesibles las pestañas, incluida la activa y Configuración. Usar varias filas o desplazamiento controlado según el espacio.
- En móvil usar tarjetas o tablas desplazables con acciones alcanzables. Evitar comprimir columnas para forzar su encaje.
- Mostrar las asignaciones existentes directamente y distinguir su estado del estado de actividad o habilitación del recurso.
- Corregir singular/plural en recuentos y mantener títulos, filtros y botones consistentes.
- Cuando la validación vigente confirme dependencias, deshabilitar la confirmación definitiva de eliminación y explicar el motivo. Reutilizar la misma validación al ejecutar la operación.


### Componentes reutilizables del piloto

- Reutilizar componentes/modulos/presentacion-compartida.tsx para EncabezadoApartado, IndicadoresApartado, BarraFiltros, TablaResponsiva, TarjetaRegistro, EstadoVacio y Paginacion.
- Paginacion y paginaVisible comparten límites; la vista usa la página normalizada para cortar los registros.
- Usar useFormatoFechas de componentes/modulos/formato-fechas.ts para fechas locales con hidratación estable.
- Usar ResumenAdjuntos para recuentos y datosAdjuntos junto con DetalleDatos para conservar metadatos y descargas.
- Conservar SelectorBuscable (compacto cuando corresponda), FiltrosDocumentales, ArchivosDemo, AccionesRegistro y ModalRegistro como implementaciones únicas de sus controles.
- Los componentes de presentación reciben datos y callbacks. Los permisos, validaciones y relaciones pertenecen a la vista y al contexto existentes.
- En la navegación del piloto, distribuir los seis apartados en una fila de escritorio con ajuste del texto dentro de cada pestaña; usar columnas adaptables en tamaños menores.
- La adopción en otros módulos requiere una tarea explícita; la existencia de componentes compartidos no autoriza su rediseño global.

## 15. Estándares obligatorios para la fase backend

Estos criterios rigen cada implementación backend autorizada. Su incorporación no autoriza por sí sola implementar mecanismos pendientes, instalar dependencias ni reorganizar archivos existentes.

### Arquitectura y contratos

- Mantener un monolito modular en `backend/`, organizado por dominios funcionales y dentro del repositorio actual, sin reorganizar el frontend.
- Separar rutas, controladores, servicios, repositorios y validaciones cuando corresponda: rutas para registrar endpoints; controladores para adaptar HTTP; servicios para casos de uso, autorización y transacciones; repositorios para acceso a datos. Evitar lógica empresarial en rutas y controladores, sin imponer capas vacías a operaciones simples.
- Usar TypeScript estricto, tipos explícitos en límites y código reutilizable. Evitar archivos monolíticos, duplicación, dependencias innecesarias y sobreingeniería; extraer implementaciones compartidas solo cuando exista una necesidad concreta.
- Centralizar validaciones de entrada y configuración mediante esquemas Zod reutilizables por dominio. Validar parámetros, consultas y cuerpos en los límites; mantener también las invariantes empresariales en servicios y las restricciones de integridad en PostgreSQL.
- Gestionar errores mediante un mecanismo centralizado y contratos consistentes de respuesta API, con códigos HTTP apropiados. No devolver errores internos de Prisma/PostgreSQL, trazas ni secretos al cliente.
- Documentar cada endpoint mediante OpenAPI conforme se implemente, incluyendo entradas, respuestas, errores y requisitos de autenticación/autorización. No documentar endpoints pendientes como disponibles.

### Autenticación, autorización y aislamiento

- Centralizar autenticación y autorización con denegación por defecto. Verificar permisos en el servidor para cada operación; las restricciones visuales del frontend no sustituyen estos controles.
- Obtener la identidad y la empresa autorizada desde la sesión revocable del servidor y su membresía vigente. No confiar en cuenta, rol, permisos o empresa enviados por el cliente; cualquier identificador solicitado debe contrastarse con ese contexto autorizado.
- Mantener separados los roles globales y empresariales. El administrador global no obtiene acceso implícito a datos internos empresariales; los flujos globales requieren autorización explícita y no un bypass empresarial genérico.
- Aplicar aislamiento multiempresa en todas las operaciones, consultas, relaciones, exportaciones y descargas de archivos. Comprobar tanto el recurso principal como sus referencias y evidencias, sin confiar únicamente en que un UUID sea difícil de adivinar.
- Usar Prisma con contexto empresarial explícito en servicios y repositorios, filtros empresariales, restricciones referenciales compuestas y RLS como defensa adicional. Establecer el contexto RLS mediante SET LOCAL dentro de la misma transacción/conexión que realiza las consultas; evitar que el contexto se filtre entre conexiones reutilizadas.
- La conexión de aplicación debe tener privilegios mínimos, sin propiedad de tablas, superusuario ni BYPASSRLS, y mantenerse separada del rol migrador. RLS no sustituye la autorización del servidor ni valida por sí sola la identidad de quien establece el contexto.
- Incorporar pruebas automatizadas de accesos cruzados entre empresas: lecturas, escrituras, referencias, exportaciones y descargas según se implementen; probar ausencia de sesión/contexto, permisos insuficientes y reutilización de conexiones. Verificar RLS en PostgreSQL real con el rol de aplicación, no acreditar aislamiento usando superusuario.

### Operación y evolución

- Emitir logs estructurados con correlación de solicitudes, resultado y contexto mínimo necesario. Excluir contraseñas, tokens, cookies, cabeceras de autorización, cadenas de conexión y demás información sensible; no registrar indiscriminadamente cuerpos, archivos ni errores de dependencias.
- Mantener migraciones versionadas, revisar restricciones, índices y SQL complementario, y probarlas en bases de desarrollo/prueba antes de avanzar. No editar migraciones ya aplicadas para ocultar diferencias; corregir mediante una nueva migración cuando corresponda, sin restablecer ni borrar datos automáticamente.
- Revisar necesidad, compatibilidad, versiones fijadas y vulnerabilidades de dependencias al incorporarlas o actualizarlas. Evitar actualizaciones masivas o instalaciones ajenas a la tarea.
- Preparar progresivamente CI con validación de tipos, lint, pruebas focalizadas y comprobaciones de migraciones/aislamiento. Preparar backups y pruebas reales de restauración antes de manejar datos reales; registrar resultados y limitaciones, sin inventar políticas de retención ni objetivos de recuperación aún no confirmados.
- Conservar las reglas de Graphify y su alcance autorizado. La evolución del backend no autoriza ampliar automáticamente sus rutas indexadas ni reinstalar herramientas.

### Planificación

- El plazo de entrega está pendiente de confirmación; no tratar estimaciones históricas como compromisos vigentes.
- Integrar los módulos progresivamente por dominios y dependencias, priorizando calidad, seguridad y funcionalidad. Validar cada incremento antes de ampliar el alcance; no sacrificar verificaciones necesarias para cumplir una fecha no confirmada.
- Registrar avances, resultados reales, decisiones pendientes y la siguiente tarea concreta en ESTADO-PROYECTO.md. Distinguir estándares definidos, mecanismos implementados y mecanismos efectivamente verificados.

## Graphify: uso local autorizado

- Única vía autorizada: `.tools/graphify/venv/Scripts/python.exe .codex/graphify/local.py`, desde la raíz, con `query`, `path`, `explain` o `update`. Consultar `.codex/skills/graphify/SKILL.md` para el procedimiento. No invocar el CLI global ni las APIs del paquete directamente.
- Consultar el grafo para explorar arquitectura, dependencias o varios módulos. Para cambios pequeños o archivos conocidos, usar directamente lecturas y búsquedas focalizadas; no exigir una consulta previa.
- Antes de confiar en resultados, comparar los SHA-256 actuales con `graphify-out/manifest.json` y detectar archivos indexables añadidos o eliminados. HEAD y las fechas no acreditan frescura. Reutilizar la comprobación mientras no cambien las fuentes.
- No cargar `graph.json` completo en el contexto del agente ni generar/cargar reportes extensos o wiki. Usar consultas focalizadas; el código fuente sigue siendo la fuente de verdad.
- Si falta el grafo/manifiesto, está desactualizado o falla una consulta, continuar con búsquedas focalizadas y declarar la limitación. No reinstalar ni regenerar automáticamente para desbloquear la exploración.
- Ejecutar `update` una sola vez al finalizar cambios relevantes en código indexado. No actualizar por documentación, configuración de herramientas o cada consulta. Revisar una reducción antes de aceptar `update --force`; si falla, informar sin bucles de reconstrucción.
- Conservar la lista permitida y restricciones del ejecutor, las exclusiones de Git y el entorno aislado. Los archivos sin seguimiento quedan fuera; no incorporarlos al índice solo para el grafo. No crear `.graphifyignore`: el ejecutor no lo utiliza.
- Sin hooks, instalaciones/actualizaciones automáticas, extracción semántica, conexiones externas, claves API, MCP, servidores ni operaciones distintas de las cuatro autorizadas. Las referencias genéricas del proveedor no amplían este alcance.
- `AGENTS.md` y `ESTADO-PROYECTO.md` se consultan directamente, no se indexan. Mantenimiento y límites: sección Graphify de `ESTADO-PROYECTO.md`. No afirmar ahorros de tokens sin medirlos.
