# Componentes para Gestión de contratistas

Frontend progresivo: Proyectos de contratistas tiene flujos demo; los otros siete módulos mantienen sus pantallas informativas.

- `pantalla-modulo.tsx`: listado, filtros, paginación y formulario `FormularioRegistro` exportado. Usa `guardar` del contexto demo; no crear un almacén adicional.
- `campos-formulario.tsx`: campos y referencias del catálogo. `leerValores` conserva el formato múltiple separado por `|`.
- `selector-buscable.tsx`: selección individual/múltiple, búsqueda, retirada y validación de selección obligatoria. Entregar opciones autorizadas de la empresa activa; montar con `key={empresaActual}` y limpiar la selección al cambiar de empresa. Revalidar referencias al guardar con el contexto existente. La búsqueda no elimina la selección.
- `archivos-demo.tsx`: carga y retirada de archivos, hasta cinco de 10 MB; reutilizado en el formulario actual. Conserva objetos `File` en memoria, sin servidor ni almacenamiento nuevo. `DetalleDatos` permite descargarlos y libera sus URL temporales.
- `documentacion-compartida.tsx`: campos de vigencia, filtros controlados e indicadores independientes. El consumidor aplica los filtros a sus registros autorizados y pasa las opciones reales de evaluación; no se inventa un catálogo de aprobaciones.
- `vigencia-documental.ts`: cálculo en meses naturales, ajuste de fin de mes y fecha final inclusiva. Es una convención explícita del componente, pendiente de confirmar para cada formulario futuro. No cambia los documentos anteriores. Validar el resultado antes de guardar.
- `acciones-registro.tsx`: reutilizar `AccionesModulo` para permisos, detalle, edición y eliminación con confirmación y dependencias. `AccionesRegistro` y `DetalleDatos` para vistas especializadas, pasando solamente acciones autorizadas.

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

## Pendiente de confirmación / integración

- Registro de trabajadores contratistas y expedientes documentales: se usan temporalmente las personas demo de la empresa activa. No se fabrican números/tipos de documento, fotocheck, sanciones, condición de conductor/prevencionista ni evaluaciones documentales. Las columnas sin fuente muestran ausencia de información; búsqueda por documento disponible cuando se integre esa fuente.
- Criterios y denominador del porcentaje de cumplimiento: se indica no calculable; no se interpreta asignación ni carga de archivos como cumplimiento.
- Habilitación efectiva, estados y observaciones de los documentos de cada trabajador, reglas de alto riesgo y flujo de evaluación: no se simulan. Los botones de alto riesgo no se implementan sin referencia confirmada.
- Confirmar relación entre contratista y empresa; actualmente la contratista es una denominación del proyecto, sin acceso cruzado a otras empresas.
- Confirmar si el procedimiento adicional IPERC debe ser obligatorio; en esta implementación se exige junto con la evidencia. Se mantiene el límite compartido de cinco archivos y 10 MB por archivo para el envío completo.
- Validación visual en navegador pendiente si el host Chromium no está disponible.

Los permisos frontend y la persistencia en memoria no son seguridad ni persistencia de producción. Los cambios sobreviven a la navegación, pero se reinician al recargar.
