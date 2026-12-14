"use client";

import { MarcaAcceso } from "@/componentes/estructura/comprobando-sesion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from 'react';
import { useAccesoApi } from '@/contexto/acceso-api';
import { mensajeApi, modo } from '@/api/cliente';

export default function LoginPage() {
  const router = useRouter();
  const acceso = useAccesoApi();
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false);
  async function entrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (modo === 'demo') { router.push('/gestion'); return; }
    const form = event.currentTarget, datos = new FormData(form);
    setOcupado(true); setError('');
    try { await acceso!.iniciar(String(datos.get('correo')), String(datos.get('clave')), datos.get('ambito') === 'empresarial' ? 'empresarial' : 'global'); }
    catch (e) { setError(mensajeApi(e)); }
    finally { const clave = form.elements.namedItem('clave'); if (clave instanceof HTMLInputElement) clave.value = ''; setOcupado(false); }
  }

  return (
    <main className="nero-acceso">
      <section className="nero-tarjeta">
        <MarcaAcceso />
        <h1>La gestión de tu organización</h1>
        <p>Organiza sedes, procesos y personas en un mismo espacio.</p>

        {acceso?.activada && <p role="status">Cuenta activada. Inicia sesión con el correo invitado y tu nueva contraseña.</p>}
        <form onSubmit={entrar}>
          {modo === 'api' && <div className="nero-campo">
            <label htmlFor="ambito">Tipo de acceso</label>
            <select id="ambito" name="ambito" defaultValue={acceso?.activada ? "empresarial" : "global"}>
              <option value="global">Administración global</option>
              <option value="empresarial">Empresa</option>
            </select>
          </div>}
          <div className="nero-campo">
            <label htmlFor="correo">Correo electrónico</label>
            <input id="correo" name="correo" type="email" placeholder="tu@empresa.com" autoComplete="username" maxLength={254} required />
          </div>
          <div className="nero-campo">
            <label htmlFor="clave">Contraseña</label>
            <input id="clave" name="clave" type="password" placeholder={modo === 'demo' ? 'Introduce una contraseña ficticia' : 'Introduce tu contraseña'} autoComplete={modo === 'demo' ? 'off' : 'current-password'} maxLength={256} required />
          </div>
          {error && <p role="alert" className="nero-error">{error}</p>}
          <button className="nero-boton" type="submit" disabled={ocupado}>{ocupado ? 'Iniciando sesión…' : 'Iniciar sesión'}</button>
        </form>

        <p className="nero-pie">El acceso a las empresas se realiza por invitación.</p>
        {modo === 'demo' ? <><div className="nero-acciones">
          <Link href="/plataforma" className="nero-enlace">Ver administración de plataforma →</Link>
        </div>
        <div className="recuperarContraseña">
          <Link href="/recuperar-contrasena" className="nero-enlace">Recuperar contraseña</Link>
        </div></> : null}
      </section>
    </main>
  );
}
