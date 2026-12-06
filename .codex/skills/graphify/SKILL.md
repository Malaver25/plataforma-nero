---
name: graphify
description: Consultar el grafo local de AYTANA para explorar arquitectura, dependencias o varios módulos. Para cambios pequeños o archivos conocidos, permitir búsquedas directas.
---

# Graphify local de AYTANA

Usar exclusivamente el entorno aislado y el ejecutor existente, desde la raíz del repositorio:

```powershell
& .tools/graphify/venv/Scripts/python.exe .codex/graphify/local.py query "PersistenciaDemo"
& .tools/graphify/venv/Scripts/python.exe .codex/graphify/local.py path "PersistenciaDemo" "crearEstadoDemo"
& .tools/graphify/venv/Scripts/python.exe .codex/graphify/local.py explain "PersistenciaDemo"
& .tools/graphify/venv/Scripts/python.exe .codex/graphify/local.py update
```

## Decidir cuándo consultar

- Consultar para explorar arquitectura, dependencias o varios módulos; elegir símbolos concretos y leer después las líneas pertinentes del código.
- Usar directamente búsquedas focalizadas para cambios pequeños, archivos conocidos o mantenimiento de estas instrucciones. `/graphify` no autoriza una reconstrucción general: aplicar el mismo alcance a la petición.
- No cargar `graphify-out/graph.json` completo en el contexto. El ejecutor puede leerlo internamente; mostrar solo resultados focalizados. No cargar ni generar reportes extensos o wiki.

## Comprobar frescura

Antes de confiar en el grafo, comprobar que existen el grafo y `graphify-out/manifest.json`. Con herramientas locales, sin imprimir el contenido completo, comparar los SHA-256 de `files` con los archivos actuales y contrastar el conjunto con `git ls-files -z` aplicando exactamente los filtros de `.codex/graphify/local.py` (raíces, extensiones, exclusiones, archivos existentes y rechazo de enlaces). Informar únicamente recuentos y rutas discrepantes. HEAD o una fecha reciente no sustituyen los hashes. Reutilizar la comprobación mientras las fuentes no cambien.

Si faltan archivos, el manifiesto es inválido, hay diferencias o falla una consulta, continuar mediante búsquedas focalizadas y registrar la limitación. No tratar resultados obsoletos como evidencia actual ni reconstruir automáticamente para poder explorar. Los archivos sin seguimiento no están indexados: buscarlos directamente cuando la tarea los afecte, sin añadirlos al índice para el grafo.

## Actualización y límites

- Ejecutar `update` una sola vez al finalizar cambios relevantes en código indexado. No hacerlo tras cada consulta ni por cambios de documentación o configuración de herramientas.
- Ante una reducción rechazada, revisar su causa antes de usar `update --force`; no repetir reconstrucciones sin diagnóstico. Si falla, conservar el grafo anterior y comunicar la limitación.
- El código fuente es la fuente de verdad. Profundidad 1 y presupuesto orientativo 1500: no garantizan un límite estricto de salida ni ahorros de tokens.
- Conservar restricciones del ejecutor y exclusiones de Git. No crear `.graphifyignore`, que no se utiliza.
- No invocar `graphify` global, `python -m graphify` ni APIs directas del paquete. No instalar o actualizar automáticamente, activar hooks, extracción semántica, red, claves API, MCP, servidores, exportaciones o ingesta documental.
- Esta skill es autocontenida. Los recursos genéricos preexistentes del proveedor no son procedimientos autorizados; no seguirlos para ampliar operaciones. Mantenimiento solo mediante tarea explícita.

Consultar la sección Graphify de `AGENTS.md` y `ESTADO-PROYECTO.md` para continuidad y limitaciones. Mantener las demás instrucciones del proyecto.
