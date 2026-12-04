# Componentes para Gestión de contratistas

## Persistencia local demo — 4 de diciembre de 2026

Los contextos existentes se recuperan y guardan en IndexedDB, incluidos adjuntos, versiones y estructura de las empresas. Las semillas se crean solo en la primera inicialización o al confirmar «Restablecer datos de demostración»; recargar ya no reinicia la demo. Fechas relativas permanecen ancladas a esa inicialización. Véase [arquitectura, errores y migraciones](../../almacenamiento/README.md). Las referencias a persistencia exclusivamente en memoria en los avances históricos de este documento corresponden a la fase anterior.

## Escenario integrado de demostración — 4 de diciembre de 2026

`datos-demo/contratistas.ts` genera registros relacionados en el contexto demo existente, exclusivamente para Norte: 3 proyectos, 10 trabajadores (incluidas las tres personas existentes), 3 conductores, 4 vehículos/maquinarias y 4 equipos/herramientas. Incluye clínica, IPERC/plan/PETS, los seis tipos laborales implementados, los cuatro documentos de conductores, nueve de vehículos y dos de equipos; no llena los formularios pendientes. Comunicación dispone de un informativo y cuatro respuestas con estados precargados.

Todos los archivos son TXT ficticios descargables. Aprobados y observados son ejemplos identificados, no evaluaciones ejecutadas por el sistema. Fechas relativas a la inicialización incluyen vigentes, vencidos y próximos a vencer. No se modifica la habilitación ni se añaden autorizaciones. Los indicadores consultan los mismos registros.

El tercer proyecto carece de asignaciones/documentos y la décima ficha está inactiva y sin documentos. Costa y empresas nuevas conservan escenarios vacíos. Los cambios sobreviven a la navegación y a la recarga mediante IndexedDB. El piloto histórico descrito abajo utilizó datos aislados; esta incorporación es posterior. Continuidad y validación actual: [ESTADO-PROYECTO.md](../../ESTADO-PROYECTO.md).

Frontend progresivo: Proyectos, Documentación de trabajadores, Clínica (Certificación DIGESA), Conductores, Vehículos/maquinarias y Equipos/herramientas tienen flujos demo. Los apartados sin especificación conservan pantallas informativas o listados sin formulario, según corresponda.

- `pantalla-modulo.tsx`: listado, filtros, paginación y formulario `FormularioRegistro` exportado. Usa `guardar` del contexto demo; no crear un almacén adicional.
- `campos-formulario.tsx`: campos y referencias del catálogo. `leerValores` conserva el formato múltiple separado por `|`.
- `selector-buscable.tsx`: selección individual/múltiple, búsqueda, retirada y validación de selección obligatoria. Entregar opciones autorizadas de la empresa activa; montar con `key={empresaActual}` y limpiar la selección al cambiar de empresa. Revalidar referencias al guardar con el contexto existente. La búsqueda no elimina la selección.
- `archivos-demo.tsx`: carga y retirada de archivos, hasta cinco de 10 MB; reutilizado en el formulario actual. Conserva objetos `File` en memoria, sin servidor ni almacenamiento nuevo. `DetalleDatos` permite descargarlos y libera sus URL temporales.
- `documentacion-compartida.tsx`: campos de vigencia, filtros controlados e indicadores independientes. El consumidor aplica los filtros a sus registros autorizados y pasa las opciones reales de evaluación; no se inventa un catálogo de aprobaciones.
- `vigencia-documental.ts`: cálculo en meses naturales, ajuste de fin de mes y fecha final inclusiva. Es una convención explícita del componente, pendiente de confirmar para cada formulario futuro. No cambia los documentos anteriores. Validar el resultado antes de guardar.
- `acciones-registro.tsx`: reutilizar `AccionesModulo` para permisos, detalle, edición y eliminación con confirmación y dependencias. `AccionesRegistro` y `DetalleDatos` para vistas especializadas, pasando solamente acciones autorizadas.
- `formulario-documento-contratista.tsx`: flujo documental compartido por Conductores y Vehículos: vigencia, evidencias, pago opcional, recuperación al editar, Guardar/Cancelar y errores. Recibe los controles y valores específicos; no agrega un almacén ni reglas ajenas al módulo.

La evaluación se guarda separada de inicio, duración y fin; la vigencia se calcula con `estadoVigencia`. Una aprobación no convierte un documento vencido en vigente. `useFechaActual` mantiene vacío el reloj del primer render de servidor/cliente.

## Proyectos de contratistas implementado

- Rutas existentes de proyectos, trabajadores, IPERC, plan de emergencia y PETS. Configuración permanece al final.
- Creación y edición mediante `FormularioRegistro`; código único por empresa, fechas, contratista como denominación y descripción. No se crea un catálogo paralelo de contratistas.
- Responsable SST en modal: responsable, teléfono y correo; guardar y cancelar.
- Asignaciones mediante `SelectorBuscable`, ampliado con columnas opcionales y selección de todos los resultados / deselección total. El borrador no modifica registros hasta guardar.
- Resumen con 26 columnas, búsqueda y paginación, desplazamiento horizontal. La asignación no implica habilitación.
- Consolidado CSV de demostración, proyecto de solo lectura, selección de asignados, fecha y actividad; protección frente a fórmulas CSV. Reutiliza `descargar` y libera la URL temporal.
- Evidencia, procedimiento adicional IPERC y observaciones. Persistencia de archivos en memoria, código y fecha de registro, estado pendiente de evaluación y fecha de evaluación vacía. Descargas desde detalles. No hay aprobación automática. Para corregir se registra un nuevo envío; no se sobrescribe el anterior.
- `ModalRegistro` extrae el diálogo existente de acciones, reutilizado para los formularios nuevos; conserva las acciones anteriores.
- Validación en el contexto demo: permisos de edición, referencias de empresa, documentos requeridos y bloqueo de eliminación por dependencias.



### Piloto visual de Proyectos de contratistas — 3 de diciembre de 2026

Aplicado únicamente a las cinco vistas operativas. Tabla general de proyectos con búsqueda por código/título, filtro de estado, acciones compartidas y paginación. Indicadores de totales, en curso, finalizados y personas asignadas distintas (sin porcentajes ficticios). Encabezados y acciones superiores; selector explícito en asignaciones/documentos; formularios existentes reutilizados en ModalRegistro. Documentación con recuento, paginación, búsqueda, estados, archivos e historial/versiones en detalles. Tablas desplazables con ancho mínimo para evitar columnas comprimidas en móvil.

Evidencia ejecutada en Chromium aislado, con datos ficticios en memoria y cierre del contexto al terminar: alta y edición de proyecto, edición SST, asignación, resumen, descarga CSV, búsqueda con/sin coincidencias, alta IPERC/plan/PETS con archivos ficticios, detalles documentales, apertura/cancelación de modales y capturas de las cinco vistas en escritorio/móvil. Capturas en evidencias/piloto-proyectos. Los estados sin proyecto seleccionado y sin documentos también están capturados. No se incorporaron semillas permanentes al catálogo.

comprobar-proyectos-contratistas.cjs pasó (relaciones, duplicados, evidencias, fechas, permisos, aislamiento, dependencias y CSV). ESLint sin errores y con dos avisos previos en detalle-operativo.tsx/seguimiento.tsx. TypeScript independiente y build correctos. git diff --check correcto.

Cierre interactivo del piloto verificado en Chromium: descarga individual de evidencias IPERC, plan de emergencia y PETS; filtro Pendiente de evaluación; filtro Vigente sin resultados para documentos sin fechas; restauración del filtro; cancelación y eliminación de los tres documentos; bloqueo de eliminación del proyecto con documentos asociados y eliminación posterior al retirar dependencias. Se usaron registros ficticios temporales en un contexto aislado. No hay estados aprobados disponibles mediante este flujo para probar combinaciones adicionales. La documentación del proyecto no tiene vigencias definidas y conserva el filtro compartido existente. El flujo de corrección documental sigue siendo un nuevo envío; la edición de documentos evaluados no se ha inventado. Configuración propia, habilitación efectiva, fotocheck y sanciones siguen pendientes. El piloto no acredita finalización integral del módulo.



### Correcciones de legibilidad del piloto — 3 de diciembre de 2026

Se corrigen exclusivamente las vistas de Proyectos de contratistas. Tablas documentales con columnas legibles, observaciones resumidas y recuento de adjuntos; tarjetas documentales en móvil. Detalles conserva el texto completo, archivos (incluso nombres repetidos), metadatos, historial y versiones. Fechas civiles dd/MM/yyyy; instantes con hora local del navegador después de hidratar. Los valores originales y las vigencias permanecen en el contexto.

SelectorBuscable incorpora una presentación compacta opcional con búsqueda, teclado y retirada de selección. Trabajadores asignados muestra directamente identificación disponible, nombre, puesto, asignación y actividad; mantiene resumen, modificación y consolidado. Las pestañas del piloto se distribuyen en filas, sin cortes y con Configuración accesible. Se corrigen títulos, filtros y plurales.

La validación existente de eliminación se expone como motivoNoEliminar en el contexto, se reutiliza antes de confirmar y vuelve a ejecutarse al eliminar. AccionesRegistro admite el motivo de bloqueo opcional. Esta presentación se consume solo en el piloto. No se agregaron condiciones de negocio ni estados de aprobación.

Verificado en Chromium con datos ficticios aislados: búsqueda y cierre del selector, tabla de asignados, fechas legibles, plural de una asignación, recuento de tres archivos (dos con el mismo nombre) y descarga de los tres, filas compactas, tarjetas móviles, ausencia de desbordamiento de página, acciones accesibles, navegación a Configuración y confirmación deshabilitada por dependencia. Las capturas anteriores se conservan; las cuatro nuevas están en evidencias/piloto-proyectos/correcciones (01-proyectos-escritorio.png, 02-trabajadores-escritorio.png, 03-iperc-escritorio.png, 04-iperc-movil.png).

Pruebas de proyectos y regresión de flujos correctas tras extraer la validación compartida. Lint, compilación y TypeScript del build correctos, con los dos avisos de ESLint previos. Sin nuevas reglas de acceso, evaluación o Configuración. Los pendientes funcionales anteriores siguen documentados.



### Centralización de presentación del piloto — 3 de diciembre de 2026

La navegación de Proyectos de contratistas distribuye sus seis apartados en seis columnas en escritorio; Configuración comparte la fila. En tamaños menores usa dos/tres columnas con etiquetas completas. El cambio se limita al piloto.

| Patrón | Implementación reutilizada o centralizada |
|---|---|
| Encabezados e indicadores | EncabezadoApartado e IndicadoresApartado en presentacion-compartida.tsx |
| Filtros | BarraFiltros en presentacion-compartida.tsx; FiltrosDocumentales conserva controles y semántica existentes |
| Tablas y tarjetas móviles | TablaResponsiva y TarjetaRegistro en presentacion-compartida.tsx; columnas y datos siguen definidos por el módulo |
| Estados vacíos y paginación | EstadoVacio, Paginacion y paginaVisible en presentacion-compartida.tsx |
| Fechas | useFormatoFechas y fechaVisible en formato-fechas.ts; se conserva la distinción entre fecha civil e instante local |
| Adjuntos | ResumenAdjuntos y datosAdjuntos en presentacion-compartida.tsx; DetalleDatos mantiene las descargas de File |
| Selectores, acciones y formularios | SelectorBuscable compacto, AccionesRegistro, ModalRegistro, ArchivosDemo y FormularioRegistro existentes |

Las cinco vistas operativas consumen estos patrones según su función. Se extrajeron elementos visuales y formato; los cálculos de indicadores, filtros de datos, permisos, relaciones y operaciones permanecen en la vista y contexto existentes. No hay adopción visual en los otros módulos.

Validación ejecutada: prueba de Proyectos de contratistas; pruebas focalizadas de límites y botones de paginación (cero, diez, once y treinta registros), fechas civiles/instantes/hidratación y archivos homónimos. Chromium verificó las cinco vistas con datos ficticios, selección, asignación, alta documental, detalles, descargas, tarjetas móviles y bloqueo de eliminación. Las seis pestañas comparten fila a 1024 y 1440 px; Configuración accesible a 390 px. Lint sin errores (dos avisos anteriores), TypeScript y build correctos; git diff --check correcto. Los pendientes de negocio previamente documentados conservan su estado.

## Documentación de trabajadores — PROMPT 3

- Conservados los 18 apartados funcionales y Configuración al final (19 rutas; las cinco capacitaciones conservan su navegación interna).
- Catálogo con búsquedas, activos/inactivos, detalles, edición y eliminación con dependencias. Tipo/número de documento únicos por empresa, nombres, apellidos, puesto, nacimiento y edad derivada. Empresa fija al contexto activo. Los 12 trabajos de alto riesgo se seleccionan en el modal compartido; esto no habilita el acceso.
- Personas se reutiliza mediante vínculo opcional único: una ficha laboral amplía a la persona existente, sin crear cuentas. Personas sin ficha permanecen visibles como pendientes de completar; no se eliminan cuentas desde este módulo. No se infieren coincidencias de identidad por nombre.
- Las asignaciones residen únicamente en los proyectos. El formulario laboral permite asignar varios proyectos y guarda el cambio conjuntamente con el perfil. Al vincular una persona, las asignaciones históricas pasan al identificador del perfil. Ediciones sin cambios de asignación las conservan. No hay copia persistida de la lista de proyectos en la ficha laboral.
- Hoja de vida individual; SCTR múltiple con evidencia, auxiliar opcional y pago; RISST y EPP con un año y fin calculado; inducciones SST con filtro inicial Solo activos y plazo inicial de un mes; certificado de alto riesgo individual con plazo inicial de un mes.
- SCTR e inducciones ofrecen exactamente 1, 3, 6, 12, 24 y 96 meses. Se reutiliza el cálculo de meses naturales existente; SCTR permite cambiar el fin. RISST/EPP impiden editarlo. El fin de inducciones y certificado también es editable provisionalmente, pendiente de confirmar ese control.
- Formularios recuperan destinatarios y archivos al editar; filtrar no borra la selección. Seleccionar todos opera sobre el filtro de actividad visible. Archivos separados por evidencia/auxiliar/pago, sujetos al límite compartido de cinco archivos y 10 MB cada uno por envío.
- Listados con búsqueda por trabajador/documento, estado de actividad, evaluación, vigencia, rango de alta, cantidad, paginación, fechas, evidencias descargables, destinatarios, observaciones y acciones compartidas. Código y alta se conservan al editar; historial y versiones usan el contexto existente. Envíos y correcciones quedan pendientes de evaluación, sin aprobación automática.
- El resumen y CSV de Proyectos leen el mismo catálogo y documentos en cada render: nombres, documentos de identidad, puesto, prevencionista, alto riesgo, estados documentales, vigencia y observaciones. La habilitación permanece No verificado, o Inactivo; no se deduce de tener archivos.
- Consolidado de trabajadores CSV funcional, identificado como demo, con protección de fórmulas. Importación deshabilitada: la importación existente es específica de Puestos y no define una plantilla de trabajadores compatible. Cargo/reglamento del cliente deshabilitados hasta disponer de archivos.

Archivos principales: `trabajadores-contratistas.tsx`, `modulos/trabajadores-contratistas.ts`, `contexto/modulos-demo.tsx`, integración de Proyectos y extensiones opcionales de los selectores, filtros y campos de vigencia compartidos. No hay nuevo almacén ni persistencia adicional.

## Documentación general — Clínica (Certificación DIGESA)

- Única sección implementada en `/gestion/gosst-documentos/clinica`; Configuración continúa al final, sin agregar documentos ni rutas.
- Acceso informativo «Fecha de certificación DIGESA», razón social, inicio, duración fija de un año y fin calculado no editable. Reutiliza `CamposVigencia`, `ArchivosDemo`, `ModalRegistro`, `DetalleDatos` y acciones existentes. Un certificado de hasta 10 MB por registro, conservado en memoria.
- Listado con código demo, razón social, fechas, descarga, evaluación, alta, observaciones, detalles, edición y eliminación confirmada con dependencias. Código y fecha de alta se conservan al editar; versiones e historial usan el contexto demo existente. No se aprueban documentos automáticamente ni se modifica su evaluación desde este formulario.
- Filtros compartidos con evaluación, Todos/Vigentes/Vigencia futura/No vigentes y rango inclusivo de fechas de registro. Aplicar confirma el borrador; Cancelar lo restaura al último filtro aplicado. Para quitar filtros, elegir Todos y vaciar fechas, luego Aplicar.
- Paginación de diez registros y recuentos filtrado/total. Aviso de certificados vigentes o futuros cuya fecha de registro queda fuera del intervalo aplicado; considera todos los documentos de la empresa, independientemente del filtro de evaluación. No vigentes corresponde a certificados vencidos; no se aceptan vigencias incompletas o inválidas al guardar.
- Validaciones en el contexto: permisos por sección/módulo, empresa activa, razón social obligatoria, un archivo, plazo exacto de 12 meses, fin calculado y duplicados de clínica/inicio. No añade persistencia, backend ni consultas a DIGESA.
- Pendiente: flujo real de evaluación y cualquier fuente oficial o archivo de referencia para el acceso informativo. No se inventan estados de aprobación ni observaciones. El año usa la convención demo compartida de meses naturales con ajuste al último día del mes y fin inclusivo.
- Pruebas dirigidas: crear/editar/eliminar, certificado y versiones, metadatos conservados, bisiestos, duplicados, filtros, aviso fuera de intervalo, permisos y aislamiento. Validación visual pendiente por indisponibilidad del host Chromium observada en esta sesión.

## Conductores

- Conservados cinco apartados funcionales y Configuración al final. Registro de conductores y un único formulario parametrizable para licencia, capacitación vial, historial de manejo y certificado de operador.
- El conductor guarda solo el identificador del trabajador y sus tipos de licencia; nombre, documento y actividad se consultan del catálogo laboral. No crea cuentas ni copia datos personales. Se impide registrar dos conductores para el mismo trabajador.
- Selectores compartidos con mínimo de tres caracteres, búsqueda por nombre/documento y conservación de la selección al editar. Documentos: actividad inicial Solo activos, con opciones Todos/Solo activos/Solo inactivos; la actividad procede del trabajador, sin un estado paralelo.
- Registro con los cuatro tipos confirmados mediante casillas. Documentos con selección individual limitada a tipos registrados del conductor. Operador de maquinaria admite exclusivamente Maquinaria y Camiones grúas. No se añaden número, categoría oficial ni emisor.
- Vigencia inicial de 12 meses, duración en meses mediante el control existente y fecha final editable. Se reutilizan archivos temporales, filtros documentales, indicadores, diálogos, detalles y confirmación de eliminación.
- Listados con búsqueda, filtros, paginación de diez registros, recuentos, archivos descargables, código, fechas, evaluación y observaciones. Código/alta se conservan al editar; cambios quedan en historial/versiones. Envíos pendientes de evaluación; no hay aprobación ni habilitación automática.
- Dependencias: documentos bloquean eliminar al conductor o retirar el tipo de licencia que utilizan, incluso archivados; también impiden cambiar el trabajador vinculado. El perfil laboral queda protegido frente a eliminación mientras tenga conductor asociado.
- Trabajadores muestra la condición en Detalles. El resumen y consolidado de Proyectos derivan «¿Es conductor?» del mismo registro y se actualizan tras altas, modificaciones y bajas, sin copiar un booleano. Habilitación de acceso sigue independiente.
- Pendiente: flujo real de evaluación y observaciones del evaluador, controles originales no especificados y validación visual en Chromium (host no disponible en esta sesión). No se inventaron estas operaciones.
- Pruebas focalizadas: registro único, vínculo, actualización de nombre/actividad, los cuatro documentos, límites de licencias, evidencia, fechas, metadatos, edición, bloqueo por dependencias, eliminación, permisos, aislamiento y condición en Proyectos.

## Vehículos y maquinarias

- Conservados los 11 apartados funcionales y Configuración al final. Registro con placa, siete tipos confirmados, marca, año entero no futuro, detalle y proyecto existente de la empresa. Búsqueda por placa, detalles, edición y eliminación con dependencias. Placa única por empresa, normalizada para comparar mayúsculas, espacios y guiones.
- Nueve documentos mediante el formulario compartido con Conductores. Selección por placa desde tres caracteres, inicio, duración en meses, fin calculado y editable para adelantarlo, evidencias y Guardar/Cancelar. El fin no puede quedar antes del inicio ni después del calculado para la duración indicada.
- Plazos iniciales: seis meses en operatividad; doce en inspección técnica, póliza contra todo riesgo, SOAT, propiedad, programa de mantenimiento, certificado de mantenimiento, permiso de transporte y circulación MTC. Son parámetros demo, no reglas legales universales.
- Póliza contra todo riesgo requiere comprobante de pago adicional y separado de las evidencias. Los cinco archivos máximos/10 MB por archivo del mecanismo compartido aplican al conjunto del envío. Al editar se recuperan los grupos de archivos y se conservan versiones e historial.
- Listados con código, tipo/marca/placa asociada, fechas, archivos descargables, alta, evaluación y observaciones. Búsqueda por placa, filtros de evaluación, vigencia y rango inclusivo de alta con Aplicar/Cancelar; Cancelar restaura el último filtro aplicado. Paginación de diez registros y recuentos filtrado/total.
- Póliza TREC conserva listado, búsqueda, filtros y detalles; no hay alta/edición ni campos de formulario inventados. El contexto rechaza guardar en ese apartado hasta definirlo. No se generaron registros ficticios para llenar su tabla.
- Permisos por sección/módulo, aislamiento por empresa y bloqueo de dependencias reutilizan el contexto demo. Los documentos bloquean eliminar el vehículo y los vehículos bloquean eliminar el proyecto vinculado. Códigos/alta se conservan al editar; no hay aprobación ni habilitación automática.
- Pruebas focalizadas: nueve documentos, plazos, pago, archivos/versiones, edición, filtros, placas duplicadas, vínculos, dependencias, permisos, aislamiento y bloqueo del formulario TREC. Verificada también la regresión de Conductores por compartir el flujo de formulario.
- Pendiente: formulario TREC, flujo de evaluación real y comprobación visual/móvil con Chromium cuando el host esté disponible. Sin backend ni persistencia adicional.

## Equipos y herramientas

- Tres apartados funcionales: Equipos/Herramientas (`/gestion/gosst-equipos/inicio`, ruta original conservada), Certificado de operatividad (`operatividad`) e Inspección (`inspeccion`). Configuración sigue al final.
- Se parametrizó la vista de Vehículos para reutilizar listado, formulario base, acciones, filtros, paginación y editor documental. Equipos usa claves, referencias y campos propios: código, Equipo/Herramienta, descripción, año de fabricación y proyecto existente. No se crean vehículos para representar equipos.
- Código único por empresa (comparación sin espacios y sin distinguir mayúsculas), año entero no futuro, proyectos de la empresa y eliminación bloqueada por documentos/dependencias. Búsqueda por código o descripción desde tres caracteres; sin búsqueda se muestra el listado completo. Los selectores documentales buscan por código desde tres caracteres.
- Operatividad parte de seis meses e Inspección de doce. El formulario documental compartido calcula la fecha final y permite adelantarla; persiste archivos, código, alta, historial y versiones con el contexto existente. No aprueba documentos. Listados con evidencias descargables, estados, observaciones, recuentos y filtros Aplicar/Cancelar.
- Consolidado modal con ocho columnas y desplazamiento horizontal. Muestra todos los documentos asociados con evaluación, vigencia y observaciones. Inspección se identifica como adaptación funcional propuesta para AYTANA. La habilitación permanece pendiente de verificación, incluso si hay archivos: no existe un flujo de autorización confirmado.
- Consolidado PDF: Todos predeterminado, selección múltiple opcional, actividad, Descargar/Cancelar. Se reutilizó la utilidad PDF de Puestos extrayendo `crearPdfFicha`, conservando la API y presentación anterior de Puestos. PDF identificado como demostración, con detalle por equipo y paginación automática para textos largos. No acredita acceso ni aprobación.
- Pruebas focalizadas: registros, documentos, filtros, duplicados, relaciones, dependencias, permisos, aislamiento, consolidado sin habilitación automática y generación PDF multipágina. Regresión de Vehículos/Conductores por los componentes compartidos. Pendiente la validación visual/móvil y la descarga interactiva mientras Chromium no esté disponible.
- Pendiente de definición: flujo de evaluación/autorización efectiva. No se implementaron backend ni almacenamiento adicional.

## Pendiente de confirmación / integración

Comunicación con el cliente ofrece una consulta en `/gestion/gosst-comunicacion/inicio`, seguida de Configuración. Cada lista tiene un contador y se puede desplegar de manera independiente. Lee los registros de la empresa activa con permiso de lectura. Los informativos usan el tipo «Informativo». Los de tipo «Requiere respuesta» se agrupan por su estado almacenado. Un grupo vacío muestra «Sin comunicados» al desplegarlo. La carga de comunicados, el envío de respuestas y el proceso de evaluación quedan pendientes de definición.

- Los once apartados documentales pendientes mantienen sus rutas y no tienen formularios inventados. Fotocheck y sanciones siguen sin fuente; prevencionista se registra en la ficha y la condición de conductor se deriva del módulo Conductores.
- Criterios y denominador del porcentaje de cumplimiento: se indica no calculable; no se interpreta asignación ni carga de archivos como cumplimiento.
- Habilitación efectiva, reglas de aprobación documental y cálculo de cumplimiento pendientes. Los trabajos de alto riesgo se asignan, pero no acreditan capacitación ni autorización.
- Tipo Certificado: texto libre provisional claramente rotulado; no se inventan opciones del catálogo. Solo se ofrece el plazo inicial confirmado de un mes, sin asumir otros plazos.
- Confirmar relación entre contratista y empresa; actualmente la contratista es una denominación del proyecto, sin acceso cruzado a otras empresas.
- Confirmar si el procedimiento adicional IPERC debe ser obligatorio; en esta implementación se exige junto con la evidencia. Se mantiene el límite compartido de cinco archivos y 10 MB por archivo para el envío completo.
- Validación PROMPT 3: pruebas dirigidas de trabajadores y proyectos, lint (sin errores, dos avisos previos) y build/TypeScript correctos. Chromium no pudo conectarse; interacción visual, móvil y descarga real desde navegador pendientes de comprobación.

Los permisos frontend y el almacenamiento local no son seguridad ni persistencia de producción. Los cambios confirmados se recuperan al recargar; el navegador puede borrar su almacenamiento y el restablecimiento explícito sustituye todos los datos demo locales.

## Indicadores de contratistas

Las cuatro vistas consultan los registros sin archivar de la empresa activa y las secciones autorizadas. La preferencia local de próximos vencimientos admite entre 1 y 30 días, inicialmente 14. El último día de vigencia está incluido. Registrar y Renovar abren el formulario existente para crear una nueva evidencia vinculada al recurso. Las fichas laborales y formularios pendientes se identifican en la consulta.

El cumplimiento global sigue sin denominador confirmado. La cobertura parcial de proyecto se calcula como 100 × tipos visibles con al menos una versión conforme / tipos documentales de proyecto visibles (IPERC, plan de emergencia y PETS). Se redondea al entero. Los otros niveles muestran cantidades de documentos distintos. Para ser conforme se exige aprobación y vigencia en la fecha consultada, salvo los tipos sin plazo definido (documentación de proyecto y hoja de vida). Una carga pendiente y las renovaciones duplicadas no incrementan la cobertura.

El seguimiento identifica ausencias del catálogo, sin establecer obligaciones legales o particulares. Un documento puede estar aprobado y vencido, por lo que los cuatro grupos pueden solaparse. La verificación consulta la documentación del recurso y, para trabajadores, su documentación como conductor. La asignación procede de los proyectos actuales. No hay historial completo de asignaciones ni fuente de autorizaciones efectivas. Los Excel de demostración incluyen empresa, fecha y datos visibles del informe general, vencimientos o acceso filtrado.
