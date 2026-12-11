"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useDemo } from "@/contexto/demostracion";
import { api, mensajeApi, modo } from '@/api/cliente';
type DatosFormulario = { razonSocial: string; nombreComercial: string; ruc: string; administrador: string; correo: string; moneda: string; zonaHoraria: string };

export default function NuevaEmpresa() {
  return modo === 'api' ? <FormularioEmpresa real guardar={async datos => ({ id: (await api.crearEmpresa({ razonSocial: datos.razonSocial, nombreComercial: datos.nombreComercial || null, ruc: datos.ruc, moneda: datos.moneda, zonaHoraria: datos.zonaHoraria, nombreAdministrador: datos.administrador, correoAdministrador: datos.correo })).empresa.id })} /> : <NuevaDemo />;
}
function NuevaDemo() {
  const { agregarEmpresa } = useDemo();
  return <FormularioEmpresa guardar={async datos => agregarEmpresa({ razonSocial: datos.razonSocial, nombreComercial: datos.nombreComercial, ruc: datos.ruc, administrador: datos.administrador, correo: datos.correo })} />;
}
function FormularioEmpresa({ real = false, guardar }: { real?: boolean; guardar: (datos: DatosFormulario) => Promise<{ id?: string; error?: string }> }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function crearEmpresa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const campos = new FormData(event.currentTarget);
    const texto = (nombre: string) => String(campos.get(nombre) ?? "").trim();
    const datos = {
      razonSocial: texto("razonSocial"), nombreComercial: texto("nombreComercial"),
      ruc: texto("numeroIdentificacion"), administrador: texto("nombreAdministrador"),
      correo: texto("correoAdministrador").toLowerCase(),
      moneda: texto('monedaBase'), zonaHoraria: texto('zonaHoraria'),
    };
    setOcupado(true); setError('');
    try {
    const resultado = await guardar(datos);
    if (resultado.error) { setError(resultado.error); return; }
    if (resultado.id) router.push(`/plataforma/empresas/${resultado.id}`);
    } catch (e) { setError(mensajeApi(e)); } finally { setOcupado(false); }
  }

  return (
    <div className="empresa-fondo">
      <main className="empresa-pagina">
        <Link href="/plataforma/empresas" className="nero-enlace">← Volver a empresas</Link>
        <h1>Crear empresa</h1>
        <p>{real ? 'Registra la empresa y su administrador inicial pendientes de aceptación.' : 'Registra la empresa e invita a su administrador.'}</p>
        <p>* Campos obligatorios</p>

        <form onSubmit={crearEmpresa} onChange={() => setError("")}>
          <fieldset>
            <legend>Datos de la empresa</legend>
            <div className="empresa-campos">
              <div>
                <label htmlFor="pais">País *</label>
                <select id="pais" name="pais" required>
                  <option value="PE">Perú</option>
                </select>
              </div>

              <div>
                <label htmlFor="tipoIdentificacion">Tipo de identificación fiscal *</label>
                <select id="tipoIdentificacion" name="tipoIdentificacion" required>
                  <option value="RUC">RUC</option>
                </select>
              </div>

              <div>
                <label htmlFor="numeroIdentificacion">Número de identificación fiscal *</label>
                <input id="numeroIdentificacion" name="numeroIdentificacion" type="text" inputMode="numeric" pattern="[0-9]{11}" maxLength={11} title="Ingresa 11 dígitos para el RUC de prueba." placeholder="Ingresa el número" required />
              </div>

              <div>
                <label htmlFor="razonSocial">Razón social *</label>
                <input id="razonSocial" name="razonSocial" type="text" placeholder="Nombre legal de la empresa" maxLength={200} required />
              </div>

              <div>
                <label htmlFor="nombreComercial">Nombre comercial (opcional)</label>
                <input id="nombreComercial" name="nombreComercial" type="text" placeholder="Nombre del negocio" maxLength={160} />
              </div>

              <div>
                <label htmlFor="monedaBase">Moneda base *</label>
                <select id="monedaBase" name="monedaBase" required>
                  <option value="PEN">PEN — Sol peruano</option>
                </select>
              </div>
              {real && <div><label htmlFor="zonaHoraria">Zona horaria *</label><input id="zonaHoraria" name="zonaHoraria" placeholder="Ejemplo: America/Lima" maxLength={100} required /></div>}
            </div>
          </fieldset>

          <fieldset>
            <legend>Administrador</legend>
            <div className="empresa-campos">
              <div>
                <label htmlFor="nombreAdministrador">Nombre completo *</label>
                <input id="nombreAdministrador" name="nombreAdministrador" type="text" placeholder="Nombre y apellidos" maxLength={200} required />
              </div>

              <div>
                <label htmlFor="correoAdministrador">Correo electrónico *</label>
                <input id="correoAdministrador" name="correoAdministrador" type="email" placeholder="administrador@empresa.com" maxLength={254} required />
              </div>
            </div>
          </fieldset>

          <p className="empresa-aviso">{real ? 'La empresa se guardará en PostgreSQL en estado pendiente. No se creará contraseña ni se enviará invitación automáticamente.' : 'Se creará una empresa de prueba. Podrás simular su invitación desde la ficha; no se enviará ningún correo.'}</p>
          {error && <p className="nero-error" role="alert">{error}</p>}
          <div className="empresa-botones">
            <Link href="/plataforma/empresas" className="nero-boton nero-secundario">Cancelar</Link>
            <button type="submit" disabled={ocupado}>{ocupado ? 'Guardando…' : real ? 'Crear empresa' : 'Crear empresa de prueba'}</button>
          </div>
        </form>
      </main>
    </div>
  );
}
