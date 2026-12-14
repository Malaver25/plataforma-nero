export function MarcaAcceso() {
  return <div className="nero-marca"><span aria-hidden="true">A</span> AYTANA</div>;
}

export function ComprobandoSesion() {
  return (
    <main className="nero-acceso">
      <div className="text-center">
        <MarcaAcceso />
        <div role="status" className="flex items-center justify-center gap-2 text-sm text-slate-600">
          <span aria-hidden="true" className="size-4 rounded-full border-2 border-nero-azul-suave border-t-nero-azul motion-safe:animate-spin" />
          Comprobando sesión…
        </div>
      </div>
    </main>
  );
}
