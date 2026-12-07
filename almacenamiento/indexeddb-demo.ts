import type { AlmacenDemo, EstadoDemo, LecturaDemo } from "./modelo-demo";
import { codificar, decodificar, objeto, validarEstadoDemo } from "./validacion-demo";
import { restablecerEmpresaDemo } from "../datos-demo/estado-inicial";

export const NOMBRE_BD_DEMO = "aytana-demo";
export const VERSION_BD_DEMO = 1;
export const VERSION_ESQUEMA_DEMO = 2;
const almacen = "instantaneas", clave = "demostracion";
type Sobre = { esquema: number; revision: string; datos: unknown };

export class ConflictoDemo extends Error {
  constructor() { super("Otra pestaña ha guardado o restablecido los datos. Esta copia no se ha sobrescrito. Conserva los cambios pendientes antes de recargar."); }
}
export function mensajeAlmacenamiento(error: unknown) {
  if (error instanceof DOMException && error.name === "QuotaExceededError") return "No hay capacidad suficiente para guardar la demo. Los cambios siguen en memoria y la última copia guardada permanece intacta. Libera espacio y reintenta sin cerrar esta pestaña.";
  if (error instanceof DOMException) return error.name === "VersionError"
    ? "La base local pertenece a una versión posterior de AYTANA. No se han modificado los datos."
    : "El navegador no permitió completar el almacenamiento demo. Comprueba sus permisos y espacio disponible, y reintenta sin cerrar la pestaña.";
  return error instanceof Error ? error.message : "No se pudo acceder al almacenamiento local de demostración.";
}

/** Migraciones de datos independientes de la versión física de IndexedDB. Nunca regeneran semillas. */
export function migrarSobre(valor: unknown): Sobre {
  if (!objeto(valor) || typeof valor.revision !== "string" || !Number.isInteger(valor.esquema)) throw new Error("Formato local desconocido. No se han sustituido los datos.");
  if (valor.esquema !== 1 && valor.esquema !== VERSION_ESQUEMA_DEMO) throw new Error("Versión local no compatible. Abre la versión correspondiente de AYTANA; no se han sustituido los datos.");
  let datos = valor.datos;
  // v1 almacenaba estructura y módulos, pero todavía no tenía revisiones locales.
  if (valor.esquema === 1 && objeto(datos) && objeto(datos.modulos)) datos = { ...datos, modulos: { ...datos.modulos, revisiones: datos.modulos.revisiones ?? [] } };
  return { esquema: VERSION_ESQUEMA_DEMO, revision: valor.revision, datos };
}

export function crearAlmacenIndexedDB(nombre = NOMBRE_BD_DEMO, obtenerFabrica: () => IDBFactory = () => indexedDB): AlmacenDemo {
  function abrir(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      let peticion: IDBOpenDBRequest;
      try { peticion = obtenerFabrica().open(nombre, VERSION_BD_DEMO); }
      catch { reject(new Error("IndexedDB no está disponible. Habilita el almacenamiento del navegador y reintenta. No se han guardado datos.")); return; }
      let rechazada = false;
      peticion.onupgradeneeded = () => {
        if (rechazada) { peticion.transaction?.abort(); return; }
        if (!peticion.result.objectStoreNames.contains(almacen)) peticion.result.createObjectStore(almacen);
      };
      peticion.onblocked = () => { rechazada = true; reject(new Error("El almacenamiento está bloqueado por otra pestaña. Ciérrala y reintenta.")); };
      peticion.onerror = () => reject(peticion.error);
      peticion.onsuccess = () => {
        const db = peticion.result;
        if (rechazada) { db.close(); return; }
        db.onversionchange = () => db.close();
        resolve(db);
      };
    });
  }
  async function transaccion<T>(operacion: (store: IDBObjectStore, finalizar: (resultado: T) => void, fallar: (error: unknown) => void) => void): Promise<T> {
    const db = await abrir();
    return new Promise((resolve, reject) => {
      let resultado: T, error: unknown;
      let tx: IDBTransaction;
      try { tx = db.transaction(almacen, "readwrite"); }
      catch (problema) { db.close(); reject(problema); return; }
      tx.oncomplete = () => { db.close(); resolve(resultado); };
      tx.onabort = () => { db.close(); reject(error || tx.error || new Error("La transacción local se canceló. No se guardaron cambios.")); };
      tx.onerror = () => { error ??= tx.error; };
      const fallar = (problema: unknown) => { error = problema; tx.abort(); };
      try { operacion(tx.objectStore(almacen), valor => { resultado = valor; }, fallar); }
      catch (problema) { fallar(problema); }
    });
  }
  function sobre(datos: EstadoDemo): Sobre {
    validarEstadoDemo(datos);
    return { esquema: VERSION_ESQUEMA_DEMO, revision: crypto.randomUUID(), datos: codificar(datos) };
  }
  return {
    cargarOInicializar: crear => transaccion<LecturaDemo>((store, finalizar, fallar) => {
      const lectura = store.get(clave);
      lectura.onsuccess = () => {
        try {
          if (lectura.result === undefined) {
            const datos = crear(), nuevo = sobre(datos);
            store.add(nuevo, clave); finalizar({ datos, revision: nuevo.revision });
          } else {
            const migrado = migrarSobre(lectura.result);
            const datos = decodificar(migrado.datos);
            validarEstadoDemo(datos);
            // También verifica que una versión anterior no contenga campos de credenciales.
            codificar(datos);
            if (lectura.result.esquema !== VERSION_ESQUEMA_DEMO) store.put(migrado, clave);
            finalizar({ datos, revision: migrado.revision });
          }
        } catch (error) { fallar(error); }
      };
    }),
    guardar: (datos, revision) => transaccion<string>((store, finalizar, fallar) => {
      const nuevo = sobre(datos), lectura = store.get(clave);
      lectura.onsuccess = () => {
        try {
          if (!objeto(lectura.result) || lectura.result.revision !== revision) { fallar(new ConflictoDemo()); return; }
          migrarSobre(lectura.result);
          store.put(nuevo, clave); finalizar(nuevo.revision);
        } catch (problema) { fallar(problema); }
      };
    }),
    restablecer: (empresaId, revision) => transaccion<LecturaDemo>((store, finalizar, fallar) => {
      const lectura = store.get(clave);
      lectura.onsuccess = () => {
        try {
          if (!objeto(lectura.result) || lectura.result.revision !== revision) throw new ConflictoDemo();
          const actual = decodificar(migrarSobre(lectura.result).datos);
          validarEstadoDemo(actual);
          const datos = restablecerEmpresaDemo(actual, empresaId), nuevo = sobre(datos);
          store.put(nuevo, clave); finalizar({ datos, revision: nuevo.revision });
        } catch (error) { fallar(error); }
      };
    }),
  };
}
