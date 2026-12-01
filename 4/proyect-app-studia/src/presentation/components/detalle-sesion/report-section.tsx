import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/presentation/components/app-button';
import { FilterChip } from '@/presentation/components/filter-chip';
import { TextField } from '@/presentation/components/text-field';
import { Txt } from '@/presentation/components/txt';
import { useUI } from '@/presentation/hooks/use-ui';

const REPORT_REASONS = ['Falta de respeto', 'Impuntualidad o inasistencia', 'Contenido inapropiado', 'Otro'];

type Props = {
  busy: boolean;
  /** Devuelve true si el reporte se envió (entonces el formulario se limpia y se cierra). */
  onSubmit: (reason: string, description: string) => Promise<boolean>;
};

/** BR10: botón "Reportar usuario" con su formulario (motivo + descripción). Guarda su propio estado. */
export function ReportSection({ busy, onSubmit }: Props) {
  const ui = useUI();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string | null>(null);
  const [description, setDescription] = useState('');

  const submit = async () => {
    if (await onSubmit(reason ?? '', description)) {
      setOpen(false);
      setReason(null);
      setDescription('');
    }
  };

  return (
    <>
      <AppButton label={open ? 'Cancelar reporte' : 'Reportar usuario'} variant="danger" onPress={() => setOpen((v) => !v)} />
      {open ? (
        <View style={[styles.form, { backgroundColor: ui.surfaceAlt }]}>
          <Txt variant="label">Motivo</Txt>
          <View style={styles.wrapRow}>
            {REPORT_REASONS.map((r) => (
              <FilterChip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
            ))}
          </View>
          <TextField placeholder="Describe lo ocurrido" value={description} onChangeText={setDescription} multiline />
          <AppButton label="Enviar reporte" variant="danger" disabled={busy || !reason || !description.trim()} onPress={submit} />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  form: { padding: 12, borderRadius: 14, gap: 10 },
});
