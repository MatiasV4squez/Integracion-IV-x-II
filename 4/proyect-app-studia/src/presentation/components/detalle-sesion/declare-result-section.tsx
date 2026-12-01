import type { ClosureResult } from '@/domain/sesiones/session';
import { AppButton } from '@/presentation/components/app-button';
import { Txt } from '@/presentation/components/txt';

const RESULTS: { key: ClosureResult; label: string }[] = [
  { key: 'completada', label: 'La sesión se realizó' },
  { key: 'no_realizada', label: 'La sesión no se realizó' },
  { key: 'inasistencia', label: 'Hubo inasistencia' },
];

type Props = { busy: boolean; onDeclare: (result: ClosureResult) => void };

/** BR17: botones para declarar el resultado de la sesión (se muestra dentro de la tarjeta "Acciones"). */
export function DeclareResultSection({ busy, onDeclare }: Props) {
  return (
    <>
      <Txt variant="small" color="muted">
        ¿Cómo resultó la sesión?
      </Txt>
      {RESULTS.map((r) => (
        <AppButton key={r.key} label={r.label} variant="secondary" disabled={busy} onPress={() => onDeclare(r.key)} />
      ))}
    </>
  );
}
