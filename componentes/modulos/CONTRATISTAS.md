# Componentes para Gestión de contratistas

Preparación de frontend; los ocho módulos conservan sus pantallas informativas.

- `pantalla-modulo.tsx`: listado, filtros, paginación y formulario `FormularioRegistro` exportado. Usa `guardar` del contexto demo; no crear un almacén adicional.
- `campos-formulario.tsx`: campos y referencias del catálogo. `leerValores` conserva el formato múltiple separado por `|`.
- `selector-buscable.tsx`: selección individual/múltiple, búsqueda, retirada y validación de selección obligatoria. Entregar opciones autorizadas de la empresa activa; montar con `key={empresaActual}` y limpiar la selección al cambiar de empresa. Revalidar referencias al guardar con el contexto existente. La búsqueda no elimina la selección.
- `archivos-demo.tsx`: carga y retirada de archivos, hasta cinco de 10 MB; reutilizado en el formulario actual. Conserva objetos `File` en memoria, sin servidor ni almacenamiento nuevo. `DetalleDatos` permite descargarlos y libera sus URL temporales.
- `documentacion-compartida.tsx`: campos de vigencia, filtros controlados e indicadores independientes. El consumidor aplica los filtros a sus registros autorizados y pasa las opciones reales de evaluación; no se inventa un catálogo de aprobaciones.
- `vigencia-documental.ts`: cálculo en meses naturales, ajuste de fin de mes y fecha final inclusiva. Es una convención explícita del componente, pendiente de confirmar para cada formulario futuro. No cambia los documentos anteriores. Validar el resultado antes de guardar.
- `acciones-registro.tsx`: reutilizar `AccionesModulo` para permisos, detalle, edición y eliminación con confirmación y dependencias. `AccionesRegistro` y `DetalleDatos` para vistas especializadas, pasando solamente acciones autorizadas.

La evaluación se guarda separada de inicio, duración y fin; la vigencia se calcula con `estadoVigencia`. Una aprobación no convierte un documento vencido en vigente. `useFechaActual` mantiene vacío el reloj del primer render de servidor/cliente.

No hay formularios de contratistas activados en esta fase. Las nuevas piezas controladas se conectarán a las secciones y reglas de negocio al implementar cada formulario. Los permisos frontend y la persistencia en memoria no son seguridad ni persistencia de producción.
