import { useEffect, useRef, useState } from 'react'
import type { SesionUsuario } from '../../../shared/auth/sesion-usuario'
import type { DetalleTutoria } from '../models/tutoria'
import { editarEncuentro, ErrorEditarEncuentro, type BorradorEncuentro } from '../services/editar-encuentro-api'

export function useEditarEncuentro(sesion: SesionUsuario, tutoria: DetalleTutoria | null, recargar: () => void) {
  const enCurso = useRef<AbortController | null>(null)
  const [borradorLocal, cambiar] = useState<BorradorEncuentro | null>(null)
  const modalidadGuardada = tutoria?.datos_encuentro.modalidad
  const borrador = borradorLocal && modalidadGuardada
    ? { ...borradorLocal, modalidad: modalidadGuardada } : borradorLocal
  const [guardando, setGuardando] = useState(false)
  const [guardado, setGuardado] = useState(false)
  const [error, setError] = useState<ErrorEditarEncuentro | null>(null)

  useEffect(() => () => enCurso.current?.abort(), [])

  function abrir() {
    if (!tutoria || tutoria.id_tutor !== sesion.idUsuario || tutoria.estado_sesion !== 'CONFIRMADA') return
    const datos = tutoria.datos_encuentro
    cambiar({ modalidad: datos.modalidad ?? '', lugar: datos.lugar ?? '', enlace: datos.enlace ?? '' })
    setError(null)
    setGuardado(false)
  }

  function cancelar() {
    if (enCurso.current) return
    cambiar(null)
    setError(null)
  }

  async function guardar() {
    if (!tutoria || !borrador || enCurso.current || error?.comprobarEstado) return
    const controlador = new AbortController()
    enCurso.current = controlador
    setGuardando(true)
    setError(null)
    try {
      await editarEncuentro(sesion, tutoria, borrador, controlador.signal)
      if (controlador.signal.aborted) return
      cambiar(null)
      setGuardado(true)
      recargar()
    } catch (fallo) {
      if (controlador.signal.aborted) return
      setError(fallo instanceof ErrorEditarEncuentro ? fallo
        : new ErrorEditarEncuentro('No pudimos confirmar el guardado. Actualiza el detalle.', true))
    } finally {
      enCurso.current = null
      if (!controlador.signal.aborted) setGuardando(false)
    }
  }

  return { borrador, cambiar, abrir, cancelar, guardar, guardando, guardado, error, limpiarError: () => setError(null) }
}

export type EdicionEncuentro = ReturnType<typeof useEditarEncuentro>
