# AYTANA — Project Agent Instructions

## 1. Project context

- Project: AYTANA, enterprise management platform with 24 modules.
- Stack: Next.js, React, TypeScript and Tailwind CSS.
- Package manager: npm.
- Current development phase: complete and validate the frontend in demo mode.
- Future development phase: backend, API and database integration.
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

## 9. Current frontend phase

- Do not implement backend services, APIs or database connections unless explicitly requested.
- Conservar la persistencia local demo mediante `almacenamiento/` y el enlace a los contextos existentes. IndexedDB guarda datos estructurados y adjuntos; localStorage se limita a preferencias no sensibles.
- Inicializar semillas solo si no existe una instantánea local; nunca regenerar registros eliminados al recargar. Restablecer únicamente con confirmación y alcance explícito de todas las empresas locales.
- Mantener versionado, migraciones, transacciones atómicas, control de revisiones entre pestañas y avisos visibles ante fallos de capacidad o acceso. No declarar guardado antes de confirmar la transacción.
- Maintain consistency between related modules.
- Validate required fields and references.
- Prevent invalid records and unintended duplicates.
- Preserve relationships between users, companies, sites, processes and positions.
- Respect the active company context.
- Do not introduce additional persistence mechanisms without authorization.
- Do not claim that demo authentication or authorization provides production-level security.
- Do not claim that temporary demo data is permanently stored.

These restrictions remain active until the project owner explicitly starts the backend development phase.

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
- Mantener relaciones, permisos, aislamiento y funcionalidades existentes. No inventar reglas de negocio ni introducir backend o base de datos en esta fase.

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

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

### Alcance local autorizado para AYTANA

- Consultar `.codex/skills/graphify/SKILL.md`; para este proyecto usar exclusivamente `.tools/graphify/venv/Scripts/python.exe .codex/graphify/local.py query "símbolo o pregunta"` antes de exploraciones extensas. `path "A" "B"` y `explain "símbolo"` usan el mismo ejecutor.
- La actualización indicada arriba se ejecuta aquí con `local.py update`: reconstrucción AST del código permitido, sin LLM ni servicios. Revisar una reducción antes de aceptar `--force`. No ejecutar instaladores globales, hooks, ingestión de documentos, autoactualización de skills ni extracción semántica.
- El ejecutor usa solo código versionado de las carpetas permitidas; los archivos nuevos sin seguimiento no aparecen. Revisar alcance y frescura en `graphify-out/manifest.json`. No añadir archivos al índice Git solo para satisfacer al grafo.
- Usar nombres encontrados en el grafo para consultas focalizadas y después comprobar las líneas pertinentes del código. El código fuente sigue siendo la fuente de verdad; ampliar búsquedas dirigidas cuando falte información o el grafo esté desactualizado.
- `AGENTS.md` y `ESTADO-PROYECTO.md` siguen siendo documentos de continuidad, no entradas del grafo. Instalación, mantenimiento, exclusiones y limitaciones: sección Graphify de `ESTADO-PROYECTO.md`.
