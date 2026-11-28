/**
 * Medidas de las animaciones de la App (sin React: se prueban con `npm test`). Animaciones cortas,
 * suaves y solo de opacidad/posición/escala, que corren en el hilo nativo y no frenan la interfaz.
 */
export const MOTION = {
  /** Aparición de tarjetas y avisos. */
  ENTER_MS: 280,
  /** Distancia que recorre un elemento al aparecer (de abajo hacia arriba). */
  ENTER_OFFSET: 12,
  /** Desfase entre elementos de una lista, para que entren uno tras otro. */
  STAGGER_MS: 45,
  /** Solo se escalonan los primeros elementos: el resto entra junto, así una lista larga no se hace esperar. */
  STAGGER_MAX_ITEMS: 6,
  /** Escala al presionar un botón o tarjeta. */
  PRESS_SCALE: 0.97,
  /** Pulso de los esqueletos de carga (ida y vuelta). */
  SKELETON_MS: 800,
  /** Indicador de la pestaña seleccionada. */
  TAB_MS: 220,
} as const;

/** Retraso de entrada del elemento `index` de una lista (0, 45, 90… hasta el tope). */
export function staggerDelay(index: number | undefined): number {
  if (index === undefined || !Number.isFinite(index) || index < 0) return 0;
  return Math.min(Math.floor(index), MOTION.STAGGER_MAX_ITEMS) * MOTION.STAGGER_MS;
}

/** Con "reducir movimiento" activado no hay desplazamientos ni escalas: solo cambia la opacidad, al instante. */
export function enterFrom(reduceMotion: boolean) {
  return reduceMotion ? { opacity: 1, translateY: 0 } : { opacity: 0, translateY: MOTION.ENTER_OFFSET };
}

export const pressScale = (reduceMotion: boolean) => (reduceMotion ? 1 : MOTION.PRESS_SCALE);
