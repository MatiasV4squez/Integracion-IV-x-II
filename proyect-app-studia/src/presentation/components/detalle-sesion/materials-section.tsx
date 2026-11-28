import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Material, MaterialKind } from '@/domain/sesiones/session';
import { AppButton } from '@/presentation/components/app-button';
import { FilterChip } from '@/presentation/components/filter-chip';
import { MATERIAL_KINDS, MaterialItem } from '@/presentation/components/material-item';
import { TextField } from '@/presentation/components/text-field';
import { Txt } from '@/presentation/components/txt';
import { useUI } from '@/presentation/hooks/use-ui';

type Props = {
  materials: Material[];
  canUpload: boolean;
  /** Devuelve true si el material se subió (entonces el formulario se limpia y se cierra). */
  onUpload: (kind: MaterialKind, title: string) => boolean;
  onOpen: (material: Material) => void;
};

/** Guías y ejercicios de la sesión: listado y formulario para subir (dentro de la tarjeta de contenido). */
export function MaterialsSection({ materials, canUpload, onUpload, onOpen }: Props) {
  const ui = useUI();
  const [showForm, setShowForm] = useState(false);
  const [kind, setKind] = useState<MaterialKind>('guia');
  const [title, setTitle] = useState('');

  const submit = () => {
    if (onUpload(kind, title)) {
      setTitle('');
      setShowForm(false);
    }
  };

  return (
    <>
      <View style={[styles.divider, { backgroundColor: ui.border }]} />
      <View style={styles.between}>
        <Txt variant="label">Guías y ejercicios ({materials.length})</Txt>
        {canUpload ? <AppButton label={showForm ? 'Cancelar' : '+ Subir'} size="sm" variant="secondary" onPress={() => setShowForm((v) => !v)} /> : null}
      </View>

      {showForm ? (
        <View style={[styles.form, { backgroundColor: ui.surfaceAlt }]}>
          <View style={styles.wrapRow}>
            {MATERIAL_KINDS.map((k) => (
              <FilterChip key={k.key} label={`${k.icon} ${k.label}`} selected={kind === k.key} onPress={() => setKind(k.key)} />
            ))}
          </View>
          <TextField placeholder="Título (ej: Guía 4: Derivadas)" value={title} onChangeText={setTitle} />
          <AppButton label="Adjuntar (simulado)" onPress={submit} />
        </View>
      ) : null}

      {materials.length > 0 ? (
        materials.map((m) => <MaterialItem key={m.id} material={m} onPress={() => onOpen(m)} />)
      ) : (
        <Txt variant="small" color="muted">
          {canUpload ? 'Todavía no se han subido guías ni ejercicios.' : 'Se podrá subir material cuando la sesión esté confirmada.'}
        </Txt>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  divider: { height: 1, marginVertical: 4 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  form: { padding: 12, borderRadius: 14, gap: 10 },
});
