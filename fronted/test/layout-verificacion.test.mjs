import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement, lazy } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route } from 'react-router'
import { createServer } from 'vite'
import { renderizarRuta } from './helpers/renderizar-ruta.mjs'

let vite
let AppRoutes
let Encabezado
let VerificacionCuentaPage
let configuracion
let verificacion
let MenuUsuario
let SelectorRol

before(async () => {
  vite = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error' })
  ;({ AppRoutes } = await vite.ssrLoadModule('/src/app/AppRoutes.tsx'))
  ;({ Encabezado } = await vite.ssrLoadModule('/src/shared/layout/Encabezado.tsx'))
  ;({ MenuUsuario } = await vite.ssrLoadModule('/src/shared/layout/MenuUsuario.tsx'))
  ;({ SelectorRol } = await vite.ssrLoadModule('/src/shared/layout/SelectorRol.tsx'))
  ;({ default: VerificacionCuentaPage } = await vite.ssrLoadModule('/src/features/verificacion-cuenta/pages/VerificacionCuentaPage.tsx'))
  configuracion = await vite.ssrLoadModule('/src/shared/layout/configuracion-navegacion.ts')
  verificacion = await vite.ssrLoadModule('/src/features/verificacion-cuenta/models/estado-verificacion.ts')
})

after(async () => { await vite?.close() })

function renderizar(elemento, ruta = '/') {
  return renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [ruta] }, elemento))
}

test('las rutas existentes y la verificación comparten una sola cabecera y un solo pie', async () => {
  for (const ruta of ['/materias', '/tutores', '/solicitudes/recibidas', '/verificar-cuenta', '/ruta-equipo']) {
    const html = await renderizarRuta(createElement(MemoryRouter, { initialEntries: [ruta] }, createElement(AppRoutes, null,
      createElement(Route, { path: '/ruta-equipo', element: createElement('main', null, 'Contenido del equipo') }),
    )))
    assert.equal((html.match(/<header\b/g) ?? []).length, 1, ruta)
    assert.equal((html.match(/<footer\b/g) ?? []).length, 1, ruta)
    assert.equal((html.match(/<main\b/g) ?? []).length, 1, ruta)
    assert.match(html, /Saltar al contenido/)
  }
})

test('mantiene el layout y anuncia la carga mientras una página está pendiente', () => {
  const Pendiente = lazy(() => new Promise(() => {}))
  const html = renderizar(createElement(AppRoutes, null,
    createElement(Route, { path: '/pendiente', element: createElement(Pendiente) }),
  ), '/pendiente')
  assert.match(html, /Cargando página…/)
  assert.match(html, /role="status" aria-live="polite" aria-busy="true"/)
  for (const etiqueta of ['header', 'main', 'footer']) {
    assert.equal((html.match(new RegExp('<' + etiqueta + '\\b', 'g')) ?? []).length, 1)
  }
})

test('la navegación pública usa rutas existentes y marca solamente el destino activo', () => {
  const html = renderizar(createElement(Encabezado, { enlaces: configuracion.obtenerNavegacion() }), '/materias')
  assert.match(html, /href="\/tutores"/)
  assert.match(html, /href="\/registro"/)
  assert.doesNotMatch(html, /Mi panel/)
  assert.match(html, /aria-current="page"[^>]*href="\/materias"/)
  assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1)
  assert.match(html, /aria-expanded="false"/)
})

test('configura menús por rol sin inventar identidad ni alterar los permisos del backend', () => {
  assert.equal(configuracion.obtenerUsuarioEncabezado(null), undefined)
  const sesion = { idUsuario: '9007199254740993', roles: ['TUTOR'] }
  const enlaces = configuracion.obtenerNavegacion(sesion.roles)
  const html = renderizar(createElement(Encabezado, {
    enlaces, usuario: configuracion.obtenerUsuarioEncabezado(sesion),
  }), '/disponibilidad')
  assert.match(html, /Usuario 9007199254740993/)
  assert.match(html, /href="\/solicitudes\/recibidas"/)
  assert.match(html, /href="\/disponibilidad"/)
  assert.doesNotMatch(html, /Registrarse|Martina|Diego/)
  assert.ok(!configuracion.obtenerNavegacion(['ESTUDIANTE']).some((enlace) => enlace.destino === '/solicitudes/nueva'))
  for (const [roles, selectorRol] of [[['ESTUDIANTE'], undefined], [['ESTUDIANTE'], 'Selector de contexto'], [['TUTOR'], 'Selector de contexto']]) {
    const cabecera = renderizar(createElement(Encabezado, {
      enlaces: configuracion.obtenerNavegacion(roles),
      usuario: configuracion.obtenerUsuarioEncabezado({ ...sesion, roles }), selectorRol,
    }))
    const principal = cabecera.match(/<nav[^>]*aria-label="Navegación principal"[^>]*>([\s\S]*?)<\/nav>/)[1]
    assert.doesNotMatch(principal, /Mi perfil|Solicitudes|Postulaciones|Ser tutor/)
    const destinoPanel = roles.includes('TUTOR') ? '/panel?vista=historial&amp;rol=TUTOR' : '/panel'
    const enlacePanel = principal.match(/<a\b[^>]*>Mi panel<\/a>/)[0]
    assert.ok(enlacePanel.includes('href="' + destinoPanel + '"'))
    const desplegable = cabecera.slice(cabecera.indexOf('class="menu-usuario__desplegable"'))
    assert.doesNotMatch(desplegable, /Mi panel/)
    assert.equal((cabecera.match(/>Mi panel<\/a>/g) ?? []).length, 1)
    assert.equal((cabecera.match(/href="\/postulacion-tutor"/g) ?? []).length, 1)
  }
})

test('una URL de demostración no puede presentar éxito en producción', () => {
  for (const estado of verificacion.ESTADOS_VERIFICACION) {
    assert.equal(verificacion.leerVistaVerificacion(estado, false), 'pendiente')
    assert.equal(verificacion.leerVistaVerificacion(estado, true), estado)
  }
  assert.equal(verificacion.leerVistaVerificacion('valor-no-admitido', true), 'pendiente')
  assert.equal(verificacion.leerVistaVerificacion(null, true), 'pendiente')
})

test('el desplegable distingue estudiante sin tutoría y los dos contextos de una cuenta tutora', () => {
  const menu = (rol, selectorRol) => renderizar(createElement(MenuUsuario, {
    usuario: { etiqueta: 'Camila González', rol }, selectorRol, alCerrarSesion() {},
  }))
  const estudiante = menu('Estudiante')
  assert.match(estudiante, /<button\b[^>]*aria-label="Menú de usuario: Camila González, Estudiante"[^>]*aria-expanded="false"/)
  const idDesplegable = estudiante.match(/aria-controls="([^"]+)"/)[1]
  assert.ok(estudiante.includes('id="' + idDesplegable + '" class="menu-usuario__desplegable" aria-hidden="true" inert=""'))
  assert.match(estudiante, /href="\/perfil"[^>]*>Mi perfil/)
  assert.doesNotMatch(estudiante, /disabled=""[^>]*>Mi perfil/)
  assert.doesNotMatch(estudiante, /Mi panel/)
  assert.match(estudiante, /href="\/postulacion-tutor"[^>]*>Ser tutor/)
  assert.doesNotMatch(estudiante, /Mis postulaciones|Solicitudes|selector-rol/)
  for (const [rolActivo, rol] of [['ESTUDIANTE', 'Estudiante'], ['TUTOR', 'Tutor']]) {
    const html = menu(rol, createElement(SelectorRol, { rolActivo, alCambiar() {} }))
    assert.match(html, /href="\/postulacion-tutor"[^>]*>Mis postulaciones/)
    assert.match(html, /Cerrar sesión/)
    assert.match(html, new RegExp('aria-pressed="true">' + rol + '</button>'))
    assert.equal((html.match(/aria-pressed="true"/g) ?? []).length, 1)
    assert.doesNotMatch(html, />Ser tutor</)
    assert.doesNotMatch(html, /Mi panel/)
    if (rolActivo === 'TUTOR') {
      assert.match(html, /href="\/solicitudes\/recibidas"/)
    } else {
      assert.doesNotMatch(html, /href="\/solicitudes\/recibidas"/)
    }
  }
})

test('todos los estados visuales anuncian su contenido y se identifican como demostración', () => {
  for (const estado of verificacion.ESTADOS_VERIFICACION) {
    const html = renderizar(createElement(VerificacionCuentaPage, { estado, demostracion: true }))
    assert.match(html, /Vista de demostración/)
    assert.match(html, /role="status"/)
    assert.match(html, /aria-live="polite"/)
    assert.ok(html.includes(verificacion.MENSAJES_VERIFICACION[estado].titulo))
  }
})

test('sin enlace ofrece solicitar otro; confirmar requiere una acción proporcionada por el contenedor', () => {
  const html = renderizar(createElement(VerificacionCuentaPage, { estado: 'pendiente', reenviar() {} }))
  assert.match(html, /type="email"/)
  assert.match(html, /Solicitar nuevo enlace/)
  assert.match(html, /href="\/login"/)
  assert.doesNotMatch(html, /Confirmar correo|Correo enviado|Cuenta activada/)
  const conToken = renderizar(createElement(VerificacionCuentaPage, { estado: 'pendiente', confirmar() {} }))
  assert.match(conToken, /Confirmar correo/)
})

test('el estado de carga no permite continuar y los errores ofrecen una salida navegable', () => {
  const cargando = renderizar(createElement(VerificacionCuentaPage, { estado: 'verificando' }))
  assert.match(cargando, /aria-busy="true"/)
  assert.doesNotMatch(cargando, /Ir a iniciar sesión/)
  for (const estado of ['vencida', 'invalida', 'error']) {
    const html = renderizar(createElement(VerificacionCuentaPage, { estado }))
    assert.match(html, /href="\/login"/)
  }
})

test('el reenvío no afirma que una cuenta exista y los errores no prometen que siga sin modificar', () => {
  const html = renderizar(createElement(VerificacionCuentaPage, { estado: 'pendiente', reenviar() {}, reenvio: 'enviado' }))
  assert.match(html, /Si la cuenta existe y requiere verificación/)
  assert.doesNotMatch(html, /Correo enviado|correo ya fue enviado/)
  assert.doesNotMatch(verificacion.MENSAJES_VERIFICACION.error.detalle, /no se ha modificado/)
})
