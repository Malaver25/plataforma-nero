import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import pg from 'pg';
import { crearApp } from '../dist/app.js';
import { leerConfiguracion } from '../dist/config.js';
import { crearCliente } from '../dist/db.js';
import { EntregaMemoria } from '../dist/dominios/invitaciones/entrega.js';
import { ServicioRecuperacion } from '../dist/dominios/recuperacion/servicio.js';
import { ServicioAutenticacion } from '../dist/dominios/autenticacion/servicio.js';
import { crearSecreto, hashSecreto, hashContrasena } from '../dist/dominios/autenticacion/criptografia.js';
import { cargarEntorno, validarBaseLocal } from '../scripts/local-url.mjs';
cargarEntorno();

test('recuperación y sesiones propias con PostgreSQL real', async t => {
  const url=validarBaseLocal(process.env.TEST_APP_DATABASE_URL,true);
  const admin=new pg.Client({connectionString:validarBaseLocal(process.env.TEST_DATABASE_URL,true),options:'-c timezone=UTC'});
  const appSql=new pg.Client({connectionString:url});
  const db=crearCliente(url),config=leerConfiguracion({APP_DATABASE_URL:url,NODE_ENV:'test',RATE_LIMIT_MAX:'1000',RECOVERY_RATE_LIMIT_IP_MAX:'100',RECOVERY_RATE_LIMIT_ACCOUNT_MAX:'100'});
  const entrega=new EntregaMemoria(config), auth=new ServicioAutenticacion(db,28800), servicio=new ServicioRecuperacion(db,config,entrega);
  const usuarios=[0,1,2,3].map(()=>({id:randomUUID(),rol:randomUUID()}));
  const clave=crearSecreto(), nueva=crearSecreto(), hash=await hashContrasena(clave);
  const correo=u=>`${u.id}@example.invalid`;
  const login=(u,contrasena=clave)=>auth.login({correo:correo(u),contrasena,ambito:'global'},randomUUID());
  let server;
  async function consulta(u,sql,params=[]) {
    await admin.query('BEGIN');
    try {await admin.query("SELECT set_config('app.recuperacion_cuenta',$1,true)",[u.id]);const r=await admin.query(sql,params);await admin.query('COMMIT');return r;}
    catch(e){await admin.query('ROLLBACK');throw e;}
  }
  async function solicitar(u) {
    await servicio.solicitar({correo:correo(u)},randomUUID());
    const row=(await consulta(u,'SELECT id FROM recuperacion_contrasena WHERE cuenta_id=$1 AND consumida_en IS NULL AND revocada_en IS NULL ORDER BY creada_en DESC LIMIT 1',[u.id])).rows[0];
    return row?entrega.retirar(row.id):undefined;
  }
  const confirmar=m=>servicio.confirmar({token:m.secreto,contrasena:nueva,confirmacion:nueva},randomUUID());
  try {
    await admin.connect();await appSql.connect();
    for(const u of usuarios) {
      await admin.query("INSERT INTO cuenta(id,correo,correo_canonico,estado) VALUES($1,$2,$2,'activa')",[u.id,correo(u)]);
      await admin.query('INSERT INTO credencial(cuenta_id,hash_argon2id) VALUES($1,$2)',[u.id,hash]);
      await admin.query("INSERT INTO rol_global(id,codigo,nombre) VALUES($1::uuid,$1::text,'Fixture recuperacion')",[u.rol]);
      await admin.query('INSERT INTO cuenta_rol_global(cuenta_id,rol_global_id) VALUES($1,$2)',[u.id,u.rol]);
    }
    server=crearApp(config,db,undefined,entrega).listen(0,'127.0.0.1');await once(server,'listening');
    const base=`http://127.0.0.1:${server.address().port}/api/v1`;
    const headers={Origin:'http://localhost:3000','X-AYTANA-CSRF':'1','Content-Type':'application/json'};
    const post=(path,body,token)=>fetch(`${base}/${path}`,{method:'POST',headers:{...headers,...(token?{Cookie:`aytana_session=${token}`}:{})},body:JSON.stringify(body)});
    const listar=token=>fetch(`${base}/auth/sesiones`,{headers:{Cookie:`aytana_session=${token}`}});
    await t.test('respuesta genérica, secreto solo en entrega, hash y 30 minutos',async()=>{
      const a=await post('recuperacion/solicitar',{correo:correo(usuarios[0])});
      const b=await post('recuperacion/solicitar',{correo:`${randomUUID()}@example.invalid`});
      await admin.query("UPDATE cuenta SET estado='desactivada',desactivada_en=clock_timestamp() WHERE id=$1",[usuarios[3].id]);
      const c=await post('recuperacion/solicitar',{correo:correo(usuarios[3])});
      assert.equal(a.status,202);assert.equal(b.status,202);assert.equal(c.status,202);
      const respuesta=await a.json();assert.deepEqual(respuesta,await b.json());assert.deepEqual(respuesta,await c.json());
      const row=(await consulta(usuarios[0],'SELECT * FROM recuperacion_contrasena WHERE cuenta_id=$1 AND revocada_en IS NULL',[usuarios[0].id])).rows[0];
      const m=entrega.retirar(row.id);assert.ok(m);assert.ok(row.secreto_hash.equals(hashSecreto(m.secreto)));assert.equal(row.expira_en-row.creada_en,1800000);
      assert.ok(!JSON.stringify(respuesta).includes(m.secreto));
      assert.equal((await consulta(usuarios[3],'SELECT id FROM recuperacion_contrasena')).rowCount,0);
    });
    await t.test('sesiones propias, sesión actual y rechazo de acceso a otra cuenta',async()=>{
      const a=await login(usuarios[0]),a2=await login(usuarios[0]),b=await login(usuarios[1]);
      const lista=(await (await listar(a.secreto)).json()).data;
      assert.equal(lista.length,2);assert.equal(lista.filter(s=>s.actual).length,1);
      assert.ok(lista.every(s=>!('secreto_hash' in s)&&!('cuenta_id' in s)));
      const ajena=(await (await listar(b.secreto)).json()).data[0].id;
      assert.equal((await post('auth/sesiones/revocar',{sesionId:ajena},a.secreto)).status,404);
      assert.equal((await post('auth/sesiones/revocar',{sesionId:randomUUID()},a.secreto)).status,404);
      const otra=lista.find(s=>!s.actual).id;
      assert.equal((await post('auth/sesiones/revocar',{sesionId:otra},a.secreto)).status,204);
      await assert.rejects(auth.actual(a2.secreto,randomUUID()),e=>e.status===401);
      await auth.actual(b.secreto,randomUUID());
      const cierre=await post('auth/sesiones/cerrar-todas',{},a.secreto);assert.equal(cierre.status,204);assert.ok(cierre.headers.get('set-cookie').includes('Expires='));
      assert.equal((await listar(a.secreto)).status,401);
      assert.equal((await listar(b.secreto)).status,200);
    });
    await t.test('cambios de permisos se reflejan sin nueva sesión y cuenta inactiva rechazada',async()=>{
      const u=usuarios[2],s=await login(u);
      assert.deepEqual((await auth.actual(s.secreto,randomUUID())).permisos,[]);
      await admin.query("INSERT INTO rol_global_permiso(rol_global_id,permiso_id) SELECT $1,id FROM permiso WHERE codigo='empresas.invitacion_inicial'",[u.rol]);
      assert.deepEqual((await auth.actual(s.secreto,randomUUID())).permisos,['empresas.invitacion_inicial']);
      await admin.query('DELETE FROM rol_global_permiso WHERE rol_global_id=$1',[u.rol]);
      assert.deepEqual((await auth.actual(s.secreto,randomUUID())).permisos,[]);
      await admin.query("UPDATE cuenta SET estado='desactivada',desactivada_en=clock_timestamp() WHERE id=$1",[u.id]);
      assert.equal((await listar(s.secreto)).status,401);
      await admin.query("UPDATE cuenta SET estado='activa',desactivada_en=NULL WHERE id=$1",[u.id]);
    });
    await t.test('nueva solicitud invalida anterior, consumo único y revocación de todas las sesiones',async()=>{
      const u=usuarios[0],s1=await login(u),s2=await login(u),m1=await solicitar(u),m2=await solicitar(u);
      await assert.rejects(confirmar(m1),e=>e.codigo==='RECUPERACION_INVALIDA');
      const r=await post('recuperacion/confirmar',{token:m2.secreto,contrasena:nueva,confirmacion:nueva});assert.equal(r.status,204);
      await assert.rejects(confirmar(m2));
      for(const s of [s1,s2])await assert.rejects(auth.actual(s.secreto,randomUUID()),e=>e.status===401);
      await assert.rejects(login(u),e=>e.status===401);await login(u,nueva);
      assert.equal((await admin.query('SELECT hash_argon2id FROM credencial WHERE cuenta_id=$1',[u.id])).rows[0].hash_argon2id.startsWith('$argon2id$'),true);
    });
    await t.test('dos confirmaciones concurrentes solo tienen un éxito',async()=>{
      const m=await solicitar(usuarios[1]);
      const r=await Promise.allSettled([confirmar(m),confirmar(m)]);assert.equal(r.filter(v=>v.status==='fulfilled').length,1);
    });
    await t.test('expirada, revocada, token manipulado, CSRF y contraseñas inválidas',async()=>{
      const u=usuarios[2],secreto=crearSecreto();
      await consulta(u,"INSERT INTO recuperacion_contrasena(id,cuenta_id,secreto_hash,creada_en,expira_en) VALUES($1,$2,$3,clock_timestamp()-interval '31 minutes',clock_timestamp()-interval '1 minute')",[randomUUID(),u.id,hashSecreto(secreto)]);
      await assert.rejects(confirmar({secreto}));
      await assert.rejects(confirmar({secreto:crearSecreto()}));
      const m=await solicitar(u);await consulta(u,'UPDATE recuperacion_contrasena SET revocada_en=clock_timestamp() WHERE id=$1',[m.recuperacionId]);await assert.rejects(confirmar(m));
      assert.equal((await post('recuperacion/confirmar',{token:m.secreto,contrasena:'corta',confirmacion:'otra'})).status,400);
      const r=await fetch(`${base}/recuperacion/solicitar`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({correo:correo(u)})});assert.equal(r.status,403);
    });
    await t.test('fallo de auditoría revierte contraseña, sesiones y consumo',async()=>{
      const u=usuarios[2],s=await login(u),m=await solicitar(u);
      await assert.rejects(appSql.query('SELECT confirmar_recuperacion($1,$2,NULL)',[m.secreto,await hashContrasena(nueva)]));
      assert.ok((await admin.query('SELECT hash_argon2id FROM credencial WHERE cuenta_id=$1',[u.id])).rows[0].hash_argon2id===hash);
      await auth.actual(s.secreto,randomUUID());
      assert.equal((await consulta(u,'SELECT consumida_en FROM recuperacion_contrasena WHERE id=$1',[m.recuperacionId])).rows[0].consumida_en,null);
    });
    await t.test('SQL acotado, aislamiento de recuperación y restauración del contexto',async()=>{
      const u=usuarios[2],m=await solicitar(u);
      await assert.rejects(appSql.query('SELECT * FROM recuperacion_contrasena'));
      await assert.rejects(appSql.query('UPDATE credencial SET hash_argon2id=$1 WHERE cuenta_id=$2',[hash,u.id]));
      assert.equal((await appSql.query('SELECT cuenta_recuperacion($1) id',[hashSecreto(m.secreto).toString('hex')])).rows[0].id,null);
      assert.equal((await consulta(usuarios[3],'SELECT id FROM recuperacion_contrasena WHERE cuenta_id=$1',[u.id])).rowCount,0);
      await appSql.query('BEGIN');await appSql.query("SELECT set_config('app.recuperacion_cuenta',$1,true)",[usuarios[3].id]);
      assert.equal((await appSql.query('SELECT cuenta_recuperacion($1) id',[m.secreto])).rows[0].id,u.id);
      assert.equal((await appSql.query("SELECT current_setting('app.recuperacion_cuenta') valor")).rows[0].valor,usuarios[3].id);
      await appSql.query('ROLLBACK');
    });
    await t.test('login iniciado con contraseña anterior no crea sesión después del reset',async()=>{
      const u=usuarios[2],m=await solicitar(u);
      await admin.query('BEGIN');await admin.query('SELECT pg_advisory_xact_lock(hashtextextended($1,1))',[u.id]);
      const intento=login(u);const rechazo=assert.rejects(intento,e=>e.status===401);
      try {
        let esperando=false;
        for(let n=0;n<100;n++){
          const r=await admin.query("SELECT 1 FROM pg_locks WHERE locktype='advisory' AND NOT granted");
          if(r.rowCount){esperando=true;break;}
          await new Promise(resolve=>setTimeout(resolve,20));
        }
        assert.equal(esperando,true,'Login debe estar esperando el bloqueo de cuenta');
        await admin.query('SELECT confirmar_recuperacion($1,$2,$3)',[m.secreto,await hashContrasena(nueva),randomUUID()]);
        await admin.query('COMMIT');await rechazo;
      } catch(e){await admin.query('ROLLBACK');await intento.catch(()=>{});throw e;}
      await login(u,nueva);
    });
    await t.test('límites separados por cuenta normalizada e IP y bloqueo sin entrega',async()=>{
      const limitado=crearApp({...config,RECOVERY_RATE_LIMIT_ACCOUNT_MAX:1},db,undefined,entrega).listen(0,'127.0.0.1');await once(limitado,'listening');
      try {
        const endpoint=`http://127.0.0.1:${limitado.address().port}/api/v1/recuperacion/solicitar`;
        const enviar=correo=>fetch(endpoint,{method:'POST',headers,body:JSON.stringify({correo})});
        assert.equal((await enviar(correo(usuarios[2]))).status,202);
        assert.equal((await enviar(' '+correo(usuarios[2]).toUpperCase()+' ')).status,429);
        assert.equal((await enviar(`${randomUUID()}@example.invalid`)).status,202);
      } finally{await new Promise(resolve=>limitado.close(resolve));}
      const ip=crearApp({...config,RECOVERY_RATE_LIMIT_IP_MAX:1},db,undefined,entrega).listen(0,'127.0.0.1');await once(ip,'listening');
      try {
        const request=()=>fetch(`http://127.0.0.1:${ip.address().port}/api/v1/recuperacion/solicitar`,{method:'POST',headers,body:JSON.stringify({correo:`${randomUUID()}@example.invalid`})});
        assert.equal((await request()).status,202);assert.equal((await request()).status,429);
      } finally{await new Promise(resolve=>ip.close(resolve));}
      await assert.rejects(new ServicioRecuperacion(db,config).solicitar({correo:correo(usuarios[0])},randomUUID()),e=>e.status===503);
      assert.throws(()=>new ServicioRecuperacion(db,{...config,NODE_ENV:'development'},entrega));
    });
  } finally {
    if(server)await new Promise(resolve=>server.close(resolve));entrega.limpiar();await appSql.query('ROLLBACK').catch(()=>{});
    await admin.query("UPDATE cuenta SET estado='desactivada',desactivada_en=clock_timestamp() WHERE id=ANY($1::uuid[])",[usuarios.map(u=>u.id)]).catch(()=>{});
    await admin.end();await appSql.end();await db.$disconnect();
  }
});
