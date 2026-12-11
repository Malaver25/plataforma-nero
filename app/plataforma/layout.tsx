import EstructuraAplicacion from "@/componentes/estructura/estructura-aplicacion";
import { modo } from '@/api/cliente';

export default function PlataformaLayout({ children }: { children: React.ReactNode }) {
  return (
    <EstructuraAplicacion area="plataforma">
      <div className="nero-contenido">
        <p className="nero-demo">{modo === 'api' ? 'Modo API · Empresas almacenadas en PostgreSQL. Invitaciones y módulos empresariales todavía no conectados.' : 'Vista previa · Datos ficticios. Los cambios se guardan en este navegador; no se envían correos.'}</p>
        {children}
      </div>
    </EstructuraAplicacion>
  );
}
