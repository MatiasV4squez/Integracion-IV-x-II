import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Session } from '@/domain/sesiones/session';
import { AppButton } from '@/presentation/components/app-button';
import { Card } from '@/presentation/components/card';
import { RatingStars } from '@/presentation/components/rating-stars';
import { TextField } from '@/presentation/components/text-field';
import { Txt } from '@/presentation/components/txt';
import { useUI } from '@/presentation/hooks/use-ui';

type Props = {
  session: Session;
  /** Si la acción "calificar" está disponible para el usuario (BR19: una sola vez). */
  canRate: boolean;
  busy: boolean;
  /** Devuelve true si la calificación se registró (entonces el formulario se limpia). */
  onSubmit: (rating: number, comment: string) => Promise<boolean>;
};

/** Calificaciones de una sesión completada: la recibida, la propia y el formulario para calificar. */
export function RateSessionCard({ session, canRate, busy, onSubmit }: Props) {
  const ui = useUI();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');

  if (session.status !== 'completada') return null;

  const submit = async () => {
    if (await onSubmit(rating, comment)) {
      setRating(0);
      setComment('');
    }
  };

  return (
    <Card>
      <Txt variant="h3">Calificaciones</Txt>
      <View style={styles.between}>
        <Txt variant="small" color="muted">
          Recibida
        </Txt>
        {session.receivedRating ? <RatingStars value={session.receivedRating} size={18} /> : <Txt variant="small">Pendiente</Txt>}
      </View>
      <View style={styles.between}>
        <Txt variant="small" color="muted">
          Tu calificación
        </Txt>
        {session.myRating ? <RatingStars value={session.myRating} size={18} /> : <Txt variant="small">Sin calificar</Txt>}
      </View>
      {session.myComment ? (
        <Txt variant="small" color="muted">
          “{session.myComment}”
        </Txt>
      ) : null}

      {canRate ? (
        <View style={[styles.form, { backgroundColor: ui.surfaceAlt }]}>
          <Txt variant="label">Califica esta sesión (1 a 5)</Txt>
          <RatingStars value={rating} onChange={setRating} size={34} />
          <TextField placeholder="Comentario (opcional)" value={comment} onChangeText={setComment} multiline />
          <AppButton label="Enviar calificación" disabled={busy || rating === 0} onPress={submit} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  form: { padding: 12, borderRadius: 14, gap: 10 },
});
