"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();

  return (
    <main className="nero-acceso">
      <section className="nero-tarjeta">
        <div className="nero-marca"><span aria-hidden="true">N</span> NERO Gestión</div>
        <h1>La gestión de tu organización</h1>
        <p>Organiza sedes, procesos y personas en un mismo espacio.</p>

        <form onSubmit={(event) => { event.preventDefault(); router.push("/gestion"); }}>
          <div className="nero-campo">
            <label htmlFor="correo">Correo electrónico</label>
            <input id="correo" type="email" placeholder="tu@empresa.com" autoComplete="username" required />
          </div>
          <div className="nero-campo">
            <label htmlFor="clave">Contraseña</label>
            <input id="clave" type="password" placeholder="Introduce una contraseña ficticia" autoComplete="off" required />
          </div>
          <button className="nero-boton" type="submit">Iniciar sesión</button>
        </form>

        <p className="nero-pie">El acceso a las empresas se realiza por invitación.</p>
        <div className="nero-acciones">
          <Link href="/plataforma" className="nero-enlace">Ver administración de plataforma →</Link>
        </div>
        <div className="recuperarContraseña">
          <Link href="/recuperar-contraseña" className="nero-enlace">Recuperar contraseña</Link>
        </div>
      </section>
    </main>
  );
}
