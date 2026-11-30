import type { BorradorEncuentro } from '../services/editar-encuentro-api'

interface Propiedades {
  borrador: BorradorEncuentro
  modalidadDefinida: boolean
  onCambiar: (borrador: BorradorEncuentro) => void
  onGuardar: () => void
  onCancelar: () => void
  guardando: boolean
  bloqueado: boolean
}

export function FormularioEncuentroTutoria({ borrador, modalidadDefinida, onCambiar, onGuardar, onCancelar, guardando, bloqueado }: Propiedades) {
  return (
    <form className="tutorias__formulario" aria-label="Editar datos del encuentro" aria-busy={guardando}
      onSubmit={(evento) => { evento.preventDefault(); if (!guardando && !bloqueado) onGuardar() }}>
      {!modalidadDefinida && <label>
        Modalidad
        <select required value={borrador.modalidad} disabled={guardando}
          onChange={(evento) => onCambiar({ ...borrador, modalidad: evento.target.value as BorradorEncuentro['modalidad'] })}>
          <option value="">Selecciona una modalidad</option>
          <option value="PRESENCIAL">Presencial</option>
          <option value="EN_LINEA">En línea</option>
        </select>
      </label>}
      {!modalidadDefinida && <p className="tutorias__texto-secundario">Después de guardar, podrás editar el lugar o el enlace. La modalidad quedará fija.</p>}
      {borrador.modalidad === 'PRESENCIAL' && <label>
        Lugar
        <input required maxLength={255} value={borrador.lugar} disabled={guardando}
          onChange={(evento) => onCambiar({ ...borrador, lugar: evento.target.value })} />
      </label>}
      {borrador.modalidad === 'EN_LINEA' && <label>
        Enlace de reunión
        <input required type="url" maxLength={2048} value={borrador.enlace} disabled={guardando}
          onChange={(evento) => onCambiar({ ...borrador, enlace: evento.target.value })} />
      </label>}
      <div className="tutorias__acciones">
        <button className="boton-global boton-global--primario" type="submit" disabled={guardando || bloqueado}>
          {guardando ? 'Guardando…' : 'Guardar encuentro'}
        </button>
        <button className="boton-global boton-global--secundario" type="button" onClick={onCancelar} disabled={guardando}>Cancelar edición</button>
      </div>
    </form>
  )
}
