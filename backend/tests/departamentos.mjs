import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function comprobarDepartamentos(t, {
  admin,service,tokenA,a,b,org,headers,cookieA,cookieB,contexto,conceder,data,s1,s2,ajena,
}) {
  assert.equal((await admin.query('SELECT current_database() AS db')).rows[0].db,'aytana_test');
  const base=org+'/departamentos';
  const leer=(ruta='', Cookie=cookieA)=>fetch(base+ruta,{ headers:{ Cookie, 'X-Empresa-Id':b.empresa } });
  const post=(ruta,body,Cookie=cookieA,h=headers)=>fetch(org+ruta,{method:'POST',headers:{...h,Cookie},body:JSON.stringify(body)});
  const alta={membresiaId:a.membresia,nombre:'Control de calidad',estado:'Activo',sedeId:s1.id,
    padreId:null,procesoId:null,responsableId:a.persona,descripcion:'Unidad técnica'};
  const crear=(d={})=>post('/departamentos',{...alta,...d});
  const editar=(id,d)=>post('/departamentos/'+id+'/editar',{...alta,version:1,...d});
  const baja=(id,version=1)=>post('/departamentos/'+id+'/eliminar',{membresiaId:a.membresia,version});
  const ficha=async id=>(await data(await leer('/'+id))).departamento;
  const total=async ()=>(await data(await fetch(org,{headers:{Cookie:cookieA}}))).organizacion.totalDepartamentos;
  const permisos=['departamentos.consultar','departamentos.crear','departamentos.editar','departamentos.eliminar'];
  let raiz,hijo,otro,proceso,externo;
  await t.test('permisos por operación, CSRF y opciones mínimas',async()=>{
    assert.equal((await fetch(base)).status,401);
    assert.equal((await leer()).status,403);
    assert.equal(await total(),undefined);
    await conceder(a,permisos[0]);
    assert.equal((await leer('/opciones')).status,403);
    assert.equal((await crear()).status,403);
    await conceder(a,permisos[1]);
    assert.equal((await post('/departamentos',alta,cookieA,{})).status,403);
    assert.equal((await crear({membresiaId:b.membresia})).status,403);
    const opciones=await data(await leer('/opciones'));
    assert.deepEqual(opciones.responsables,[{id:a.persona,nombre:'Persona Norte'}]);
    assert.ok(!opciones.sedes.some(s=>s.id===ajena.id));
    assert.equal(await total(),0);
  });
  await t.test('unicidad concurrente por sede, integridad, persistencia y recuentos',async()=>{
    proceso=(await data(await post('/procesos',{membresiaId:a.membresia,nombre:'Inspección',sedeId:s1.id,tipo:'apoyo',descripcion:null}))).proceso;
    const respuestas=await Promise.all([crear({procesoId:proceso.id}),crear({nombre:' CONTROL  de calidad ',procesoId:proceso.id})]);
    assert.deepEqual(respuestas.map(r=>r.status).sort(),[201,409]);
    raiz=(await data(respuestas.find(r=>r.ok))).departamento;
    assert.deepEqual(await ficha(raiz.id),raiz);
    assert.equal(raiz.proceso.id,proceso.id);
    assert.equal((await editar(raiz.id,{})).status,403);
    assert.equal((await baja(raiz.id)).status,403);
    await conceder(a,...permisos.slice(2));
    otro=(await data(await crear({sedeId:s2.id}))).departamento;
    hijo=(await data(await crear({nombre:'Supervisión',padreId:raiz.id}))).departamento;
    assert.equal(await total(),3);
    assert.equal((await ficha(raiz.id)).totalHijos,1);
    assert.equal((await data(await leer('?buscar=superv&limite=1'))).departamentos[0].id,hijo.id);
    assert.equal((await data(await leer('?pagina=2&limite=1'))).pagina,2);
    assert.equal((await leer('?empresaId='+b.empresa)).status,400);
    for(const d of [{nombre:' '},{estado:'Otro'},{empresaId:b.empresa},{sedeId:ajena.id},{responsableId:b.persona},
      {padreId:otro.id},{procesoId:proceso.id,sedeId:s2.id}]) assert.equal((await crear(d)).status,400);
    assert.equal((await editar(raiz.id,{padreId:raiz.id})).status,400);
    assert.equal((await editar(raiz.id,{padreId:hijo.id})).status,400);
    assert.equal((await editar(raiz.id,{sedeId:s2.id})).status,409);
    assert.equal((await baja(raiz.id)).status,409);
    assert.equal((await post('/procesos/'+proceso.id+'/eliminar',{membresiaId:a.membresia,version:1})).status,409);
    assert.equal((await post('/procesos/'+proceso.id+'/editar',{membresiaId:a.membresia,version:1,nombre:'Otra',tipo:'apoyo',descripcion:null,sedeId:s2.id})).status,409);
    const sola=(await data(await post('/sedes',{membresiaId:a.membresia,denominacion:'Sede aislada',acronimo:null,direccion:null,localidad:null,provincia:null,pais:null}))).sede;
    const unico=(await data(await crear({sedeId:sola.id}))).departamento;
    assert.equal((await post('/sedes/'+sola.id+'/eliminar',{membresiaId:a.membresia,version:1})).status,409);
    assert.equal((await baja(unico.id)).status,204);
  });
  await t.test('dos empresas con permisos, RLS y referencias ajenas',async()=>{
    await conceder(b,...permisos);
    const datos={...alta,membresiaId:b.membresia,sedeId:ajena.id,responsableId:b.persona};
    externo=(await data(await post('/departamentos',datos,cookieB))).departamento;
    assert.equal((await leer('/'+raiz.id,cookieB)).status,404);
    assert.equal((await editar(externo.id,{})).status,404);
    assert.equal((await baja(externo.id)).status,404);
    assert.equal((await crear({padreId:externo.id})).status,400);
    assert.equal((await post('/departamentos',{...datos,procesoId:proceso.id},cookieB)).status,400);
    await service.conSesion(tokenA,randomUUID(),async tx=>{
      assert.equal(await tx.departamento.count({where:{empresa_id:b.empresa}}),0);
      const [priv]=await tx.$queryRaw`SELECT has_table_privilege(current_user,'departamento','INSERT,UPDATE,DELETE') AS escribe`;
      assert.equal(priv.escribe,false);
      await tx.$queryRaw`SELECT set_config('app.empresa_id',${b.empresa},true)`;
      const [r]=await tx.$queryRaw`SELECT resultado FROM public.operar_departamento(${tokenA},'eliminar',${externo.id}::uuid,1,NULL,NULL,NULL,NULL,NULL,NULL,NULL,gen_random_uuid())`;
      assert.equal(r.resultado,'denegado');
    });
  });
  await t.test('carrera entre superiores, versión obsoleta, archivado, auditoría y liberación de nombre',async()=>{
    const ediciones=await Promise.all(['A','B'].map(nombre=>editar(hijo.id,{nombre,estado:'Inactivo',padreId:null})));
    assert.deepEqual(ediciones.map(r=>r.status).sort(),[200,409]);
    assert.equal((await ficha(hijo.id)).estado,'Inactivo');
    const cruce=await Promise.all([editar(raiz.id,{padreId:hijo.id}),editar(hijo.id,{version:2,nombre:'Sub',padreId:raiz.id})]);
    assert.deepEqual(cruce.map(r=>r.status).sort(),[200,400]);
    const hoja=cruce[0].ok?raiz.id:hijo.id;
    const padre=cruce[0].ok?hijo.id:raiz.id;
    const version=(await ficha(hoja)).version;
    assert.equal((await baja(hoja,version-1)).status,409);
    assert.equal((await baja(hoja,version)).status,204);
    assert.equal((await leer('/'+hoja)).status,404);
    assert.equal((await ficha(padre)).totalHijos,0);
    assert.equal((await baja(padre,(await ficha(padre)).version)).status,204);
    assert.equal((await crear({padreId:padre})).status,400);
    assert.equal((await crear()).status,201);
    await contexto(a);
    const acciones=await admin.query("SELECT DISTINCT accion FROM evento_auditoria WHERE empresa_id=$1 AND actor_membresia_id=$2 AND tipo_recurso='departamento' ORDER BY accion",[a.empresa,a.membresia]);
    assert.deepEqual(acciones.rows.map(r=>r.accion),permisos.slice(1));
    await admin.query('COMMIT');
  });
}
