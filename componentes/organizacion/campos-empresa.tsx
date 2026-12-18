import Image from "next/image";
import type { ChangeEvent } from "react";
import type { PerfilEmpresa } from "@/datos-demo/empresas";
import { CampoOrganizacion } from "./ficha-organizacion";

const camposContacto: { clave: keyof PerfilEmpresa; texto: string; tipo: string; ejemplo: string }[] = [
  { clave: "direccion", texto: "Domicilio fiscal", tipo: "text", ejemplo: "Calle, número y referencia" },
  { clave: "region", texto: "Departamento o región", tipo: "text", ejemplo: "Lima" },
  { clave: "ciudad", texto: "Ciudad o distrito", tipo: "text", ejemplo: "Lima" },
  { clave: "codigoPostal", texto: "Código postal", tipo: "text", ejemplo: "Opcional" },
];

export function CamposEmpresa({ razonSocial, nombreComercial, ruc, perfil, setNombreComercial, cambiar, demo }: {
  razonSocial: string;
  nombreComercial: string;
  ruc: string;
  perfil: PerfilEmpresa;
  setNombreComercial: (valor: string) => void;
  cambiar: (campo: keyof PerfilEmpresa, valor: string) => void;
  demo?: {
    setRazonSocial: (valor: string) => void;
    cargarLogo: (event: ChangeEvent<HTMLInputElement>) => void;
    quitarLogo: () => void;
  };
}) {
  return (
    <>
      <fieldset className="nero-tarjeta">
        <legend>Identidad de la empresa</legend>
        <div className="nero-form-grid">
          <div className="nero-campo"><label htmlFor="razon">Razón social{demo && " *"}</label><input id="razon" value={razonSocial} readOnly={!demo} onChange={(e) => demo?.setRazonSocial(e.target.value)} required={!!demo} /></div>
          <CampoOrganizacion campo="nombreComercial" maxLength={demo ? undefined : 160} valor={nombreComercial} cambiar={setNombreComercial} />
          <div className="nero-campo"><label htmlFor="ruc">RUC</label><input id="ruc" value={ruc} readOnly /><small>Asignado al crear la empresa.</small></div>
          <div className="nero-campo"><label htmlFor="pais">País</label><input id="pais" value="Perú" readOnly /></div>
          <div className="nero-campo">
            <label htmlFor="tipoPersona">Tipo de contribuyente</label>
            {!demo ? <input id="tipoPersona" readOnly value={perfil.tipoPersona} placeholder="Sin registrar" /> : (
              <select id="tipoPersona" value={perfil.tipoPersona} onChange={(e) => { cambiar("tipoPersona", e.target.value); if (e.target.value === "Persona natural") cambiar("formaJuridica", ""); }}>
              <option>Persona jurídica</option><option>Persona natural</option>
            </select>
            )}
          </div>
          <div className="nero-campo">
            <label htmlFor="formaJuridica">Forma jurídica</label>
            {!demo ? <input id="formaJuridica" readOnly value={perfil.formaJuridica} placeholder="Sin registrar" /> : (
              <select id="formaJuridica" value={perfil.formaJuridica} onChange={(e) => cambiar("formaJuridica", e.target.value)} disabled={perfil.tipoPersona === "Persona natural"}>
              <option value="">{perfil.tipoPersona === "Persona natural" ? "No corresponde" : "Seleccionar (opcional)"}</option>
              <option>S.A.C.</option><option>S.A.</option><option>S.R.L.</option><option>E.I.R.L.</option><option>Otra</option>
            </select>
            )}
          </div>
          <div className="nero-campo nero-ancho-completo"><label htmlFor="actividad">Actividad del negocio</label><input id="actividad" value={perfil.actividad} onChange={(e) => cambiar("actividad", e.target.value)} placeholder="Describe a qué se dedica la empresa" /></div>
        </div>
      </fieldset>

      <fieldset className="nero-tarjeta">
        <legend>Contacto y ubicación</legend>
        <div className="nero-form-grid">
          <CampoOrganizacion campo="correoContacto" maxLength={demo ? undefined : 254} valor={perfil.correoContacto} cambiar={v => cambiar("correoContacto", v)} />
          <CampoOrganizacion campo="telefono" maxLength={demo ? undefined : 32} valor={perfil.telefono} cambiar={v => cambiar("telefono", v)} />
          {camposContacto.map((campo) => (
            <div className="nero-campo" key={campo.clave}>
              <label htmlFor={campo.clave}>{campo.texto}</label>
              <input id={campo.clave} type={campo.tipo} readOnly={!demo} placeholder={demo ? campo.ejemplo : "Sin registrar"} value={perfil[campo.clave]} onChange={(e) => cambiar(campo.clave, e.target.value)} />
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className="nero-tarjeta">
        <legend>Preferencias</legend>
        <div className="nero-form-grid">
          <div className="nero-campo">
            <label htmlFor="moneda">Moneda base</label>
            {!demo ? <input id="moneda" readOnly value={perfil.moneda} placeholder="Sin registrar" /> : (
              <select id="moneda" value={perfil.moneda} onChange={(e) => cambiar("moneda", e.target.value)}><option value="PEN">PEN — Sol peruano</option><option value="USD">USD — Dólar estadounidense</option></select>
            )}
          </div>
          <div className="nero-campo">
            <label htmlFor="zonaHoraria">Zona horaria</label>
            {!demo ? <input id="zonaHoraria" readOnly value={perfil.zonaHoraria} placeholder="Sin registrar" /> : (
              <select id="zonaHoraria" value={perfil.zonaHoraria} onChange={(e) => cambiar("zonaHoraria", e.target.value)}><option value="America/Lima">Lima — America/Lima</option><option value="UTC">UTC</option></select>
            )}
          </div>
        </div>
      </fieldset>

      <fieldset className="nero-tarjeta">
        <legend>Logotipo</legend>
        <div className="nero-logo-editor">
          <div className="nero-logo-preview">
            {perfil.logo ? <Image src={perfil.logo} alt="Vista previa del logotipo" width={88} height={88} unoptimized /> : <span aria-hidden="true">{(nombreComercial || razonSocial || "E").slice(0, 2).toUpperCase()}</span>}
          </div>
          <div className="nero-campo">
            <label htmlFor="logo">Subir imagen</label>
            <input id="logo" type="file" accept="image/png,image/jpeg,image/webp" disabled={!demo} onChange={demo?.cargarLogo} aria-describedby="ayuda-logo" />
            <small id="ayuda-logo">{demo ? "PNG, JPG o WebP. Máximo 2 MB. Solo se usa en esta demostración." : "Carga y eliminación pendientes del almacenamiento privado."}</small>
            {(!demo || perfil.logo) && <button className="nero-enlace" type="button" disabled={!demo} onClick={demo?.quitarLogo}>Quitar logotipo</button>}
          </div>
        </div>
      </fieldset>
    </>
  );
}
