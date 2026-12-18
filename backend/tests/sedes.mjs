import { comprobarNormas } from './normas.mjs';
import { comprobarActivos } from './activos.mjs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { comprobarProcesos } from './procesos.mjs';

// Reutiliza las sesiones y el servidor aislado de autenticacion.test.mjs.
export async function comprobarSedes(t, { admin, service, usuarios, base, headers, cookieA, cookieB, tokenA }) {
  assert.equal((await admin.query('SELECT current_database() AS db')).rows[0].db, 'aytana_test');
  const [a,b] = usuarios;
  const org = base.replace(/auth$/, 'organizacion');
  const leer = (ruta='', Cookie=cookieA) => fetch(org+'/sedes'+ruta,{headers:{Cookie,'X-Empresa-Id':b.empresa}});
  const escribir = (ruta,datos,Cookie=cookieA,h=headers) => fetch(org+'/sedes'+ruta,{
    method:'POST',headers:{...h,Cookie},body:JSON.stringify(datos),
  });
  const data = async r => { assert.ok(r.ok,'HTTP '+r.status); return (await r.json()).data; };
  const total = async () => (await data(await fetch(org,{headers:{Cookie:cookieA}}))).organizacion.totalSedes;
  const contexto = async u => {
    await admin.query('BEGIN');
    await admin.query("SELECT set_config('app.empresa_id',$1,true)",[u.empresa]);
  };
  async function conceder(u,...codigos) {
    await contexto(u);
    const r = await admin.query('INSERT INTO rol_empresarial_permiso(empresa_id,rol_empresarial_id,permiso_id) SELECT $1,$2,id FROM permiso WHERE codigo=ANY($3::text[])',[u.empresa,u.rol,codigos]);
    assert.equal(r.rowCount,codigos.length);
    await admin.query('COMMIT');
  }
  const alta = { membresiaId:a.membresia, denominacion:'Sede Norte', acronimo:'SN', direccion:'Avenida 1', localidad:'Centro', provincia:'Lima', pais:'Perú' };
  let id, otra;
  await t.test('operaciones directas sin permisos, CSRF y campos manipulados', async () => {
    assert.equal((await leer('','')).status,401);
    assert.equal((await leer()).status,403);
    assert.equal((await escribir('',alta)).status,403);
    await conceder(a,'organizacion.consultar');
    assert.equal(await total(),undefined);
    await conceder(a,'sedes.consultar');
    assert.equal(await total(),0);
    assert.equal((await escribir('',alta)).status,403);
    await conceder(a,'sedes.crear');
    assert.equal((await escribir('',alta,cookieA,{})).status,403);
    assert.equal((await escribir('',{...alta,membresiaId:b.membresia})).status,403);
    for(const extra of [{empresaId:b.empresa},{denominacion:'  '},{direccion:'x'.repeat(251)},{archivado_en:null}])
      assert.equal((await escribir('',{...alta,...extra})).status,400);
    for(const filtro of ['?empresaId='+b.empresa,'?pagina=0','?limite=101','/invalido']) assert.equal((await leer(filtro)).status,400);
  });
  await t.test('alta simultánea, unicidad y persistencia', async () => {
    const altas = await Promise.all([escribir('',alta),escribir('',{...alta,denominacion:' SEDE   norte '})]);
    assert.deepEqual(altas.map(r=>r.status).sort(),[201,409]);
    const sede = (await data(altas.find(r=>r.ok))).sede;
    id=sede.id;
    assert.deepEqual((await data(await leer('/'+id))).sede,sede);
    assert.equal(sede.pais,'Perú');
    assert.equal((await escribir('/'+id+'/editar',{...alta,version:1})).status,403);
    assert.equal((await escribir('/'+id+'/eliminar',{membresiaId:a.membresia,version:1})).status,403);
    otra=(await data(await escribir('',{...alta,denominacion:'Sur',direccion:'Oficina 2'}))).sede.id;
    const pagina=await data(await leer('?pagina=2&limite=1'));
    assert.equal(pagina.total,2); assert.equal(pagina.sedes.length,1); assert.equal(pagina.pagina,2);
    assert.equal((await data(await leer('?buscar=oficina'))).sedes[0].id,otra);
    assert.equal((await data(await leer('?buscar=%25'))).total,0);
    assert.equal(await total(),2);
  });
  await t.test('aislamiento incluso con permisos equivalentes y contexto SQL alterado',async()=>{
    await conceder(b,'sedes.consultar','sedes.crear','sedes.editar','sedes.eliminar');
    const propia={...alta,membresiaId:b.membresia};
    assert.equal((await escribir('',propia,cookieB)).status,201);
    assert.equal((await data(await leer('',cookieB))).total,1);
    assert.equal((await leer('/'+id,cookieB)).status,404);
    assert.equal((await escribir('/'+id+'/editar',{...propia,version:1},cookieB)).status,404);
    assert.equal((await escribir('/'+id+'/eliminar',{membresiaId:b.membresia,version:1},cookieB)).status,404);
    await service.conSesion(tokenA,randomUUID(),async tx=>{
      assert.equal(await tx.sede.count({where:{empresa_id:b.empresa}}),0);
      await tx.$queryRaw`SELECT set_config('app.empresa_id',${b.empresa},true)`;
      const [intento]=await tx.$queryRaw`SELECT resultado FROM public.operar_sede(${tokenA},'crear',NULL,NULL,'No permitido',NULL,NULL,NULL,NULL,NULL,gen_random_uuid())`;
      assert.equal(intento.resultado,'denegado');
    });
  });
  await t.test('edición concurrente, archivado, auditoría y recuento',async()=>{
    await conceder(a,'sedes.editar','sedes.eliminar');
    const editar=nombre=>escribir('/'+id+'/editar',{...alta,denominacion:nombre,version:1});
    assert.equal((await editar('sur')).status,409);
    const carrera=await Promise.all([editar('Actualizada'),editar('Actualizada')]);
    assert.deepEqual(carrera.map(r=>r.status).sort(),[200,409]);
    const actual=(await data(await leer('/'+id))).sede;
    assert.equal(actual.denominacion,'Actualizada'); assert.equal(actual.version,2);
    const eliminar=version=>escribir('/'+id+'/eliminar',{membresiaId:a.membresia,version});
    assert.equal((await eliminar(1)).status,409);
    assert.equal((await eliminar(2)).status,204);
    assert.equal((await leer('/'+id)).status,404);
    assert.equal(await total(),1);
    await contexto(a);
    const eventos=await admin.query("SELECT accion FROM evento_auditoria WHERE empresa_id=$1 AND actor_membresia_id=$2 AND recurso_id=$3 ORDER BY accion",[a.empresa,a.membresia,id]);
    assert.deepEqual(eventos.rows.map(e=>e.accion),['sedes.crear','sedes.editar','sedes.eliminar']);
    await assert.rejects(admin.query("INSERT INTO puesto(id,empresa_id,sede_id,nombre) VALUES(gen_random_uuid(),$1,$2,'Fixture')",[a.empresa,id]),{code:'23503'});
    await admin.query('ROLLBACK');
    assert.equal((await escribir('',{...alta,denominacion:'Actualizada'})).status,201);
  });
  await t.test('dependencias de procesos y puestos impiden archivar sin cascada',async()=>{
    const tercero=(await data(await escribir('',{...alta,denominacion:'Central'}))).sede.id;
    await contexto(a);
    await admin.query("INSERT INTO proceso(id,empresa_id,sede_id,nombre,tipo) VALUES(gen_random_uuid(),$1,$2,'Fixture','operativo')",[a.empresa,otra]);
    await admin.query("INSERT INTO puesto(id,empresa_id,sede_id,nombre) VALUES(gen_random_uuid(),$1,$2,'Fixture')",[a.empresa,tercero]);
    await admin.query('COMMIT');
    for(const sede of [otra,tercero]) {
      const r=await escribir('/'+sede+'/eliminar',{membresiaId:a.membresia,version:1});
      assert.equal(r.status,409); assert.equal((await r.json()).error.codigo,'SEDE_VINCULADA');
      assert.equal((await data(await leer('/'+sede))).sede.conDependencias,true);
    }
  });
  await t.test('Personalización de inicio aislada y edición reservada al administrador inicial', async()=>{
    const ruta=org+'/personalizacion';
    const inicio=(Cookie)=>fetch(ruta+'/inicio',{headers:{Cookie}});
    assert.equal((await fetch(ruta+'/inicio')).status,401);
    assert.equal((await fetch(ruta,{headers:{Cookie:cookieA}})).status,403);
    await contexto(a);
    await admin.query('INSERT INTO preferencia_interfaz_empresa(empresa_id,mostrar_paneles) VALUES($1,false)',[a.empresa]);
    await admin.query('COMMIT');
    assert.deepEqual(await data(await inicio(cookieA)),{paneles:false,indicadores:true});
    assert.deepEqual(await data(await inicio(cookieB)),{paneles:true,indicadores:true});
    assert.equal((await fetch(ruta+'/inicio?empresaId='+a.empresa,{headers:{Cookie:cookieB}})).status,400);
    await conceder(a,'personalizacion.consultar','personalizacion.editar');
    const body=JSON.stringify({membresiaId:a.membresia,paneles:true,indicadores:true,version:1});
    for(const h of [{},headers]) assert.equal((await fetch(ruta+'/editar',{method:'POST',headers:{...h,Cookie:cookieA},body})).status,403);
    await service.conSesion(tokenA,randomUUID(),async tx=>{
      assert.equal(await tx.preferencia_interfaz_empresa.count({where:{empresa_id:b.empresa}}),0);
      const [p]=await tx.$queryRaw`SELECT has_table_privilege(current_user,'preferencia_interfaz_empresa','INSERT,UPDATE,DELETE') AS escribe`;
      assert.equal(p.escribe,false);
    });
  });
  await t.test('Normas y objetivos de la empresa', t => comprobarNormas(t, {
    admin, service, tokenA, a, b, org, headers, cookieA, cookieB, contexto, conceder, data,
  }));
  await t.test('Activos de la empresa', t => comprobarActivos(t, {
    admin, service, tokenA, a, b, org, headers, cookieA, cookieB, contexto, conceder, data, sedes: leer, archivada: id,
  }));
  await t.test('Procesos sobre sedes de ambas empresas', t => comprobarProcesos(t, {
    admin, service, tokenA, a, b, org, headers, cookieA, cookieB, contexto, conceder, data, sedes: leer, archivada: id,
  }));
}
