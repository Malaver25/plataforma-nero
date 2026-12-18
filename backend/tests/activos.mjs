import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function comprobarActivos(t, {
  admin,service,tokenA,a,b,org,headers,cookieA,cookieB,contexto,conceder,data,sedes,archivada,
}) {
  assert.equal((await admin.query('SELECT current_database() AS db')).rows[0].db,'aytana_test');
  const base=org+'/activos';
  const leer=(ruta='', Cookie=cookieA)=>fetch(base+ruta,{headers:{Cookie,'X-Empresa-Id':b.empresa}});
  const post=(ruta,body,Cookie=cookieA,h=headers)=>fetch(org+ruta,{method:'POST',headers:{...h,Cookie},body:JSON.stringify(body)});
  const crear=(d={})=>post('/activos',{...alta,...d});
  const editar=(id,d={})=>post('/activos/'+id+'/editar',{...alta,version:1,...d});
  const baja=(id,version=1)=>post('/activos/'+id+'/eliminar',{membresiaId:a.membresia,version});
  const ficha=async id=>(await data(await leer('/'+id))).activo;
  const total=async ()=>(await data(await fetch(org,{headers:{Cookie:cookieA}}))).organizacion.totalActivos;
  const permisos=['activos.consultar','activos.crear','activos.editar','activos.eliminar'];
  const sedeOtra=(await data(await sedes('',cookieB))).sedes[0].id;
  const propia=(await data(await sedes())).sedes[0].id;
  const sede=(await data(await post('/sedes',{membresiaId:a.membresia,denominacion:'Z almacén',direccion:null,
    pais:null,provincia:null,localidad:null,acronimo:null}))).sede;
  async function puesto(u,sedeId,archivado=false){
    const id=randomUUID();
    await contexto(u);
    await admin.query("INSERT INTO puesto(id,empresa_id,sede_id,nombre,archivado_en) VALUES($1,$2,$3,'Custodia', $4)",[id,u.empresa,sedeId,archivado?new Date():null]);
    await admin.query('COMMIT');
    return id;
  }
  const propietario=await puesto(a,propia), externo=await puesto(b,sedeOtra), antiguo=await puesto(a,propia,true);
  const alta={membresiaId:a.membresia,nombre:'Almacén técnico',estado:'Activo',sedeId:sede.id,codigo:'EQ 01',
    tipo:'Tecnología',clasificacion:'Interna',responsableId:a.persona,puestoPropietarioId:propietario,
    descripcion:'Planta 5',configuracionActivo:'Modo local\nAjuste A'};
  let id;
  await t.test('Activos: autorización, CSRF, filtros y selector mínimo',async()=>{
    assert.equal((await fetch(base)).status,401);
    assert.equal((await leer()).status,403);
    assert.equal(await total(),undefined);
    await conceder(a,permisos[0]);
    assert.equal((await leer('/opciones')).status,403);
    assert.equal((await crear()).status,403);
    await conceder(a,permisos[1]);
    assert.equal((await post('/activos',alta,cookieA,{})).status,403);
    assert.equal((await crear({membresiaId:b.membresia})).status,403);
    const opciones=await data(await leer('/opciones'));
    assert.deepEqual(opciones.responsables,[{id:a.persona,nombre:'Persona Norte'}]);
    assert.deepEqual(opciones.puestos.find(p=>p.id===propietario),{id:propietario,nombre:'Custodia'});
    assert.ok(!opciones.puestos.some(p=>p.id===antiguo||p.id===externo));
    assert.ok(opciones.puestos.every(p=>Object.keys(p).sort().join(',')==='id,nombre'));
    assert.ok(!opciones.sedes.some(s=>s.id===sedeOtra));
    assert.equal(await total(),0);
    for (const q of ['?pagina=0','?limite=101','?empresaId='+b.empresa,'/invalido']) assert.equal((await leer(q)).status,400);
  });
  await t.test('Activos: alta concurrente, campos independientes, referencias inválidas y paginación',async()=>{
    const altas=await Promise.all([crear(),crear({codigo:' eq   01 '})]);
    assert.deepEqual(altas.map(r=>r.status).sort(),[201,409]);
    const nuevo=(await data(altas.find(r=>r.ok))).activo;
    id=nuevo.id;
    assert.deepEqual(await ficha(id),nuevo);
    assert.equal(nuevo.configuracionActivo,alta.configuracionActivo);
    assert.equal(nuevo.puestoPropietario.id,propietario);
    assert.equal(nuevo.responsable.id,a.persona);
    assert.equal((await editar(id)).status,403);
    assert.equal((await baja(id)).status,403);
    await conceder(a,...permisos.slice(2));
    for(const d of [{nombre:' '},{estado:'Baja'},{clasificacion:'Otra'},{tipo:'Otro tipo'},{empresaId:b.empresa},
      {sedeId:archivada},{sedeId:sedeOtra},{responsableId:b.persona},{puestoPropietarioId:externo},
      {puestoPropietarioId:antiguo},{puestoPropietarioId:a.persona},{configuracionActivo:'x'.repeat(5001)}])
      assert.equal((await editar(id,d)).status,400);
    const sin={nombre:'Sin asignar',sedeId:null,codigo:null,tipo:null,clasificacion:null,responsableId:null,puestoPropietarioId:null,descripcion:null,configuracionActivo:null};
    for(const codigo of [null,'  ']) assert.equal((await data(await crear({...sin,codigo}))).activo.codigo,null);
    assert.equal(await total(),3);
    assert.equal((await data(await leer('?pagina=2&limite=1'))).pagina,2);
    for(const buscar of ['Ajuste A','eq 01','norte','custodia','planta 5','técnico','Z almacén'])
      assert.equal((await data(await leer('?buscar='+encodeURIComponent(buscar)))).activos[0].id,id);
  });
  await t.test('Activos: contexto y autorizaciones en dos empresas',async()=>{
    await conceder(b,...permisos);
    const datos={...alta,membresiaId:b.membresia,sedeId:sedeOtra,responsableId:b.persona,puestoPropietarioId:externo};
    const ajeno=(await data(await post('/activos',datos,cookieB))).activo;
    assert.equal((await leer('/'+id,cookieB)).status,404);
    assert.equal((await editar(ajeno.id)).status,404);
    assert.equal((await baja(ajeno.id)).status,404);
    assert.equal((await data(await leer('',cookieB))).total,1);
    await service.conSesion(tokenA,randomUUID(),async tx=>{
      assert.equal(await tx.activo.count({where:{empresa_id:b.empresa}}),0);
      const [p]=await tx.$queryRaw`SELECT has_table_privilege(current_user,'activo','INSERT,UPDATE,DELETE') AS escribe`;
      assert.equal(p.escribe,false);
      await tx.$queryRaw`SELECT set_config('app.empresa_id',${b.empresa},true)`;
      const [r]=await tx.$queryRaw`SELECT resultado FROM public.operar_activo(${tokenA},'eliminar',${ajeno.id}::uuid,1,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,gen_random_uuid())`;
      assert.equal(r.resultado,'denegado');
    });
  });
  await t.test('Activos: versión, archivado, bloqueo de sede y puesto, auditoría y reutilización',async()=>{
    const cambios=await Promise.all(['Uno','Dos'].map(nombre=>editar(id,{nombre,estado:'Inactivo'})));
    assert.deepEqual(cambios.map(r=>r.status).sort(),[200,409]);
    const actual=await ficha(id);
    assert.equal(actual.version,2);
    assert.equal(actual.configuracionActivo,alta.configuracionActivo);
    const archivarSede=()=>post('/sedes/'+sede.id+'/eliminar',{membresiaId:a.membresia,version:sede.version});
    assert.equal((await data(await sedes('/'+sede.id))).sede.conDependencias,true);
    assert.equal((await archivarSede()).status,409);
    await contexto(a);
    await assert.rejects(admin.query('UPDATE puesto SET archivado_en=now() WHERE id=$1',[propietario]),{code:'PA001'});
    await admin.query('ROLLBACK');
    assert.equal((await baja(id)).status,409);
    assert.equal((await baja(id,2)).status,204);
    assert.equal((await leer('/'+id)).status,404);
    assert.equal(await total(),2);
    assert.equal((await archivarSede()).status,204);
    assert.equal((await crear({sedeId:null})).status,201);
    await contexto(a);
    const eventos=await admin.query("SELECT accion,detalle FROM evento_auditoria WHERE empresa_id=$1 AND actor_membresia_id=$2 AND tipo_recurso='activo' AND recurso_id=$3 ORDER BY accion",[a.empresa,a.membresia,id]);
    assert.deepEqual(eventos.rows.map(r=>r.accion),permisos.slice(1));
    assert.ok(eventos.rows.every(r=>Object.keys(r.detalle).length===0));
    await admin.query('COMMIT');
  });
  for (const tabla of ['sede','puesto']) {
    await t.test('Activos: una instantánea anterior al vínculo no permite archivar '+tabla,async()=>{
      const centro=(await data(await post('/sedes',{membresiaId:a.membresia,denominacion:'Z vínculo '+tabla,
        direccion:null,pais:null,provincia:null,localidad:null,acronimo:null}))).sede;
      const cargo=await puesto(a,propia);
      const destino=tabla==='sede'?centro.id:cargo;
      await admin.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
      let registro;
      try {
        await admin.query("SELECT set_config('app.empresa_id',$1,true)",[a.empresa]);
        registro=(await data(await crear({sedeId:centro.id,puestoPropietarioId:cargo,codigo:null}))).activo;
        const sql=tabla==='sede'?'UPDATE sede SET archivado_en=now() WHERE id=$1':'UPDATE puesto SET archivado_en=now() WHERE id=$1';
        await assert.rejects(admin.query(sql,[destino]),e=>e.code==='40001' ||
          (['23001','23503'].includes(e.code) && e.constraint==='activo_'+tabla+'_disponible'));
      } finally { await admin.query('ROLLBACK'); }
      const eliminar=()=>post('/sedes/'+centro.id+'/eliminar',{membresiaId:a.membresia,version:centro.version});
      const bloqueo=await eliminar();
      assert.equal(bloqueo.status,409);
      assert.equal((await bloqueo.json()).error.codigo,'ACTIVOS_VINCULADOS');
      assert.equal((await data(await sedes('/'+centro.id))).sede.conActivos,true);
      assert.equal((await baja(registro.id)).status,204);
      assert.equal((await eliminar()).status,204);
      await contexto(a);
      try {
        assert.equal((await admin.query('UPDATE puesto SET archivado_en=now() WHERE id=$1',[cargo])).rowCount,1);
      } finally { await admin.query('ROLLBACK'); }
    });
  }
  await t.test('Activos: un alta y el archivo simultáneo de su sede no dejan referencias inválidas',async()=>{
    const otra=(await data(await post('/sedes',{membresiaId:a.membresia,denominacion:'Z concurrencia',direccion:null,
      pais:null,provincia:null,localidad:null,acronimo:null}))).sede;
    const [alta,baja]=await Promise.all([
      crear({sedeId:otra.id,codigo:null}),
      post('/sedes/'+otra.id+'/eliminar',{membresiaId:a.membresia,version:otra.version}),
    ]);
    assert.ok((alta.status===201 && baja.status===409)||(alta.status===400 && baja.status===204));
    await contexto(a);
    const rotos=await admin.query('SELECT 1 FROM activo a JOIN sede s ON s.id=a.sede_id AND s.empresa_id=a.empresa_id WHERE a.archivado_en IS NULL AND s.archivado_en IS NOT NULL');
    assert.equal(rotos.rowCount,0);
    await admin.query('COMMIT');
  });
}
