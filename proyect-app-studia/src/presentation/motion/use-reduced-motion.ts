import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/** En web el hilo nativo no existe: las animaciones corren en JS. */
export const NATIVE_DRIVER = Platform.OS !== 'web';

/** true si la persona activó "reducir movimiento" en su sistema (Android, iOS o navegador). */
export function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => active && setReduce(value))
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return reduce;
}
