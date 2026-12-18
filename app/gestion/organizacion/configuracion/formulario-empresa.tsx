"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useDemo } from "@/contexto/demostracion";
import { CamposEmpresa } from "@/componentes/organizacion/campos-empresa";
import type { Empresa, PerfilEmpresa } from "@/datos-demo/empresas";

export default function FormularioEmpresa({ empresa }: { empresa: Empresa }) {
  const { actualizarEmpresa } = useDemo();
  const [razonSocial, setRazonSocial] = useState(empresa.razonSocial);
  const [nombreComercial, setNombreComercial] = useState(empresa.nombreComercial);
  const [perfil, setPerfil] = useState({ ...empresa.perfil });
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  function cambiar(campo: keyof PerfilEmpresa, valor: string) {
    setPerfil((actual) => ({ ...actual, [campo]: valor }));
  }

  function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!razonSocial.trim()) {
      setError("La razón social no puede estar vacía.");
      return;
    }
    const resultado = actualizarEmpresa({ razonSocial: razonSocial.trim(), nombreComercial: nombreComercial.trim(), perfil });
    if (resultado.error) { setError(resultado.error); setMensaje(""); return; }
    setRazonSocial(razonSocial.trim());
    setNombreComercial(nombreComercial.trim());
    setError("");
    setMensaje("Cambios aplicados a la demostración. Comprueba el estado de guardado local antes de cerrar.");
  }

  function descartar() {
    setRazonSocial(empresa.razonSocial);
    setNombreComercial(empresa.nombreComercial);
    setPerfil({ ...empresa.perfil });
    setError("");
    setMensaje("Se descartaron los cambios sin guardar.");
  }

  function cargarLogo(event: ChangeEvent<HTMLInputElement>) {
    const archivo = event.target.files?.[0];
    event.target.value = "";
    if (!archivo) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(archivo.type) || archivo.size > 2 * 1024 * 1024) {
      setError("Selecciona un logotipo PNG, JPG o WebP de hasta 2 MB.");
      return;
    }
    const lector = new FileReader();
    lector.onload = () => { cambiar("logo", String(lector.result)); setError(""); };
    lector.onerror = () => setError("No se pudo leer la imagen. Prueba con otro archivo.");
    lector.readAsDataURL(archivo);
  }

  return (
    <form className="nero-formulario" onSubmit={guardar} onChangeCapture={() => { setMensaje(""); setError(""); }}>
      <p className="nero-texto-secundario">* Campo obligatorio. Identidad, contacto y preferencias de la organización.</p>
      <CamposEmpresa razonSocial={razonSocial} ruc={empresa.ruc} nombreComercial={nombreComercial}
        setNombreComercial={setNombreComercial} perfil={perfil} cambiar={cambiar}
        demo={{ setRazonSocial, cargarLogo, quitarLogo: () => { cambiar("logo", ""); setMensaje(""); } }} />
      {error && <p className="nero-error" role="alert">{error}</p>}
      {mensaje && <p className="nero-exito" role="status">{mensaje}</p>}
      <div className="nero-acciones nero-al-final">
        <button type="button" className="nero-boton nero-secundario" onClick={descartar}>Descartar cambios</button>
        <button type="submit" className="nero-boton">Guardar cambios</button>
      </div>
    </form>
  );
}
