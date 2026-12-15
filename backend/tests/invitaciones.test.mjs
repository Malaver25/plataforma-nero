import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import pg from 'pg';
import { crearApp } from '../dist/app.js';
import { leerConfiguracion } from '../dist/config.js';
import { crearCliente } from '../dist/db.js';
import { crearSecreto, hashContrasena, hashSecreto } from '../dist/dominios/autenticacion/criptografia.js';
import { ServicioAutenticacion } from '../dist/dominios/autenticacion/servicio.js';
import { ServicioInvitaciones } from '../dist/dominios/invitaciones/servicio.js';
import { EntregaMemoria } from '../dist/dominios/invitaciones/entrega.js';
import { cargarEntorno, validarBaseLocal } from '../scripts/local-url.mjs';
cargarEntorno();

test('invitaciones iniciales: HTTP, transacciones y privilegios reales en aytana_test', async t => {
  const appUrl = validarBaseLocal(process.env.TEST_APP_DATABASE_URL, true);
  const admin = new pg.Client({ connectionString: validarBaseLocal(process.env.TEST_DATABASE_URL, true), options: '-c timezone=UTC' });
  const appSql = new pg.Client({ connectionString: appUrl });
  const db = crearCliente(appUrl);
  const config = leerConfiguracion({ APP_DATABASE_URL: appUrl, NODE_ENV: 'test', RATE_LIMIT_MAX: '1000', LOGIN_RATE_LIMIT_MAX: '100' });
  const entrega = new EntregaMemoria(config), auth = new ServicioAutenticacion(db, 28800);
  const servicio = new ServicioInvitaciones(db, config, entrega);
  const global = randomUUID(), rol = randomUUID(), sinPermiso = randomUUID(), otroRol = randomUUID();
  const clave = crearSecreto(), hash = await hashContrasena(clave);
  const creados = [];
  let server, token, tokenSin;
  async function fixture(cuentaExistente) {
    const f = { empresa: randomUUID(), cuenta: cuentaExistente ?? randomUUID(), persona: randomUUID(), rol: randomUUID(), membresia: randomUUID() };
    await admin.query('BEGIN');
    try {
      await admin.query("SELECT set_config('app.empresa_id',$1,true)", [f.empresa]);
      if (!cuentaExistente) await admin.query("INSERT INTO cuenta(id,correo,correo_canonico,estado) VALUES($1,$2,$2,'pendiente')", [f.cuenta, `${f.cuenta}@example.invalid`]);
      await admin.query("INSERT INTO empresa(id,razon_social,ruc,estado,moneda,zona_horaria) VALUES($1,'Fixture invitaciones',$2,'pendiente','PEN','America/Lima')", [f.empresa, `26${String(BigInt('0x'+f.empresa.replaceAll('-','').slice(0,12))%1000000000n).padStart(9,'0')}`]);
      await admin.query("INSERT INTO persona(id,empresa_id,nombre,estado) VALUES($1,$2,'Fixture','inactiva')", [f.persona, f.empresa]);
      await admin.query("INSERT INTO rol_empresarial(id,empresa_id,codigo,nombre) VALUES($1,$2,'inicial','Inicial')", [f.rol, f.empresa]);
      await admin.query("INSERT INTO membresia(id,empresa_id,cuenta_id,persona_id,rol_empresarial_id,estado,administrador_inicial) VALUES($1,$2,$3,$4,$5,'pendiente',true)", [f.membresia,f.empresa,f.cuenta,f.persona,f.rol]);
      await admin.query('COMMIT'); creados.push(f); return f;
    } catch (e) { await admin.query('ROLLBACK'); throw e; }
  }
  async function tenant(f, sql, params=[]) {
    await admin.query('BEGIN');
    try { await admin.query("SELECT set_config('app.empresa_id',$1,true)",[f.empresa]); const r=await admin.query(sql,params);await admin.query('COMMIT');return r; }
    catch(e){await admin.query('ROLLBACK');throw e;}
  }
  async function emitir(f, operacion='emitir') {
    const r=await servicio.gestionar(token,{empresaId:f.empresa,operacion},randomUUID());
    return entrega.retirar(r.invitacionId);
  }
  const aceptar = mensaje => servicio.aceptar({token:mensaje.secreto,contrasena:clave,confirmacion:clave},randomUUID());
  try {
    await admin.connect(); await appSql.connect();
    for(const [cuenta,role] of [[global,rol],[sinPermiso,otroRol]]) {
      await admin.query("INSERT INTO cuenta(id,correo,correo_canonico,estado) VALUES($1,$2,$2,'activa')",[cuenta,`${cuenta}@example.invalid`]);
      await admin.query('INSERT INTO credencial(cuenta_id,hash_argon2id) VALUES($1,$2)',[cuenta,hash]);
      await admin.query('INSERT INTO rol_global(id,codigo,nombre) VALUES($1::uuid,$1::text,\'Fixture\')',[role]);
      await admin.query('INSERT INTO cuenta_rol_global(cuenta_id,rol_global_id) VALUES($1,$2)',[cuenta,role]);
    }
    await admin.query("INSERT INTO rol_global_permiso(rol_global_id,permiso_id) SELECT $1,id FROM permiso WHERE codigo='empresas.invitacion_inicial'",[rol]);
    token=(await auth.login({correo:`${global}@example.invalid`,contrasena:clave,ambito:'global'},randomUUID())).secreto;
    tokenSin=(await auth.login({correo:`${sinPermiso}@example.invalid`,contrasena:clave,ambito:'global'},randomUUID())).secreto;
    server=crearApp(config,db,entrega).listen(0,'127.0.0.1');await once(server,'listening');
    const base=`http://127.0.0.1:${server.address().port}/api/v1/invitaciones`;
    const headers={Origin:'http://localhost:3000','X-AYTANA-CSRF':'1','Content-Type':'application/json',Cookie:`aytana_session=${token}`};
    const post=(ruta,body,h=headers)=>fetch(`${base}/${ruta}`,{method:'POST',headers:h,body:JSON.stringify(body)});

    await t.test('permiso explícito, sesión y CSRF; sin datos adicionales ni secreto en HTTP',async()=>{
      const f=await fixture();const body={empresaId:f.empresa,operacion:'emitir'};
      assert.equal((await post('inicial',body,{...headers,Cookie:''})).status,401);
      assert.equal((await post('inicial',body,{...headers,Cookie:`aytana_session=${tokenSin}`})).status,403);
      assert.equal((await post('inicial',body,{...headers,'X-AYTANA-CSRF':''})).status,403);
      assert.equal((await post('inicial',{...body,rol:'otro'})).status,400);
      const r=await post('inicial',body);assert.equal(r.status,200);const data=await r.json();
      const m=entrega.retirar(data.data.invitacionId);assert.ok(m);
      assert.ok(!JSON.stringify(data).includes(m.secreto));assert.deepEqual(Object.keys(data.data).sort(),['expira','invitacionId']);
      const rows=(await tenant(f,'SELECT secreto_hash,expira_en-creada_en AS duracion FROM invitacion WHERE id=$1',[m.invitacionId])).rows;
      assert.ok(rows[0].secreto_hash.equals(hashSecreto(m.secreto)));assert.equal(rows[0].duracion.days,2);
      const response=await post('aceptar',{token:m.secreto,contrasena:clave,confirmacion:clave});assert.equal(response.status,204);assert.equal(response.headers.get('set-cookie'),null);
      const login=await auth.login({correo:`${f.cuenta}@example.invalid`,contrasena:clave,ambito:'empresarial'},randomUUID());
      assert.equal(login.usuario.empresaId,f.empresa);assert.deepEqual(login.usuario.permisos,[]);
      await assert.rejects(aceptar(m),e=>e.codigo==='INVITACION_INVALIDA');
      const state=(await tenant(f,'SELECT estado FROM empresa WHERE id=$1',[f.empresa])).rows[0];assert.equal(state.estado,'activa');
      assert.equal((await admin.query('SELECT correo_verificado_en FROM cuenta WHERE id=$1',[f.cuenta])).rows[0].correo_verificado_en,null);
    });
    await t.test('alta inicial, sesión empresarial propia y rechazo de administración global por HTTP', async () => {
      const f = await fixture();
      const mensaje = await emitir(f, 'emitir');
      const origen = base.replace('/invitaciones', '');
      const publico = { ...headers, Cookie: '' };
      const login = ambito => fetch(origen + '/auth/login', {
        method: 'POST', headers: publico,
        body: JSON.stringify({ correo: `${f.cuenta}@example.invalid`, contrasena: clave, ambito }),
      });
      assert.equal((await login('empresarial')).status, 401);
      const datos = { token: mensaje.secreto, contrasena: clave, confirmacion: clave };
      assert.equal((await post('aceptar', { ...datos, empresaId: randomUUID() }, publico)).status, 400);
      assert.equal((await post('aceptar', datos, publico)).status, 204);
      assert.equal((await post('aceptar', datos, publico)).status, 400);
      assert.equal((await login('global')).status, 401);
      const respuesta = await login('empresarial');
      assert.equal(respuesta.status, 200);
      const propias = { ...headers, Cookie: respuesta.headers.get('set-cookie').split(';')[0] };
      const sesion = () => fetch(origen + '/auth/session', { headers: propias });
      const usuario = (await (await sesion()).json()).data.usuario;
      assert.equal(usuario.empresaId, f.empresa);
      assert.equal(usuario.membresiaId, f.membresia);
      assert.equal(usuario.razonSocial, 'Fixture invitaciones');
      assert.equal(usuario.nombre, 'Fixture');
      assert.equal(usuario.rol, 'Inicial');
      assert.equal(usuario.correo, `${f.cuenta}@example.invalid`);
      assert.deepEqual(usuario.permisos, []);
      assert.equal((await fetch(origen + '/administracion/empresas', { headers: propias })).status, 403);
      assert.equal((await post('inicial', { empresaId: f.empresa, operacion: 'emitir' }, propias)).status, 403);
      assert.equal((await fetch(origen + '/auth/logout', { method: 'POST', headers: propias, body: '{}' })).status, 204);
      assert.equal((await sesion()).status, 401);
    });
    await t.test('expiración, revocación y reemplazo invalidan secretos anteriores',async()=>{
      const f=await fixture();let m={invitacionId:randomUUID(),secreto:crearSecreto()};
      await tenant(f,"INSERT INTO invitacion(id,empresa_id,persona_id,rol_empresarial_id,correo_canonico,secreto_hash,creada_por_cuenta_id,creada_en,expira_en) VALUES($1,$2,$3,$4,$5,$6,$7,clock_timestamp()-interval '49 hours',clock_timestamp()-interval '1 hour')",[m.invitacionId,f.empresa,f.persona,f.rol,`${f.cuenta}@example.invalid`,hashSecreto(m.secreto),global]);
      await assert.rejects(aceptar(m),e=>e.codigo==='INVITACION_INVALIDA');
      await assert.rejects(servicio.consultar({token:m.secreto}),e=>e.codigo==='INVITACION_INVALIDA');
      const nueva=await emitir(f,'reemplazar');await assert.rejects(aceptar(m));
      await servicio.gestionar(token,{empresaId:f.empresa,operacion:'revocar'},randomUUID());await assert.rejects(aceptar(nueva));
      await assert.rejects(servicio.consultar({token:nueva.secreto}),e=>e.codigo==='INVITACION_INVALIDA');
      m=await emitir(f);await aceptar(m);
    });
    await t.test('dos aceptaciones simultáneas consumen una sola vez',async()=>{
      const f=await fixture(),m=await emitir(f);
      const results=await Promise.allSettled([aceptar(m),aceptar(m)]);
      assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
      assert.equal((await tenant(f,"SELECT count(*)::int n FROM evento_auditoria WHERE accion='invitacion.aceptar'")).rows[0].n,1);
    });
    await t.test('cuenta compartida entre empresas: una sola activación y rollback de la otra',async()=>{
      const a=await fixture(), b=await fixture(a.cuenta), ma=await emitir(a),mb=await emitir(b);
      const results=await Promise.allSettled([aceptar(ma),aceptar(mb)]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
      const perdedora=results[0].status==='rejected'?a:b;
      assert.equal((await tenant(perdedora,'SELECT estado FROM empresa WHERE id=$1',[perdedora.empresa])).rows[0].estado,'pendiente');
      assert.equal((await tenant(perdedora,'SELECT consumida_en FROM invitacion')).rows[0].consumida_en,null);
    });
    await t.test('no sobrescribe credenciales ni activa persona archivada; validación de contraseña',async()=>{
      const f=await fixture(),m=await emitir(f);
      await admin.query('INSERT INTO credencial(cuenta_id,hash_argon2id) VALUES($1,$2)',[f.cuenta,hash]);
      await assert.rejects(aceptar(m));
      assert.equal((await tenant(f,'SELECT estado FROM empresa')).rows[0].estado,'pendiente');
      const g=await fixture(),mg=await emitir(g);
      await tenant(g,'UPDATE persona SET archivado_en=clock_timestamp() WHERE id=$1',[g.persona]);await assert.rejects(aceptar(mg));
      assert.equal((await post('aceptar',{token:mg.secreto,contrasena:'corta',confirmacion:'otra'})).status,400);
      await assert.rejects(servicio.aceptar({token:crearSecreto(),contrasena:clave,confirmacion:clave},randomUUID()));
    });
    await t.test('SQL privilegiado: hash no equivale a secreto, sin bypass ni escritura directa',async()=>{
      const f=await fixture(),m=await emitir(f);
      await assert.rejects(appSql.query('SELECT * FROM gestionar_invitacion_inicial($1,$2,$3,$4,$5)',[hashSecreto(token).toString('hex'),f.empresa,'revocar',hashSecreto(crearSecreto()),randomUUID()]));
      await assert.rejects(appSql.query('SELECT aceptar_invitacion_inicial($1,$2,$3)',[hashSecreto(m.secreto).toString('hex'),hash,randomUUID()]));
      await assert.rejects(appSql.query('SELECT * FROM invitacion'));
      await assert.rejects(appSql.query("UPDATE cuenta SET estado='activa' WHERE id=$1",[f.cuenta]));
      await assert.rejects(appSql.query('INSERT INTO rol_global_permiso(rol_global_id,permiso_id) VALUES($1,$2)',[otroRol,'a1100000-0000-4000-8000-000000000001']));
      const functions=(await admin.query("SELECT p.prosecdef,p.proconfig,p.proacl::text acl,r.rolname FROM pg_proc p JOIN pg_roles r ON r.oid=p.proowner WHERE proname IN ('gestionar_invitacion_inicial','aceptar_invitacion_inicial')")).rows;
      assert.equal(functions.length,2);assert.ok(functions.every(f=>f.prosecdef&&f.rolname==='aytana_migrator'&&f.proconfig.includes('search_path=pg_catalog, public, pg_temp')&&!f.acl.includes('{=X')));
      await appSql.query('BEGIN');await appSql.query("SELECT set_config('app.empresa_id',$1,true)",[randomUUID()]);
      const antes=(await appSql.query("SELECT current_setting('app.empresa_id') contexto")).rows[0].contexto;
      await appSql.query('SELECT aceptar_invitacion_inicial($1,$2,$3)',[m.secreto,hash,randomUUID()]);
      assert.equal((await appSql.query("SELECT current_setting('app.empresa_id') contexto")).rows[0].contexto,antes);
      await appSql.query('COMMIT');assert.equal((await appSql.query('SELECT * FROM empresa')).rowCount,0);
      assert.equal((await auth.actual(token,randomUUID())).empresaId,null);
    });
    await t.test('fallo de auditoría revierte credencial, activación y consumo completos',async()=>{
      const f=await fixture(),m=await emitir(f);
      await assert.rejects(appSql.query('SELECT aceptar_invitacion_inicial($1,$2,NULL)',[m.secreto,hash]));
      assert.equal((await admin.query('SELECT 1 FROM credencial WHERE cuenta_id=$1',[f.cuenta])).rowCount,0);
      assert.equal((await tenant(f,'SELECT estado FROM empresa')).rows[0].estado,'pendiente');
      assert.equal((await tenant(f,'SELECT estado FROM membresia')).rows[0].estado,'pendiente');
      assert.equal((await tenant(f,'SELECT consumida_en FROM invitacion')).rows[0].consumida_en,null);
      await aceptar(m);
      const audit=JSON.stringify((await tenant(f,"SELECT detalle FROM evento_auditoria WHERE accion LIKE 'invitacion.%'")).rows);
      assert.ok(!audit.includes(m.secreto)&&!audit.includes(clave));
    });
    await t.test('sesión que caduca esperando el bloqueo no puede emitir',async()=>{
      const f=await fixture(),corta=crearSecreto();
      await admin.query("INSERT INTO sesion(id,cuenta_id,ambito,secreto_hash,creada_en,expira_en) VALUES($1,$2,'global',$3,clock_timestamp(),clock_timestamp()+interval '1 second')",[randomUUID(),global,hashSecreto(corta)]);
      await admin.query('BEGIN');await admin.query("SELECT set_config('app.empresa_id',$1,true)",[f.empresa]);
      await admin.query('SELECT id FROM empresa WHERE id=$1 FOR UPDATE',[f.empresa]);
      const intento=appSql.query('SELECT * FROM gestionar_invitacion_inicial($1,$2,$3,$4,$5)',[corta,f.empresa,'emitir',hashSecreto(crearSecreto()),randomUUID()]);
      const rechazo=assert.rejects(intento,e=>e.code==='42501');
      await new Promise(resolve=>setTimeout(resolve,1200));await admin.query('ROLLBACK');await rechazo;
      assert.equal((await tenant(f,'SELECT count(*)::int n FROM invitacion')).rows[0].n,0);
    });
    await t.test('no entrega en dev, fallo de entrega sin éxito falso y limitación de peticiones',async()=>{
      const dev={...config,NODE_ENV:'development',APP_DATABASE_URL:appUrl.replace('/aytana_test','/aytana_dev')};
      assert.throws(()=>new EntregaMemoria(dev));assert.throws(()=>new ServicioInvitaciones(db,dev,entrega));
      await assert.rejects(new ServicioInvitaciones(db,dev).gestionar(token,{empresaId:randomUUID(),operacion:'emitir'},randomUUID()),e=>e.status===503);
      const f=await fixture();const fallo=new ServicioInvitaciones(db,config,{enviar:async()=>{throw new Error('no registrar contenido');}});
      await assert.rejects(fallo.gestionar(token,{empresaId:f.empresa,operacion:'emitir'},randomUUID()),e=>e.codigo==='ENTREGA_FALLIDA');
      const m=await emitir(f,'reemplazar');await aceptar(m);
      const limitado=crearApp({...config,LOGIN_RATE_LIMIT_MAX:1},db,entrega).listen(0,'127.0.0.1');await once(limitado,'listening');
      try {const url=`http://127.0.0.1:${limitado.address().port}/api/v1/invitaciones/aceptar`;const request=()=>fetch(url,{method:'POST',headers,body:'{}'});assert.equal((await request()).status,400);assert.equal((await request()).status,429);}
      finally{await new Promise(resolve=>limitado.close(resolve));}
    });
  } finally {
    if(server)await new Promise(resolve=>server.close(resolve));
    entrega.limpiar();
    await appSql.query('ROLLBACK').catch(()=>{});
    // Conservar auditoría inmutable; desactivar las cuentas ficticias, sin borrar registros.
    await admin.query("UPDATE cuenta SET estado='desactivada',desactivada_en=clock_timestamp() WHERE id=ANY($1::uuid[])",[[global,sinPermiso,...creados.map(f=>f.cuenta)]]).catch(()=>{});
    await admin.end();await appSql.end();await db.$disconnect();
  }
});

