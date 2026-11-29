import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { UsuarioEncabezado } from './configuracion-navegacion'
import './MenuUsuario.css'

interface Propiedades {
  usuario: UsuarioEncabezado
  alCerrarSesion?: () => void
  selectorRol?: ReactNode
  contadorSolicitudes?: ReactNode
  alNavegar?: () => void
}

export function MenuUsuario({ usuario, alCerrarSesion, selectorRol, contadorSolicitudes, alNavegar }: Propiedades) {
  const menu = useRef<HTMLDivElement>(null)
  const idDesplegable = useId()
  const [abierto, setAbierto] = useState(false)
  const esTutor = usuario.rol === 'Tutor'
  const esEstudiante = usuario.rol === 'Estudiante'
  const enlaces: { destino: string; etiqueta: ReactNode }[] = [
    { destino: '/perfil', etiqueta: 'Mi perfil' },
    { destino: '/notificaciones', etiqueta: 'Notificaciones' },
  ]
  if (esTutor) enlaces.push({ destino: '/solicitudes/recibidas', etiqueta: <>Solicitudes {abierto && contadorSolicitudes}</> })
  if ((esEstudiante || esTutor) && (selectorRol || esTutor)) {
    enlaces.push({ destino: '/postulacion-tutor', etiqueta: 'Mis postulaciones' })
  }

  useEffect(() => {
    function cerrarFuera(evento: Event) {
      if (menu.current && evento.target instanceof Node && !menu.current.contains(evento.target)) {
        setAbierto(false)
      }
    }
    document.addEventListener('pointerdown', cerrarFuera)
    document.addEventListener('focusin', cerrarFuera)
    return () => {
      document.removeEventListener('pointerdown', cerrarFuera)
      document.removeEventListener('focusin', cerrarFuera)
    }
  }, [])

  function cerrar() {
    setAbierto(false)
    alNavegar?.()
  }

  return (
    <div
      ref={menu}
      className={'menu-usuario' + (abierto ? ' menu-usuario--abierto' : '')}
      onKeyDown={(evento) => {
        if (evento.key === 'Escape' && abierto) {
          evento.preventDefault()
          setAbierto(false)
          menu.current?.querySelector<HTMLButtonElement>('.menu-usuario__activador')?.focus()
        }
      }}
    >
      <button
        type="button"
        className="menu-usuario__activador"
        aria-label={'Menú de usuario: ' + usuario.etiqueta + ', ' + usuario.rol}
        aria-expanded={abierto}
        aria-controls={idDesplegable}
        onClick={() => setAbierto((actual) => !actual)}
      >
        <span className="menu-usuario__avatar" aria-hidden="true" />
        <span className="menu-usuario__identidad">
          <strong>{usuario.etiqueta}</strong>
          <span>{usuario.rol}</span>
        </span>
        <svg className="menu-usuario__flecha" width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div id={idDesplegable} className="menu-usuario__desplegable" aria-hidden={!abierto} inert={!abierto}>
        <div className="menu-usuario__contenido">
          <div className="menu-usuario__cuerpo">
            <nav className="menu-usuario__enlaces" aria-label="Mi cuenta">
              {enlaces.map(({ destino, etiqueta }) => (
                <Link key={destino} className="menu-usuario__opcion" to={destino} onClick={cerrar}>{etiqueta}</Link>
              ))}
            </nav>
            {(esEstudiante || esTutor) && <>
              <p className="menu-usuario__contexto">Cambiar contexto</p>
              {selectorRol || (esEstudiante ? (
                <Link className="menu-usuario__opcion menu-usuario__opcion--primaria" to="/postulacion-tutor" onClick={cerrar}>Ser tutor</Link>
              ) : <p className="menu-usuario__aviso">Contexto Tutor</p>)}
            </>}
          </div>
          {alCerrarSesion && (
            <div className="menu-usuario__pie">
              <button type="button" className="menu-usuario__opcion" onClick={() => { cerrar(); alCerrarSesion() }}>Cerrar sesión</button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
