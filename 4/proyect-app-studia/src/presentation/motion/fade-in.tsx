import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';

import { enterFrom, MOTION, staggerDelay } from './motion';
import { NATIVE_DRIVER, useReducedMotion } from './use-reduced-motion';

/**
 * Estilo animado de entrada: desvanecido y leve deslizamiento hacia arriba, solo al montar.
 * Se aplica directo al elemento (sin vistas extra que cambien el diseño).
 */
export function useEnterAnimation(index?: number) {
  const reduce = useReducedMotion();
  const from = enterFrom(reduce);
  // useState (no useRef): el React Compiler no permite leer refs durante el render.
  const [progress] = useState(() => new Animated.Value(reduce ? 1 : 0));

  useEffect(() => {
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: reduce ? 0 : MOTION.ENTER_MS,
      delay: reduce ? 0 : staggerDelay(index),
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    });
    anim.start();
    return () => anim.stop();
    // Solo al montar: si cambia el índice (por ejemplo, al filtrar) no se repite la entrada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [from.opacity, 1] }),
    transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [from.translateY, 0] }) }],
  };
}

type Props = {
  children: ReactNode;
  /** Posición en una lista: entra después de los anteriores (escalonado). */
  index?: number;
  style?: StyleProp<ViewStyle>;
};

/** Envoltorio que aparece con `useEnterAnimation` (para elementos que no son una `Card`). */
export function FadeIn({ children, index, style }: Props) {
  const enter = useEnterAnimation(index);
  return <Animated.View style={[style, enter]}>{children}</Animated.View>;
}
