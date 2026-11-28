import { useState } from 'react';
import { Animated } from 'react-native';

import { pressScale } from './motion';
import { NATIVE_DRIVER, useReducedMotion } from './use-reduced-motion';

/**
 * Leve hundimiento al presionar (escala 0.97 con resorte). Devuelve el estilo animado y los eventos para
 * un `AnimatedPressable`. Con "reducir movimiento" no escala.
 */
export function usePressScale() {
  const reduce = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const to = (value: number) =>
    Animated.spring(scale, { toValue: value, speed: 40, bounciness: 4, useNativeDriver: NATIVE_DRIVER }).start();

  return {
    scaleStyle: { transform: [{ scale }] },
    onPressIn: () => to(pressScale(reduce)),
    onPressOut: () => to(1),
  };
}
