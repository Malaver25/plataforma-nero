import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { randomBytes } from 'node:crypto';
import { crearEntrada } from '../dist/administracion/entrada-protegida.js';
function terminal(raw = false) {
 const input = new PassThrough(), output = new PassThrough(); let visible = '';
 input.isTTY = output.isTTY = true; input.isRaw = raw;
 input.setRawMode = value => { input.isRaw = value; };
 output.on('data', data => { visible += data.toString(); });
 const entrada = crearEntrada(input, output);
 return {input, output, entrada, visible: () => visible};
}
test('secuencia completa, contraseñas sin eco y CRLF dividido entre preguntas', async () => {
 const t=terminal(), secret=randomBytes(24).toString('hex');
 try {
  let p=t.entrada.preguntar('Confirmación: '); t.input.write(' SI\r\n'); assert.equal(await p,'SI');
  p=t.entrada.preguntar('Correo: '); t.input.write('fixture@example.invalid\r'); await p;
  p=t.entrada.preguntar('Clave: ',true); t.input.write('\n'); t.input.write(secret+'X\x7f\r'); assert.ok(await p===secret);
  p=t.entrada.preguntar('Repetir: ',true); t.input.write('\n'); t.input.write(secret+'\r\n'); assert.ok(await p===secret);
  for(const label of ['Empresa','RUC','Moneda','Zona','Nombre','Correo empresarial']) {
   p=t.entrada.preguntar(label+': '); t.input.write('valor\r\n'); assert.equal(await p,'valor');
  }
  assert.ok(!t.visible().includes(secret));
  assert.ok(t.visible().includes('Clave: \nRepetir: \nEmpresa: valor'));
 } finally {t.entrada.cerrar();}
 assert.equal(t.input.isRaw,false); assert.equal(t.input.isPaused(),true);
 assert.equal(t.input.listenerCount('keypress'),0); assert.equal(t.input.listenerCount('end'),0);
});
for(const control of ['\x03','\x04','\x1a','end','close','error']) {
 test(`cancelación ${JSON.stringify(control)} restaura terminal y rechaza preguntas posteriores`,async()=>{
  const t=terminal(true); const p=t.entrada.preguntar('Clave: ',true);
  const rejection=assert.rejects(p,e=>e.codigo==='CANCELADO');
  if(control==='error') t.input.emit('error',new Error('No divulgar'));
  else if(['end','close'].includes(control)) t.input.emit(control);
  else t.input.write(control);
  await rejection; assert.equal(t.input.isRaw,true);
  await assert.rejects(t.entrada.preguntar('No preguntar: '),e=>e.codigo==='CANCELADO');
  assert.ok(!t.visible().includes('No divulgar')); assert.equal(t.input.listenerCount('keypress'),0);
  t.entrada.cerrar();
 });
}
test('no consume pegados como respuestas futuras ni permite preguntas simultáneas',async()=>{
 const t=terminal();
 try {
  const p=t.entrada.preguntar('Primera: ',true);
  await assert.rejects(t.entrada.preguntar('Segunda: '),e=>e.codigo==='ENTRADA_OCUPADA');
  t.input.write('uno\r\ndos\r\n'); assert.equal(await p,'uno');
  const q=t.entrada.preguntar('Segunda: '); t.input.write('tres\r'); assert.equal(await q,'tres');
  assert.ok(!t.visible().includes('dos'));
 } finally {t.entrada.cerrar();}
});
test('límite de contraseña cancela sin revelar la entrada',async()=>{
 const t=terminal(); const p=t.entrada.preguntar('Clave: ',true);
 const rejection=assert.rejects(p,e=>e.codigo==='CANCELADO'); t.input.write('x'.repeat(257)); await rejection;
 assert.equal(t.visible(),'Clave: \n'); assert.equal(t.input.isRaw,false);
});
test('restaura también el estado de lectura activo previo',async()=>{
 const input=new PassThrough(),output=new PassThrough(); input.isTTY=output.isTTY=true;
 input.isRaw=false; input.setRawMode=value=>{input.isRaw=value;};input.resume();
 const entrada=crearEntrada(input,output); entrada.cerrar(); assert.equal(input.readableFlowing,true);input.pause();
});
