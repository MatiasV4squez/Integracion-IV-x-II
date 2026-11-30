import { obtenerUrlApi } from '../../../config/api'
import type { SesionUsuario } from '../../../shared/auth/sesion-usuario'
import { esIdentificador } from '../../../shared/utils/identificadores'
import type { DetalleTutoria } from '../models/tutoria'
import { enlaceEncuentroSeguro } from '../utils/filtros-tutorias'

export type BorradorEncuentro = { modalidad: '' | 'PRESENCIAL' | 'EN_LINEA'; lugar: string; enlace: string }

export class ErrorEditarEncuentro extends Error {
  readonly comprobarEstado: boolean

  constructor(mensaje: string, comprobarEstado = false) {
    super(mensaje)
    this.comprobarEstado = comprobarEstado
  }
}

export async function editarEncuentro(sesion: SesionUsuario, tutoria: DetalleTutoria, borrador: BorradorEncuentro, signal: AbortSignal) {
  signal.throwIfAborted()
  if (!sesion.token || !esIdentificador(sesion.idUsuario) || sesion.expiraEn <= Date.now()) {
    throw new ErrorEditarEncuentro('Tu sesión venció. Actualiza el detalle para volver a iniciar sesión.', true)
  }
  if (!esIdentificador(tutoria.id_sesion) || tutoria.id_tutor !== sesion.idUsuario || tutoria.estado_sesion !== 'CONFIRMADA') {
    throw new ErrorEditarEncuentro('Esta tutoría ya no está disponible para editar el encuentro.', true)
  }
  if (tutoria.datos_encuentro.modalidad && tutoria.datos_encuentro.modalidad !== borrador.modalidad) {
    throw new ErrorEditarEncuentro('La modalidad del encuentro ya quedó definida.')
  }

  const lugar = borrador.lugar.trim()
  const enlace = borrador.enlace.trim()
  let datos: { modalidad: BorradorEncuentro['modalidad']; lugar?: string; enlace?: string }
  if (borrador.modalidad === 'PRESENCIAL') {
    if (!lugar || lugar.length > 255) throw new ErrorEditarEncuentro('Indica un lugar de hasta 255 caracteres.')
    datos = { modalidad: 'PRESENCIAL', lugar }
  } else if (borrador.modalidad === 'EN_LINEA') {
    if (enlace.length > 2048 || !/^https?:\/\//i.test(enlace) || /\s/.test(enlace) || enlace.includes('\\')
      || !enlaceEncuentroSeguro(enlace)) throw new ErrorEditarEncuentro('Indica un enlace HTTP o HTTPS válido, sin credenciales.')
    datos = { modalidad: 'EN_LINEA', enlace }
  } else {
    throw new ErrorEditarEncuentro('Selecciona la modalidad del encuentro.')
  }

  const incierto = () => new ErrorEditarEncuentro('No pudimos confirmar el guardado. Actualiza el detalle para comprobar los datos.', true)
  try {
    const respuesta = await fetch(obtenerUrlApi('agendamiento-sesiones/sessions/' + tutoria.id_sesion + '/encounter'), {
      method: 'PATCH',
      headers: { Authorization: 'Bearer ' + sesion.token, 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
      cache: 'no-store',
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    })
    if (respuesta.status === 401) throw new ErrorEditarEncuentro('Tu sesión venció. Actualiza el detalle para volver a iniciar sesión.', true)
    if (respuesta.status === 409) {
      throw new ErrorEditarEncuentro('La modalidad ya quedó definida o la tutoría dejó de estar confirmada. Actualiza el detalle.', true)
    }
    if ([403, 404].includes(respuesta.status)) {
      throw new ErrorEditarEncuentro('Ya no puedes editar este encuentro con el estado mostrado. Actualiza el detalle.', true)
    }
    if (respuesta.status === 400) throw new ErrorEditarEncuentro('La API rechazó los datos. Revisa la modalidad y su información.')
    if (respuesta.status !== 204) throw incierto()
  } catch (error) {
    if (signal.aborted || error instanceof ErrorEditarEncuentro) throw error
    throw incierto()
  }
}
