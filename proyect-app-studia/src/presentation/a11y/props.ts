/**
 * Props para ocultar elementos puramente decorativos (emojis, iniciales, marcas de un anillo) a los
 * lectores de pantalla, en Android, iOS y web. La información ya la entrega la etiqueta del contenedor.
 */
export const DECORATIVE = {
  accessible: false,
  importantForAccessibility: 'no-hide-descendants',
  accessibilityElementsHidden: true,
  'aria-hidden': true,
} as const;
