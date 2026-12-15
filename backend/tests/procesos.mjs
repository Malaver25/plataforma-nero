import { comprobarDepartamentos } from './departamentos.mjs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function comprobarProcesos(t, { admin, service, tokenA, a, b, org, headers, cookieA, cookieB, contexto, conceder, data, sedes, archivada }) {
  assert.equal((await admin.query('SELECT current_database() AS db')).rows[0].db,'aytana_test');
  const leer = (ruta='', Cookie=cookieA) => fetch(org+'/procesos'+ruta, { headers:{ Cookie, 'X-Empresa-Id':b.empresa } });
  const post = (ruta,datos,Cookie=cookieA,h=headers) => fetch(org+'/procesos'+ruta,{
    method:'POST',headers:{...h,Cookie},body:JSON.stringify(datos),
  });
  const total = async () => (await data(await fetch(org,{headers:{Cookie:cookieA}}))).organizacion.totalProcesos;
  const [s1,s2] = (await data(await sedes())).sedes;
  const ajena = (await data(await sedes('',cookieB))).sedes[0];
  const alta = { membresiaId:a.membresia, sedeId:s1.id, nombre:'Control interno', descripcion:'Revisión', tipo:'estrategico' };
  const crear = cambios => post('',{...alta,...cambios});
  const editar = (id,cambios={}) => post('/'+id+'/editar',{...alta,version:1,...cambios});
  const baja = (id,version=1) => post('/'+id+'/eliminar',{membresiaId:a.membresia,version});
  const ficha = async id => (await data(await leer('/'+id))).proceso;
  const permisos = ['procesos.consultar','procesos.crear','procesos.editar','procesos.eliminar'];
  let id, previo;
  await t.test('autorización directa, alcance de recuentos y validación estricta',async()=>{
    assert.equal((await leer('','')).status,401);
    assert.equal((await leer()).status,403);
    assert.equal(await total(),undefined);
    assert.equal(s1.totalProcesos,undefined);
    await conceder(a,permisos[0]);
    previo=await total();
    assert.equal((await crear()).status,403);
    await conceder(a,permisos[1]);
    assert.equal((await post('',alta,cookieA,{})).status,403);
    assert.equal((await crear({membresiaId:b.membresia})).status,403);
    for (const cambios of [{nombre:' '},{tipo:'otro'},{descripcion:'a'.repeat(2001)},{sedeId:archivada},
      {sedeId:ajena.id},{sedeId:randomUUID()},{empresaId:b.empresa},{padreId:randomUUID()},{adjuntoArchivoId:randomUUID()}])
      assert.equal((await crear(cambios)).status,400);
    for(const ruta of ['?pagina=0','?limite=200','?empresaId='+b.empresa,'/invalido']) assert.equal((await leer(ruta)).status,400);
  });
  await t.test('alta concurrente, paginación y búsqueda por tipo y sede',async()=>{
    const altas=await Promise.all([crear(),crear({nombre:' CONTROL   interno ',sedeId:s2.id})]);
    assert.deepEqual(altas.map(r=>r.status).sort(),[201,409]);
    const proceso=(await data(altas.find(r=>r.ok))).proceso;
    id=proceso.id;
    assert.deepEqual(await ficha(id),proceso);
    assert.equal((await editar(id)).status,403);
    assert.equal((await baja(id)).status,403);
    assert.equal(await total(),previo+1);
    assert.equal((await data(await leer('?pagina=2&limite=1'))).pagina,2);
    for(const buscar of ['control','Estratégico','Revisión',proceso.sede.denominacion]){
      assert.ok((await data(await leer('?buscar='+encodeURIComponent(buscar)))).procesos.some(p=>p.id===id));
    }
    assert.equal((await data(await leer('?buscar=%25'))).total,0);
    await conceder(a,permisos[2],permisos[3]);
  });
  await t.test('dos empresas con los mismos permisos, sede ajena y contexto SQL alterado',async()=>{
    await conceder(b,...permisos);
    const datosB={...alta,membresiaId:b.membresia,sedeId:ajena.id};
    assert.equal((await post('',datosB,cookieB)).status,201);
    assert.equal((await data(await leer('',cookieB))).total,1);
    assert.equal((await leer('/'+id,cookieB)).status,404);
    assert.equal((await post('/'+id+'/editar',{...datosB,version:1},cookieB)).status,404);
    assert.equal((await post('/'+id+'/eliminar',{membresiaId:b.membresia,version:1},cookieB)).status,404);
    assert.equal((await editar(id,{sedeId:ajena.id})).status,400);
    await service.conSesion(tokenA,randomUUID(),async tx=>{
      assert.equal(await tx.proceso.count({where:{empresa_id:b.empresa}}),0);
      await tx.$queryRaw`SELECT set_config('app.empresa_id',${b.empresa},true)`;
      const [intento]=await tx.$queryRaw`SELECT resultado FROM public.operar_proceso(${tokenA},'crear',NULL,NULL,'Inválido',${ajena.id}::uuid,'apoyo',NULL,gen_random_uuid())`;
      assert.equal(intento.resultado,'denegado');
    });
  });
  await t.test('edición concurrente, cambio de sede, archivado y auditoría',async()=>{
    const ruta='/'+s2.id;
    const editarSede=()=>editar(id,{nombre:'Revisado',sedeId:s2.id,tipo:'apoyo'});
    const resultados=await Promise.all([editarSede(),editarSede()]);
    assert.deepEqual(resultados.map(r=>r.status).sort(),[200,409]);
    assert.equal((await ficha(id)).sede.id,s2.id);
    assert.equal((await data(await sedes(ruta))).sede.totalProcesos,1);
    assert.equal((await baja(id)).status,409);
    assert.equal((await baja(id,2)).status,204);
    assert.equal((await leer('/'+id)).status,404);
    assert.equal(await total(),previo);
    assert.equal((await data(await sedes(ruta))).sede.totalProcesos,0);
    await contexto(a);
    const eventos=await admin.query('SELECT accion FROM evento_auditoria WHERE empresa_id=$1 AND actor_membresia_id=$2 AND recurso_id=$3 ORDER BY accion',[a.empresa,a.membresia,id]);
    assert.deepEqual(eventos.rows.map(e=>e.accion),['procesos.crear','procesos.editar','procesos.eliminar']);
    assert.ok((await admin.query('SELECT archivado_en FROM proceso WHERE id=$1',[id])).rows[0].archivado_en);
    await assert.rejects(admin.query("INSERT INTO proceso(id,empresa_id,sede_id,padre_id,nombre,tipo) VALUES(gen_random_uuid(),$1,$2,$3,'Hijo','apoyo')",[a.empresa,s1.id,id]),{code:'23503'});
    await admin.query('ROLLBACK');
  });
  await t.test('jerarquía y adjunto conservados, bloqueo por hijos y por puestos',async()=>{
    const padre=(await data(await crear({nombre:'Revisado'}))).proceso.id;
    const hijo=randomUUID(), archivo=randomUUID();
    await contexto(a);
    await admin.query("INSERT INTO archivo(id,empresa_id,clave_objeto,nombre_original,mime_declarado,tamano_bytes,estado,subido_por_cuenta_id) VALUES($1,$2,$3,'Prueba','text/plain',0,'pendiente',$4)",[archivo,a.empresa,randomUUID(),a.cuenta]);
    await admin.query("INSERT INTO proceso(id,empresa_id,sede_id,padre_id,nombre,tipo,adjunto_archivo_id) VALUES($1,$2,$3,$4,'Hijo','apoyo',$5)",[hijo,a.empresa,s1.id,padre,archivo]);
    await admin.query('COMMIT');
    assert.equal((await baja(padre)).status,409);
    assert.equal((await editar(padre,{sedeId:s2.id})).status,409);
    assert.equal((await editar(hijo,{sedeId:s2.id})).status,409);
    assert.equal((await editar(hijo,{nombre:'Hijo editado'})).status,200);
    assert.equal((await ficha(hijo)).conAdjunto,true);
    await contexto(a);
    const registro=(await admin.query('SELECT padre_id,adjunto_archivo_id FROM proceso WHERE id=$1',[hijo])).rows[0];
    assert.deepEqual(registro,{padre_id:padre,adjunto_archivo_id:archivo});
    const puesto=randomUUID();
    await admin.query("INSERT INTO puesto(id,empresa_id,sede_id,nombre) VALUES($1,$2,$3,'Puesto de prueba')",[puesto,a.empresa,s1.id]);
    await admin.query("INSERT INTO puesto_proceso(empresa_id,puesto_id,proceso_id) VALUES($1,$2,$3)",[a.empresa,puesto,hijo]);
    await admin.query('COMMIT');
    assert.equal((await baja(hijo,2)).status,409);
  });
  await t.test('Departamentos', t => comprobarDepartamentos(t, {
    admin,service,tokenA,a,b,org,headers,cookieA,cookieB,contexto,conceder,data,s1,s2,ajena,
  }));
  await t.test('retirar consulta de sedes corta el acceso en una sesión existente',async()=>{
    await contexto(b);
    const revocada=await admin.query("DELETE FROM rol_empresarial_permiso WHERE empresa_id=$1 AND rol_empresarial_id=$2 AND permiso_id=(SELECT id FROM permiso WHERE codigo='sedes.consultar')",[b.empresa,b.rol]);
    assert.equal(revocada.rowCount,1);
    await admin.query('COMMIT');
    assert.equal((await leer('',cookieB)).status,403);
    assert.equal((await post('',{...alta,membresiaId:b.membresia,sedeId:ajena.id,nombre:'Otro'},cookieB)).status,403);
  });
}
