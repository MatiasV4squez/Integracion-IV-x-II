// Prueba de humo del entorno de entrega, por HTTPS y a través de nginx + Gateway, como un navegador:
// salud, compresión, registro y verificación de correo (vía Mailpit), login, y permisos y persistencia
// del perfil propio, incluido un reinicio de usuarios-auth. Crea dos cuentas nuevas en cada ejecución.
//
// Uso (desde 2/, con el entorno levantado):
//   NODE_EXTRA_CA_CERTS=despliegue/certs/servidor.crt node despliegue/verificar.mjs
// Variables: STP_ORIGEN (https://localhost), MAILPIT_URL (http://127.0.0.1:8025), SIN_REINICIO=1.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGEN = (process.env.STP_ORIGEN ?? 'https://localhost').replace(/\/+$/, '');
const API = `${ORIGEN}/api`;
const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:8025';
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

let pasos = 0;
async function paso(nombre, fn) {
  try {
    await fn();
    pasos++;
    console.log(`  ✔ ${nombre}`);
  } catch (error) {
    console.error(`  ✘ ${nombre}\n    ${error.message}`);
    process.exit(1);
  }
}

async function http(metodo, ruta, { cuerpo, token, encabezados = {} } = {}) {
  const headers = { Accept: 'application/json', ...encabezados };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(ruta.startsWith('http') ? ruta : API + ruta, {
    method: metodo,
    headers,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    redirect: 'manual',
  });
  const texto = await res.text();
  let datos = texto;
  try { datos = texto ? JSON.parse(texto) : null; } catch { /* texto plano o HTML */ }
  return { status: res.status, datos, headers: res.headers };
}

async function enlaceVerificacion(correo) {
  for (let i = 0; i < 30; i++) {
    const busqueda = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${correo}`)}`).then((r) => r.json());
    const id = busqueda.messages?.[0]?.ID;
    if (id) {
      const mensaje = await fetch(`${MAILPIT}/api/v1/message/${id}`).then((r) => r.json());
      const enlace = `${mensaje.Text ?? ''} ${mensaje.HTML ?? ''}`.match(/https?:\/\/[^\s"'<>]+verificar-cuenta\?token=[^\s"'<>&]+/);
      if (enlace) return new URL(enlace[0].replace(/&amp;/g, '&'));
    }
    await esperar(500);
  }
  throw new Error(`No llegó a Mailpit el correo de verificación para ${correo}.`);
}

async function crearCuenta(nombre) {
  const correo = `${nombre.toLowerCase()}.${Date.now()}@alu.uct.cl`;
  const clave = 'ClaveSegura123';
  const registro = await http('POST', '/usuarios-auth/usuarios/registro', {
    cuerpo: { nombre, correo_institucional: correo, password_hash: clave },
  });
  assert.equal(registro.status, 201, `registro: ${JSON.stringify(registro.datos)}`);
  const enlace = await enlaceVerificacion(correo);
  assert.equal(enlace.origin, ORIGEN, 'el enlace del correo debe apuntar a la web pública');
  const verificacion = await http('POST', '/usuarios-auth/auth/verificar-correo', {
    cuerpo: { token: enlace.searchParams.get('token') },
  });
  assert.equal(verificacion.status, 200, `verificación: ${JSON.stringify(verificacion.datos)}`);
  return { correo, clave, id: registro.datos.id, token: await iniciarSesion(correo, clave) };
}

async function iniciarSesion(correo, clave) {
  const login = await http('POST', '/usuarios-auth/auth/login', {
    cuerpo: { correo_institucional: correo, password: clave },
  });
  assert.equal(login.status, 200, `login: ${JSON.stringify(login.datos)}`);
  return login.datos.access_token;
}

console.log(`Verificando ${ORIGEN}`);

await paso('HTTP redirige a HTTPS', async () => {
  const http80 = ORIGEN.replace(/^https:/, 'http:').replace(/:\d+$/, '');
  const res = await fetch(`${http80}/perfil`, { redirect: 'manual' });
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('location'), `${ORIGEN}/perfil`);
});

await paso('la web responde por HTTPS con HSTS y rutas de la SPA', async () => {
  const res = await http('GET', `${ORIGEN}/perfil`, { encabezados: { Accept: 'text/html' } });
  assert.equal(res.status, 200);
  assert.match(String(res.datos), /<div id="root">/);
  assert.match(res.headers.get('strict-transport-security') ?? '', /max-age=/);
});

await paso('los recursos estáticos se sirven comprimidos y con caché inmutable', async () => {
  const html = (await http('GET', `${ORIGEN}/`)).datos;
  const js = String(html).match(/\/assets\/[^"]+\.js/)?.[0];
  assert.ok(js, 'index.html no referencia el JS de la app');
  // fetch descomprime solo; se pide sin descompresión automática mirando la cabecera.
  const res = await fetch(ORIGEN + js, { headers: { 'Accept-Encoding': 'gzip' } });
  assert.equal(res.headers.get('content-encoding'), 'gzip');
  assert.match(res.headers.get('cache-control') ?? '', /immutable/);
});

await paso('el Gateway y los cuatro microservicios responden', async () => {
  assert.equal((await http('GET', '/health')).status, 200);
  const materias = await http('GET', '/materias-tutores/materias');
  assert.equal(materias.status, 200);
  assert.ok(materias.datos.length >= 3, 'faltan las materias iniciales de la semilla');
  for (const ruta of ['/agendamiento-sesiones/', '/reportes-moderacion/']) {
    assert.ok((await http('GET', ruta)).status < 500, `${ruta} no responde`);
  }
});

let ana, bruno, idsMaterias;
await paso('registro, verificación por correo e inicio de sesión de dos cuentas', async () => {
  ana = await crearCuenta('Ana');
  bruno = await crearCuenta('Bruno');
  idsMaterias = (await http('GET', '/materias-tutores/materias')).datos.map((m) => m.idMateria);
});

await paso('el perfil exige sesión', async () => {
  assert.equal((await http('GET', '/usuarios-auth/usuarios/perfil')).status, 401);
  assert.equal((await http('PATCH', '/usuarios-auth/usuarios/perfil', { cuerpo: { nombre: 'X' } })).status, 401);
  assert.equal((await http('GET', '/usuarios-auth/usuarios/perfil', { token: 'a.b.c' })).status, 401);
});

const cambiosAna = {
  nombre: 'Ana Pérez',
  carrera: 'Ingeniería Civil Informática',
  semestre_actual: 5,
  biografia: 'Me interesa reforzar cálculo y programación.',
};
let perfilAna;
await paso('consulta y edita el perfil propio (nombre, carrera, semestre, biografía, asignaturas)', async () => {
  const inicial = await http('GET', '/usuarios-auth/usuarios/perfil', { token: ana.token });
  assert.equal(inicial.status, 200);
  assert.deepEqual(inicial.datos, {
    id: ana.id, nombre: 'Ana', correo_institucional: ana.correo,
    carrera: null, semestre_actual: null, biografia: null, asignaturas_interes: [],
  });
  const editado = await http('PATCH', '/usuarios-auth/usuarios/perfil', {
    token: ana.token,
    cuerpo: { ...cambiosAna, asignaturas_interes: idsMaterias.slice(0, 2) },
  });
  assert.equal(editado.status, 200, JSON.stringify(editado.datos));
  perfilAna = { ...inicial.datos, ...cambiosAna, asignaturas_interes: idsMaterias.slice(0, 2) };
  assert.deepEqual(editado.datos, perfilAna);
});

await paso('rechaza datos inválidos y cambios del correo sin modificar el perfil', async () => {
  for (const cuerpo of [{ semestre_actual: 20 }, { nombre: '' }, { correo_institucional: 'otro@alu.uct.cl' }, { id: bruno.id }]) {
    const res = await http('PATCH', '/usuarios-auth/usuarios/perfil', { token: ana.token, cuerpo });
    assert.equal(res.status, 400, `${JSON.stringify(cuerpo)} → ${res.status}`);
  }
  assert.deepEqual((await http('GET', '/usuarios-auth/usuarios/perfil', { token: ana.token })).datos, perfilAna);
});

await paso('cada cuenta solo ve y edita su propio perfil', async () => {
  const deBruno = await http('GET', '/usuarios-auth/usuarios/perfil', { token: bruno.token });
  assert.equal(deBruno.datos.id, bruno.id);
  assert.equal(deBruno.datos.carrera, null);
  await http('PATCH', '/usuarios-auth/usuarios/perfil', { token: bruno.token, cuerpo: { carrera: 'Derecho' } });
  assert.deepEqual((await http('GET', '/usuarios-auth/usuarios/perfil', { token: ana.token })).datos, perfilAna);
  // Los datos públicos de otra cuenta no incluyen correo ni asignaturas de interés.
  const publico = await http('GET', `/usuarios-auth/usuarios/${ana.id}`, { token: bruno.token });
  assert.equal(publico.status, 200);
  assert.equal(publico.datos.correo_institucional, undefined);
  assert.equal(publico.datos.asignaturas_interes, undefined);
});

await paso('cerrar sesión revoca el token para el perfil', async () => {
  const token = await iniciarSesion(bruno.correo, bruno.clave);
  assert.equal((await http('POST', '/usuarios-auth/auth/logout', { token })).status < 300, true);
  assert.equal((await http('GET', '/usuarios-auth/usuarios/perfil', { token })).status, 401);
});

if (process.env.SIN_REINICIO !== '1') {
  await paso('el perfil persiste tras reiniciar usuarios-auth', async () => {
    execFileSync('docker', ['compose', 'restart', 'usuarios-auth'], { cwd: RAIZ, stdio: 'ignore' });
    for (let i = 0; i < 60; i++) {
      const estado = execFileSync('docker', ['compose', 'ps', '--format', '{{.Health}}', 'usuarios-auth'], { cwd: RAIZ }).toString().trim();
      if (estado === 'healthy') break;
      await esperar(1000);
    }
    const token = await iniciarSesion(ana.correo, ana.clave);
    assert.deepEqual((await http('GET', '/usuarios-auth/usuarios/perfil', { token })).datos, perfilAna);
  });
}

console.log(`Entorno verificado: ${pasos} comprobaciones superadas.`);
