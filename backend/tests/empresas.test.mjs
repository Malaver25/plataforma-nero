import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import pg from 'pg';
import { crearApp } from '../dist/app.js';
import { crearCliente } from '../dist/db.js';
import { leerConfiguracion } from '../dist/config.js';
import { crearSecreto, hashSecreto } from '../dist/dominios/autenticacion/criptografia.js';
import { EntregaMemoria } from '../dist/dominios/invitaciones/entrega.js';
import { cargarEntorno, validarBaseLocal } from '../scripts/local-url.mjs';
cargarEntorno();
test('catalogo global administrativo: HTTP, DTO y frontera SQL real', async t => {
  const admin = new pg.Client({ connectionString: validarBaseLocal(process.env.TEST_DATABASE_URL, true) });
  const url = validarBaseLocal(process.env.TEST_APP_DATABASE_URL, true);
  const sql = new pg.Client({ connectionString: url }), db = crearCliente(url);
  const cuentas = [randomUUID(),randomUUID(),randomUUID()];
  const empresas = [randomUUID(),randomUUID(),randomUUID()];
  const tokens = cuentas.map(() => crearSecreto());
  const prefix = `Catalogo-${randomUUID()}`, otroRol = randomUUID(), persona = randomUUID(), rol = randomUUID(), miembro = randomUUID();
  let server, inicial, entrega;
  try {
    await admin.connect(); await sql.connect(); await admin.query('BEGIN');
    inicial = (await admin.query("SELECT id FROM rol_global WHERE codigo='administrador_global_inicial'")).rows[0].id;
    for (const id of cuentas) await admin.query("INSERT INTO cuenta(id,correo,correo_canonico,estado) VALUES ($1,$2,$2,'activa')",[id,`${id}@example.invalid`]);
    await admin.query("INSERT INTO rol_global(id,codigo,nombre) VALUES($1::uuid,$1::text,'Fixture sin permiso')",[otroRol]);
    await admin.query('INSERT INTO cuenta_rol_global(cuenta_id,rol_global_id) VALUES($1,$2),($3,$4)',[cuentas[0],inicial,cuentas[1],otroRol]);
    for (const [i,id] of empresas.entries()) {
      await admin.query("SELECT set_config('app.empresa_id',$1,true)",[id]);
      const ruc = `29${String(BigInt('0x'+id.replaceAll('-','').slice(0,12))%1000000000n).padStart(9,'0')}`;
      await admin.query("INSERT INTO empresa(id,razon_social,nombre_comercial,ruc,estado,moneda,zona_horaria,correo_contacto,telefono,direccion) VALUES($1,$2,$3,$4,$5,'PEN','America/Lima','privado@example.invalid','SECRETO','PRIVADO')",[id,`${prefix}-${i}`,`${prefix}-comercial-${i}`,ruc,['activa','pendiente','inactiva'][i]]);
    }
    await admin.query("SELECT set_config('app.empresa_id',$1,true)",[empresas[0]]);
    await admin.query("INSERT INTO persona(id,empresa_id,nombre,estado) VALUES($1,$2,'Privada','activa')",[persona,empresas[0]]);
    await admin.query("INSERT INTO rol_empresarial(id,empresa_id,codigo,nombre) VALUES($1,$2,'fixture','Fixture')",[rol,empresas[0]]);
    await admin.query("INSERT INTO membresia(id,empresa_id,cuenta_id,persona_id,rol_empresarial_id,estado,activada_en) VALUES($1,$2,$3,$4,$5,'activa',clock_timestamp())",[miembro,empresas[0],cuentas[2],persona,rol]);
    for (const [i,cuenta] of cuentas.entries()) await admin.query("INSERT INTO sesion(id,cuenta_id,membresia_id,ambito,secreto_hash,expira_en) VALUES($1,$2,$3,$4,$5,clock_timestamp()+interval '8 hours')",[randomUUID(),cuenta,i===2?miembro:null,i===2?'empresarial':'global',hashSecreto(tokens[i])]);
    const tokenSalida = crearSecreto();
    await admin.query("INSERT INTO sesion(id,cuenta_id,ambito,secreto_hash,expira_en) VALUES($1,$2,'global',$3,clock_timestamp()+interval '8 hours')",[randomUUID(),cuentas[1],hashSecreto(tokenSalida)]);
    await admin.query('COMMIT');
    const config = leerConfiguracion({APP_DATABASE_URL:url,NODE_ENV:'test',RATE_LIMIT_MAX:'1000'});
    entrega = new EntregaMemoria(config);
    server = crearApp(config,db,entrega).listen(0,'127.0.0.1'); await once(server,'listening');
    const base = `http://127.0.0.1:${server.address().port}/api/v1/administracion/empresas`;
    const get = (path='', token=tokens[0]) => fetch(base+path,{headers:token?{Cookie:`aytana_session=${token}`}:{}});
    await t.test('cuotas independientes para consulta, sesion y logout', async () => {
      const limitado = crearApp({ ...config, RATE_LIMIT_MAX: 2, COMPANY_READ_MAX: 1, SESSION_READ_MAX: 1 }, db).listen(0, '127.0.0.1');
      await once(limitado, 'listening');
      const origen = `http://127.0.0.1:${limitado.address().port}/api/v1`;
      const headers = { Cookie: `aytana_session=${tokens[0]}` };
      try {
        assert.equal((await fetch(origen + '/administracion/empresas', { headers })).status, 200);
        const r = await fetch(origen + '/administracion/empresas/' + empresas[0], { headers });
        assert.equal(r.status, 429);
        assert.ok(Number(r.headers.get('Retry-After')) > 0);
        assert.equal((await fetch(origen + '/health')).status, 429);
        assert.equal((await fetch(origen + '/auth/session', { headers })).status, 200);
        assert.equal((await fetch(origen + '/auth/session', { headers })).status, 429);
        // Otra sesion de fixture: cerrar no consume la cuota de lectura ni la general.
        assert.equal((await fetch(origen + '/auth/logout', { method: 'POST', body: '{}', headers: {
          Cookie: `aytana_session=${tokenSalida}`, Origin: 'http://localhost:3000', 'Content-Type': 'application/json', 'X-AYTANA-CSRF': '1'
        } })).status, 204);
      } finally { await new Promise(resolve => limitado.close(resolve)); }
    });
    await t.test('concesion exclusiva al rol inicial y sin permisos empresariales',async()=>{
      const grants = await admin.query("SELECT r.codigo,p.ambito FROM rol_global_permiso rp JOIN rol_global r ON r.id=rp.rol_global_id JOIN permiso p ON p.id=rp.permiso_id WHERE p.codigo='empresas.consultar'");
      assert.deepEqual(grants.rows,[{codigo:'administrador_global_inicial',ambito:'global'}]);
      assert.equal((await admin.query("SELECT count(*)::int n FROM rol_empresarial_permiso rp JOIN permiso p ON p.id=rp.permiso_id WHERE p.codigo='empresas.consultar'")).rows[0].n,0);
    });
    await t.test('listado, busqueda, estado, paginacion y proyeccion exacta',async()=>{
      const r=await get(`?buscar=${prefix}&limite=2`);assert.equal(r.status,200);const body=await r.json();
      assert.equal(body.data.total,3);assert.equal(body.data.empresas.length,2);assert.equal(body.data.pagina,1);
      assert.deepEqual(Object.keys(body.data.empresas[0]).sort(),['id','razonSocial','nombreComercial','ruc','estado','monedaBase','zonaHoraria','fechaCreacion'].sort());
      assert.ok(!JSON.stringify(body).includes('privado@example.invalid'));
      assert.equal((await (await get(`?buscar=${prefix}&limite=2&pagina=2`)).json()).data.empresas.length,1);
      assert.equal((await (await get(`?buscar=${prefix}&pagina=10000`)).json()).data.total,3);
      for(const estado of ['activa','pendiente','inactiva']) assert.equal((await (await get(`?buscar=${prefix}&estado=${estado}`)).json()).data.total,1);
      const ficha=await (await get(`/${empresas[0]}`)).json();assert.equal(ficha.data.empresa.id,empresas[0]);
      assert.equal((await (await get(`?buscar=${ficha.data.empresa.ruc}`)).json()).data.total,1);
      assert.equal((await (await get(`?buscar=${prefix}-comercial-2`)).json()).data.total,1);
      assert.equal((await (await get('?buscar=%25')).json()).data.total,0);
    });
    await t.test('sin sesion, global sin permiso, empresarial, inexistentes y manipulados',async()=>{
      assert.equal((await get('',null)).status,401);assert.equal((await get('',crearSecreto())).status,401);
      for(const token of tokens.slice(1)) for(const path of ['',`/${empresas[0]}`]) assert.equal((await get(path,token)).status,403);
      assert.equal((await get(`/${randomUUID()}`)).status,404);assert.equal((await get('/no-uuid')).status,400);
      for(const query of ['limite=101','limite=0','pagina=-1','pagina=1.5','pagina=10001','estado=archivada','empresaId='+empresas[1],'buscar=a&buscar=b','limite=1e2','buscar='+ 'x'.repeat(161)]) assert.equal((await get('?'+query)).status,400,query);
      assert.equal((await get(`/${empresas[0]}?empresaId=${empresas[1]}`)).status,400);
    });
    await t.test('SQL valida secreto original, permiso, limites y restaura contexto; no acceso interno',async()=>{
      const call = token => sql.query('SELECT public.consultar_empresas_administrativas($1,NULL,$2,NULL,1,20) resultado',[token,prefix]);
      for(const token of [tokens[1],tokens[2],hashSecreto(tokens[0]).toString('hex'),crearSecreto()]) await assert.rejects(call(token),e=>e.code==='42501');
      await assert.rejects(sql.query('SELECT public.consultar_empresas_administrativas($1,NULL,$2,NULL,0,200)',[tokens[0],prefix]),e=>e.code==='22023');
      await sql.query('BEGIN');
      await sql.query("SELECT set_config('app.catalogo_sesion_hash','',true),set_config('app.cuenta_id',$1,true)",[cuentas[1]]);
      assert.equal((await call(tokens[0])).rows[0].resultado.total,3);
      assert.equal((await sql.query("SELECT current_setting('app.catalogo_sesion_hash',true) v")).rows[0].v,'');
      assert.equal((await sql.query('SELECT id FROM empresa')).rowCount,0);
      assert.equal((await sql.query('SELECT id FROM persona')).rowCount,0);
      await sql.query("SELECT set_config('app.catalogo_sesion_hash',$1,true)",[hashSecreto(tokens[0]).toString('hex')]);
      assert.equal((await sql.query('SELECT id FROM empresa')).rowCount,0);
      await sql.query('ROLLBACK');
      const f=(await admin.query("SELECT p.prosecdef,p.proconfig,p.proacl::text acl,r.rolname FROM pg_proc p JOIN pg_roles r ON r.oid=p.proowner WHERE proname='consultar_empresas_administrativas'")).rows[0];
      assert.equal(f.prosecdef,true);assert.equal(f.rolname,'aytana_migrator');assert.ok(f.proconfig.includes('search_path=pg_catalog, public, pg_temp'));assert.ok(!/(?:\{|,)=X\//.test(f.acl));
    });
    const headersAlta = {'Content-Type':'application/json',Origin:'http://localhost:3000','X-AYTANA-CSRF':'1'};
    const nueva = () => {
      const uuid=randomUUID();
      return {razonSocial:`Alta-${uuid}`,nombreComercial:'Empresa ficticia',ruc:`26${String(BigInt('0x'+uuid.replaceAll('-','').slice(0,12))%1000000000n).padStart(9,'0')}`,moneda:'PEN',zonaHoraria:'America/Lima',nombreAdministrador:'Administrador ficticio',correoAdministrador:`alta-${uuid}@example.invalid`};
    };
    const post = (datos,token=tokens[0],headers=headersAlta) => fetch(base,{method:'POST',headers:{...headers,...(token?{Cookie:`aytana_session=${token}`}:{})},body:JSON.stringify(datos)});
    const altaSql = (datos,token=tokens[0]) => sql.query('SELECT crear_empresa_pendiente($1,$2,$3,$4,$5,$6,$7,$8,$9) resultado',[token,datos.razonSocial,datos.nombreComercial,datos.ruc,datos.moneda,datos.zonaHoraria,datos.nombreAdministrador,datos.correoAdministrador,randomUUID()]);
    const consultarInterno = async (id,consulta) => {
      await admin.query('BEGIN');await admin.query("SELECT set_config('app.empresa_id',$1,true)",[id]);
      try{return await consulta();}finally{await admin.query('ROLLBACK');}
    };
    let altaId,datosAlta;
    await t.test('alta autorizada pendiente, proyeccion, relaciones, auditoria y ausencia de privilegios/credenciales',async()=>{
      const grants=(await admin.query("SELECT r.codigo FROM rol_global_permiso rp JOIN rol_global r ON r.id=rp.rol_global_id JOIN permiso p ON p.id=rp.permiso_id WHERE p.codigo='empresas.crear'")).rows;
      assert.deepEqual(grants,[{codigo:'administrador_global_inicial'}]);
      datosAlta=nueva();const r=await post(datosAlta);assert.equal(r.status,201);const result=await r.json();altaId=result.data.empresa.id;
      assert.equal(r.headers.get('location'),`/api/v1/administracion/empresas/${altaId}`);
      assert.deepEqual(Object.keys(result.data.empresa).sort(),['id','razonSocial','nombreComercial','ruc','estado','monedaBase','zonaHoraria','fechaCreacion'].sort());
      await consultarInterno(altaId,async()=>{
        const m=(await admin.query('SELECT m.*,c.estado cuenta_estado,p.estado persona_estado,p.puesto_id,r.codigo FROM membresia m JOIN cuenta c ON c.id=m.cuenta_id JOIN persona p ON p.id=m.persona_id AND p.empresa_id=m.empresa_id JOIN rol_empresarial r ON r.id=m.rol_empresarial_id AND r.empresa_id=m.empresa_id WHERE m.empresa_id=$1',[altaId])).rows[0];
        assert.equal(m.estado,'pendiente');assert.equal(m.cuenta_estado,'pendiente');assert.equal(m.persona_estado,'inactiva');assert.equal(m.administrador_inicial,true);assert.equal(m.codigo,'administrador_empresarial_inicial');assert.equal(m.puesto_id,null);
        assert.equal((await admin.query('SELECT 1 FROM credencial WHERE cuenta_id=$1',[m.cuenta_id])).rowCount,0);
        assert.equal((await admin.query('SELECT 1 FROM sesion WHERE cuenta_id=$1',[m.cuenta_id])).rowCount,0);
        assert.equal((await admin.query('SELECT 1 FROM cuenta_rol_global WHERE cuenta_id=$1',[m.cuenta_id])).rowCount,0);
        assert.equal((await admin.query('SELECT 1 FROM rol_empresarial_permiso WHERE empresa_id=$1',[altaId])).rowCount,0);
        assert.equal((await admin.query('SELECT 1 FROM invitacion WHERE empresa_id=$1',[altaId])).rowCount,0);
        const audit=(await admin.query("SELECT actor_cuenta_id,actor_membresia_id,detalle FROM evento_auditoria WHERE empresa_id=$1 AND accion='empresa.crear'",[altaId])).rows;
        assert.equal(audit.length,1);assert.equal(audit[0].actor_cuenta_id,cuentas[0]);assert.equal(audit[0].actor_membresia_id,null);assert.equal(audit[0].detalle.cuentaId,m.cuenta_id);
        assert.ok(!JSON.stringify(audit).includes(datosAlta.correoAdministrador));
      });
      assert.equal((await (await get(`/${altaId}`)).json()).data.empresa.estado,'pendiente');
    });
    await t.test('alta denegada sin sesion, sin permiso, empresarial y sin CSRF; campos manipulados',async()=>{
      const invalida = await post({...nueva(), ruc:'123', correoAdministrador:'invalido', zonaHoraria:'Invalida/Luna'});
      assert.equal(invalida.status,400);
      assert.deepEqual((await invalida.json()).error.campos.sort(), ['correoAdministrador','ruc','zonaHoraria']);
      assert.equal((await post(nueva(),null)).status,401);
      for(const token of tokens.slice(1))assert.equal((await post(nueva(),token)).status,403);
      assert.equal((await post(nueva(),tokens[0],{'Content-Type':'application/json'})).status,403);
      for(const extra of [{estado:'activa'},{rol:'Administrador'},{permisos:['*']},{empresaId:empresas[0]},{contrasena:'no-permitida'},{moneda:'PENN'},{zonaHoraria:'Invalida/Luna'},{ruc:'123'},{razonSocial:''},{nombreAdministrador:''},{correoAdministrador:'invalido'}])assert.equal((await post({...nueva(),...extra})).status,400);
      for(const token of tokens.slice(1))await assert.rejects(altaSql(nueva(),token),e=>e.code==='42501');
      await assert.rejects(altaSql(nueva(),hashSecreto(tokens[0]).toString('hex')),e=>e.code==='42501');
    });
    await t.test('duplicados de RUC y correo controlados sin modificar ni vincular cuentas existentes',async()=>{
      for(const datos of [{...nueva(),ruc:datosAlta.ruc},{...nueva(),correoAdministrador:datosAlta.correoAdministrador.toUpperCase()},{...nueva(),correoAdministrador:`${cuentas[0]}@example.invalid`}]){
        const r=await post(datos);assert.equal(r.status,409);assert.equal((await r.json()).error.codigo,'IDENTIFICADORES_EXISTENTES');
      }
      assert.equal((await admin.query('SELECT estado FROM cuenta WHERE id=$1',[cuentas[0]])).rows[0].estado,'activa');
      await consultarInterno(altaId,async()=>assert.equal((await admin.query('SELECT 1 FROM membresia WHERE empresa_id=$1',[altaId])).rowCount,1));
    });
    await t.test('concurrencia por RUC y correo: un exito y ningun alta parcial',async()=>{
      for(const clave of ['ruc','correoAdministrador']){
        const a=nueva(),b=nueva();b[clave]=a[clave];
        const responses=await Promise.all([post(a),post(b)]);assert.deepEqual(responses.map(r=>r.status).sort(),[201,409]);
        const cuerpos=await Promise.all(responses.map(r=>r.json()));const ganador=cuerpos.find(r=>r.data)?.data.empresa;
        assert.ok(ganador);
        const perdedor=responses[0].status===409?a:b;
        if(clave==='ruc')assert.equal((await admin.query('SELECT 1 FROM cuenta WHERE correo_canonico=$1',[perdedor.correoAdministrador])).rowCount,0);
        else assert.equal((await (await get(`?buscar=${perdedor.ruc}`)).json()).data.total,0);
        await consultarInterno(ganador.id,async()=>assert.equal((await admin.query("SELECT 1 FROM evento_auditoria WHERE empresa_id=$1 AND accion='empresa.crear'",[ganador.id])).rowCount,1));
      }
    });
    await t.test('rollback total y restauracion del contexto; funcion acotada sin grants de escritura',async()=>{
      const datos=nueva();await sql.query('BEGIN');await sql.query("SELECT set_config('app.empresa_id',$1,true)",[empresas[0]]);
      const result=(await altaSql(datos)).rows[0].resultado;
      assert.ok(result.empresa.id);assert.equal((await sql.query("SELECT current_setting('app.empresa_id') contexto")).rows[0].contexto,empresas[0]);
      await assert.rejects(sql.query('SELECT 1/0'),e=>e.code==='22012');await sql.query('ROLLBACK');
      assert.equal((await admin.query('SELECT 1 FROM cuenta WHERE correo_canonico=$1',[datos.correoAdministrador])).rowCount,0);
      assert.equal((await (await get(`?buscar=${datos.ruc}`)).json()).data.total,0);
      await consultarInterno(result.empresa.id,async()=>{
        for(const table of ['persona','membresia','rol_empresarial','evento_auditoria'])assert.equal((await admin.query(`SELECT 1 FROM ${table} WHERE empresa_id=$1`,[result.empresa.id])).rowCount,0);
      });
      const f=(await admin.query("SELECT prosecdef,proconfig,proacl::text acl FROM pg_proc WHERE proname='crear_empresa_pendiente'")).rows[0];
      assert.equal(f.prosecdef,true);assert.ok(f.proconfig.includes('search_path=pg_catalog, public, pg_temp'));assert.ok(!/(?:\{|,)=X\//.test(f.acl));
      const grants=(await admin.query("SELECT has_table_privilege('aytana_app','cuenta','INSERT') cuenta,has_table_privilege('aytana_app','empresa','INSERT') empresa")).rows[0];assert.deepEqual(grants,{cuenta:false,empresa:false});
    });
    await t.test('empresa nueva reutiliza invitacion inicial explicita sin activar al emitir',async()=>{
      const r=await fetch(base.replace('/administracion/empresas','/invitaciones/inicial'),{method:'POST',headers:{...headersAlta,Cookie:`aytana_session=${tokens[0]}`},body:JSON.stringify({empresaId:altaId,operacion:'emitir'})});
      assert.equal(r.status,200);const data=(await r.json()).data;assert.ok(entrega.retirar(data.invitacionId));
      assert.equal((await (await get(`/${altaId}`)).json()).data.empresa.estado,'pendiente');
      await consultarInterno(altaId,async()=>assert.equal((await admin.query('SELECT estado FROM membresia WHERE empresa_id=$1',[altaId])).rows[0].estado,'pendiente'));
    });
    await t.test('sesion revocada o cuenta inactiva pierden acceso HTTP y SQL',async()=>{
      await admin.query("UPDATE cuenta SET estado='desactivada',desactivada_en=clock_timestamp() WHERE id=$1",[cuentas[0]]);
      assert.equal((await get()).status,401);
      await assert.rejects(sql.query('SELECT consultar_empresas_administrativas($1,NULL,\'\',NULL,1,20)',[tokens[0]]),e=>e.code==='42501');
      await admin.query("UPDATE cuenta SET estado='activa',desactivada_en=NULL WHERE id=$1",[cuentas[0]]);
      await admin.query('UPDATE sesion SET revocada_en=clock_timestamp() WHERE cuenta_id=$1',[cuentas[0]]);
      assert.equal((await get()).status,401);
    });
  } finally {
    await sql.query('ROLLBACK').catch(()=>{});await admin.query('ROLLBACK').catch(()=>{});
    await admin.query("UPDATE cuenta SET estado='desactivada',desactivada_en=clock_timestamp() WHERE id=ANY($1::uuid[])",[cuentas]);
    await admin.query('UPDATE sesion SET revocada_en=GREATEST(clock_timestamp(),creada_en) WHERE cuenta_id=ANY($1::uuid[]) AND revocada_en IS NULL',[cuentas]);
    entrega?.limpiar();if(server)await new Promise(resolve=>server.close(resolve));await db.$disconnect();await sql.end();await admin.end();
  }
});
