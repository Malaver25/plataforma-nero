import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function comprobarNormas(t, { admin, service, tokenA, a, b, org, headers, cookieA, cookieB, contexto, conceder, data }) {
  assert.equal((await admin.query('SELECT current_database() AS db')).rows[0].db,'aytana_test');
  const base = org + '/normas';
  const leer = (ruta='', Cookie=cookieA) => fetch(base+ruta,{headers:{Cookie}});
  const post = (ruta, body, Cookie=cookieA, h=headers) => fetch(base+ruta,{
    method:'POST', headers:{...h,Cookie}, body:JSON.stringify(body),
  });
  const alta = { membresiaId:a.membresia, nombre:'Gestión de calidad', tipo:'Norma', estado:'Activa', descripcion:'Ámbito\ncomercial' };
  let id;
  await t.test('Normas: sin permiso, sin sesión y sin CSRF',async()=>{
    assert.equal((await fetch(base)).status,401);
    assert.equal((await leer()).status,403);
    await conceder(a,'normas.consultar');
    assert.equal((await data(await leer())).total,0);
    assert.equal((await post('',alta)).status,403);
    await conceder(a,'normas.crear');
    assert.equal((await post('',alta,cookieA,{})).status,403);
    for(const cambios of [{empresaId:b.empresa},{tipo:'Otra'},{nombre:'  '},{estado:'Archivada'},{version:2}])
      assert.equal((await post('',{...alta,...cambios})).status,400);
    assert.equal((await post('',{...alta,membresiaId:b.membresia})).status,403);
  });
  await t.test('Normas: persistencia, estado, búsqueda y paginación',async()=>{
    const registro=(await data(await post('',alta))).norma;
    id=registro.id;
    assert.equal(registro.descripcion,alta.descripcion);
    assert.deepEqual((await data(await leer('/'+id))).norma,registro);
    assert.equal((await post('',{...alta,nombre:'Reducir residuos',tipo:'Objetivo',estado:'Inactiva'})).status,201);
    assert.equal((await data(await leer('?buscar=comercial&estado=Activa'))).total,1);
    assert.equal((await data(await leer('?estado=Inactiva'))).total,1);
    assert.equal((await data(await leer('?orden=nombre&limite=1&pagina=2'))).normas[0].tipo,'Objetivo');
    for(const filtro of ['?empresaId='+b.empresa,'?limite=0','?orden=empresa','?estado=Activo'])
      assert.equal((await leer(filtro)).status,400);
  });
  await t.test('Normas: aislamiento y versión concurrente',async()=>{
    await conceder(b,'normas.consultar','normas.editar');
    assert.equal((await data(await leer('',cookieB))).total,0);
    assert.equal((await leer('/'+id,cookieB)).status,404);
    const editar=(nombre,Cookie=cookieA,membresiaId=a.membresia)=>post('/'+id+'/editar',{...alta,nombre,membresiaId,version:1},Cookie);
    assert.equal((await editar('Ajeno',cookieB,b.membresia)).status,404);
    assert.equal((await editar('Sin permiso')).status,403);
    await conceder(a,'normas.editar');
    const cambios=await Promise.all(['Primero','Segundo'].map(v=>editar(v)));
    assert.deepEqual(cambios.map(r=>r.status).sort(),[200,409]);
    assert.equal((await data(await leer('/'+id))).norma.version,2);
    await contexto(a);
    try {
      const eventos = await admin.query(
        "SELECT accion FROM evento_auditoria WHERE empresa_id=$1 AND actor_membresia_id=$2 AND tipo_recurso='norma_objetivo' AND recurso_id=$3 ORDER BY accion",
        [a.empresa,a.membresia,id]);
      assert.deepEqual(eventos.rows.map(e=>e.accion),['normas.crear','normas.editar']);
    } finally { await admin.query('ROLLBACK'); }
    await service.conSesion(tokenA,randomUUID(),async tx=>{
      assert.equal(await tx.norma_objetivo.count({where:{empresa_id:a.empresa}}),2);
      const [p]=await tx.$queryRaw`SELECT has_table_privilege(current_user,'norma_objetivo','INSERT,UPDATE,DELETE') AS escribe`;
      assert.equal(p.escribe,false);
      await tx.$queryRaw`SELECT set_config('app.empresa_id',${b.empresa},true)`;
      assert.equal(await tx.norma_objetivo.count({where:{id}}),0);
      const [fila]=await tx.$queryRaw`SELECT resultado FROM public.operar_norma(${tokenA},'crear',NULL,NULL,'Inválido','Norma','Activa',NULL,gen_random_uuid())`;
      assert.equal(fila.resultado,'denegado');
    });
  });
  await t.test('Normas: permisos, unicidad por tipo, archivo, restauración y CSV filtrado',async()=>{
    const mover=(accion,version,Cookie=cookieA,membresiaId=a.membresia)=>post('/'+id+'/'+accion,{version,membresiaId},Cookie);
    assert.equal((await mover('archivar',2)).status,403);
    assert.equal((await leer('/exportar')).status,403);
    await conceder(a,'normas.archivar','normas.restaurar','normas.exportar');
    await conceder(b,'normas.crear','normas.archivar','normas.restaurar','normas.exportar');
    assert.equal((await mover('archivar',2,cookieB,b.membresia)).status,404);
    const nombre=(await data(await leer('/'+id))).norma.nombre;
    const copia={...alta,nombre};
    assert.equal((await post('',{...copia,tipo:'Objetivo'})).status,201);
    assert.equal((await post('',{...copia,membresiaId:b.membresia},cookieB)).status,201);
    assert.equal((await post('',{...copia,nombre:nombre.toUpperCase()})).status,409);
    const carrera=await Promise.all([mover('archivar',2),mover('archivar',2)]);
    assert.deepEqual(carrera.map(r=>r.status).sort(),[200,409]);
    assert.equal((await data(await leer('?archivados=true'))).total,1);
    const otro=(await data(await post('',copia))).norma;
    assert.equal((await mover('restaurar',3)).status,409);
    assert.equal((await post('/'+otro.id+'/archivar',{membresiaId:a.membresia,version:1})).status,200);
    assert.equal((await data(await mover('restaurar',3))).norma.archivado,false);
    const detalle=await data(await leer('/'+id));
    assert.equal(detalle.norma.version,4);
    assert.deepEqual(detalle.historial.map(e=>e.accion).sort(),['normas.archivar','normas.crear','normas.editar','normas.restaurar']);
    assert.equal((await post('',{...alta,nombre:'=Prueba CSV'})).status,201);
    const resp=await leer('/exportar?estado=Activa&limite=1');
    assert.equal(resp.status,200);
    assert.match(resp.headers.get('content-type'),/text\/csv/);
    const csv=await resp.text();
    assert.match(csv,/'=Prueba CSV/);
    assert.ok(!csv.includes('Reducir residuos'));
    assert.equal(csv.split(nombre).length,3);
    assert.ok(!(await (await leer('/exportar',cookieB)).text()).includes('Prueba CSV'));
  });
}
