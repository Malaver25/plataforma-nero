"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useDemo } from "@/contexto/demostracion";
import { api, ErrorAlta, ErrorHttp, mensajeApi, modo } from '@/api/cliente';
const sugerencias: Record<string, string> = { PE: 'America/Lima' };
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
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [pais, setPais] = useState('PE');
  const [zonas, setZonas] = useState<string[]>([]);
  const atributos = (campo: string) => ({
    'aria-invalid': Boolean(errores[campo]),
    'aria-describedby': errores[campo] ? campo + '-error' : undefined,
  });
  const aviso = (campo: string) => errores[campo] && <p className="nero-error" id={campo + '-error'} role="alert">{errores[campo]}</p>;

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
    const fallos: Record<string, string> = {};
    if (!/^\d{11}$/.test(datos.ruc)) fallos.numeroIdentificacion = 'El RUC debe tener exactamente 11 dígitos.';
    if (!datos.razonSocial) fallos.razonSocial = 'Introduce la razón social de la empresa.';
    if (!datos.administrador) fallos.nombreAdministrador = 'Introduce el nombre completo del administrador inicial.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.correo) || !event.currentTarget.querySelector<HTMLInputElement>('#correoAdministrador')?.validity.valid)
      fallos.correoAdministrador = 'Introduce un correo válido, por ejemplo nombre@empresa.test.';
    if (real && datos.zonaHoraria !== 'UTC' && !Intl.supportedValuesOf('timeZone').includes(datos.zonaHoraria))
      fallos.zonaHoraria = 'Selecciona una zona horaria de la lista, por ejemplo America/Lima.';
    setErrores(fallos);
    if (Object.keys(fallos).length) {
      event.currentTarget.querySelector<HTMLElement>('#' + Object.keys(fallos)[0])?.focus();
      return;
    }
    setOcupado(true); setError('');
    try {
    const resultado = await guardar(datos);
    if (resultado.error) {
      const campo = /RUC/.test(resultado.error) ? 'numeroIdentificacion' : /correo/.test(resultado.error)
        ? 'correoAdministrador' : /razón social/.test(resultado.error) ? 'razonSocial' : '';
      if (campo) setErrores({ [campo]: resultado.error });
      else setError(resultado.error);
      return;
    }
    if (resultado.id) router.push(`/plataforma/empresas/${resultado.id}`);
    } catch (e) {
      if (e instanceof ErrorHttp && e.status === 409) {
        const mensaje = 'El RUC o el correo ya está registrado. Revisa ambos datos.';
        setErrores({ numeroIdentificacion: mensaje, correoAdministrador: mensaje });
      } else if (e instanceof ErrorAlta && e.campos.length) {
        const mensajes: Record<string, string> = {
          ruc: 'El RUC debe tener 11 dígitos.', razonSocial: 'Introduce una razón social de hasta 200 caracteres.',
          nombreComercial: 'Usa hasta 160 caracteres.', moneda: 'Selecciona una moneda válida.',
          zonaHoraria: 'Selecciona una zona horaria válida.', nombreAdministrador: 'Introduce un nombre de hasta 200 caracteres.',
          correoAdministrador: 'Revisa el formato del correo del administrador.',
        };
        setErrores(Object.fromEntries(e.campos.map(campo => [
          campo === 'ruc' ? 'numeroIdentificacion' : campo === 'moneda' ? 'monedaBase' : campo, mensajes[campo],
        ])));
      } else setError(mensajeApi(e));
    } finally { setOcupado(false); }
  }

  return (
    <div className="empresa-fondo">
      <main className="empresa-pagina">
        <Link href="/plataforma/empresas" className="nero-enlace">← Volver a empresas</Link>
        <h1>Crear empresa</h1>
        <p>{real ? 'Registra la empresa y su administrador inicial pendientes de aceptación.' : 'Registra la empresa e invita a su administrador.'}</p>
        <p>* Campos obligatorios</p>

        <form noValidate onSubmit={crearEmpresa} onChange={event => {
          setError("");
          const campo = event.target.getAttribute('name') ?? '';
          setErrores(prev => {
            const copia = { ...prev };
            if (copia.numeroIdentificacion && copia.numeroIdentificacion === copia.correoAdministrador &&
                ['numeroIdentificacion','correoAdministrador'].includes(campo)) {
              delete copia.numeroIdentificacion;
              delete copia.correoAdministrador;
            }
            delete copia[campo];
            return copia;
          });
        }}>
          <fieldset>
            <legend>Datos de la empresa</legend>
            <div className="empresa-campos">
              <div>
                <label htmlFor="pais">País *</label>
                <select id="pais" name="pais" value={pais} onChange={event => setPais(event.target.value)} required>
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
                <input id="numeroIdentificacion" name="numeroIdentificacion" type="text" inputMode="numeric" pattern="[0-9]{11}" maxLength={11} title="Ingresa 11 dígitos para el RUC de prueba." placeholder="Ingresa el número" required {...atributos("numeroIdentificacion")} />
                {aviso("numeroIdentificacion")}
              </div>

              <div>
                <label htmlFor="razonSocial">Razón social *</label>
                <input id="razonSocial" name="razonSocial" type="text" placeholder="Nombre legal de la empresa" maxLength={real ? 200 : 160} required {...atributos("razonSocial")} />
                {aviso("razonSocial")}
              </div>

              <div>
                <label htmlFor="nombreComercial">Nombre comercial (opcional)</label>
                <input id="nombreComercial" name="nombreComercial" type="text" placeholder="Nombre del negocio" maxLength={160} {...atributos("nombreComercial")} />
                {aviso("nombreComercial")}
              </div>

              <div>
                <label htmlFor="monedaBase">Moneda base *</label>
                <select id="monedaBase" name="monedaBase" required {...atributos('monedaBase')}>
                  <option value="PEN">PEN — Sol peruano</option>
                </select>
                {aviso('monedaBase')}
              </div>
              {real && <div>
                <label htmlFor="zonaHoraria">Zona horaria *</label>
                <input key={pais} id="zonaHoraria" name="zonaHoraria" list="zonas" autoComplete="off"
                  defaultValue={sugerencias[pais]} placeholder="Buscar ciudad o zona" maxLength={100} required
                  onFocus={event => {
                    if (!zonas.length) setZonas(['UTC', ...Intl.supportedValuesOf('timeZone')]);
                    event.target.select();
                  }} {...atributos('zonaHoraria')} />
                <datalist id="zonas">{zonas.map(zona => <option key={zona} value={zona} />)}</datalist>
                {aviso('zonaHoraria')}
              </div>}
            </div>
          </fieldset>

          <fieldset>
            <legend>Administrador</legend>
            <div className="empresa-campos">
              <div>
                <label htmlFor="nombreAdministrador">Nombre completo *</label>
                <input id="nombreAdministrador" name="nombreAdministrador" type="text" placeholder="Nombre y apellidos" maxLength={real ? 200 : 120} required {...atributos("nombreAdministrador")} />
                {aviso("nombreAdministrador")}
              </div>

              <div>
                <label htmlFor="correoAdministrador">Correo electrónico *</label>
                <input id="correoAdministrador" name="correoAdministrador" type="email" placeholder="administrador@empresa.com" maxLength={254} required {...atributos("correoAdministrador")} />
                {aviso("correoAdministrador")}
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
