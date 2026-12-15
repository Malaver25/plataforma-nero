import { useState, type ReactNode } from "react";
import { AccionesRegistro, DetalleDatos } from "@/componentes/modulos/acciones-registro";
import { TablaResponsiva, TarjetaRegistro } from "@/componentes/modulos/presentacion-compartida";

const campos = {
  nombreComercial: { id: "comercial", texto: "Nombre comercial", tipo: "text", ejemplo: "" },
  correoContacto: { id: "correoContacto", texto: "Correo de la empresa", tipo: "email", ejemplo: "contacto@empresa.com" },
  telefono: { id: "telefono", texto: "Teléfono", tipo: "tel", ejemplo: "+51 900 000 000" },
};

export function CampoOrganizacion({ campo, valor, cambiar, maxLength }: {
  campo: keyof typeof campos; valor: string; cambiar: (valor: string) => void; maxLength?: number;
}) {
  const { id, texto, tipo, ejemplo } = campos[campo];
  return <div className="nero-campo">
    <label htmlFor={id}>{texto}</label>
    <input id={id} type={tipo} placeholder={ejemplo} value={valor} onChange={e => cambiar(e.target.value)} maxLength={maxLength} />
  </div>;
}

export function ListadoOrganizaciones({ empresa, columnas, detalle, editar, children }: {
  empresa: { razonSocial: string; nombreComercial: string | null };
  columnas: Record<string, ReactNode>; detalle: Record<string, unknown>; editar?: () => void; children?: ReactNode;
}) {
  const [busqueda, setBusqueda] = useState("");
  const nombre = empresa.nombreComercial || empresa.razonSocial;
  const visible = [empresa.razonSocial, nombre].some(v => v.toLocaleLowerCase().includes(busqueda.trim().toLocaleLowerCase()));
  const acciones = <AccionesRegistro nombre={nombre} editar={editar}
    detalle={<DetalleDatos datos={{ "Razón social": empresa.razonSocial, "Nombre comercial": empresa.nombreComercial, ...detalle }} />} />;
  return <section className="nero-tarjeta mb-6" aria-label="Listado de organizaciones">
    {children ?? <h2 className="mb-4">Organizaciones</h2>}
    <div className="nero-campo"><label htmlFor="buscar-organizacion">Buscar por nombre</label>
      <input id="buscar-organizacion" type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)} />
    </div>
    <TablaResponsiva anchoMinimo={740} soloEscritorio>
      <thead><tr><th>Denominación de la organización</th>{Object.keys(columnas).map(c => <th key={c}>{c}</th>)}<th>Acciones</th></tr></thead>
      <tbody>{visible && <tr>
        <td>{nombre}{nombre !== empresa.razonSocial && <small>{empresa.razonSocial}</small>}</td>
        {Object.entries(columnas).map(([c, valor]) => <td key={c}>{valor ?? "Sin registrar"}</td>)}
        <td>{acciones}</td>
      </tr>}</tbody>
    </TablaResponsiva>
    {visible && <div className="md:hidden [overflow-wrap:anywhere]">
      <TarjetaRegistro codigo={nombre === empresa.razonSocial ? "Organización" : empresa.razonSocial} titulo={nombre} acciones={acciones}>
        <dl className="mt-3 grid gap-2 text-sm">{Object.entries(columnas).map(([c, valor]) =>
          <div key={c}><dt className="font-semibold">{c}</dt><dd>{valor ?? "Sin registrar"}</dd></div>)}</dl>
      </TarjetaRegistro>
    </div>}
    {!visible && <p className="nero-vacio">No hay organizaciones autorizadas que coincidan con la búsqueda.</p>}
  </section>;
}
