import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppButton } from '@/presentation/components/app-button';
import { Avatar } from '@/presentation/components/avatar';
import { CapacityMeter } from '@/presentation/components/capacity-meter';
import { Card } from '@/presentation/components/card';
import { EmptyState } from '@/presentation/components/empty-state';
import { ErrorState } from '@/presentation/components/error-state';
import { LoadingState } from '@/presentation/components/loading-state';
import { RatingStars } from '@/presentation/components/rating-stars';
import { ReviewCard } from '@/presentation/components/review-card';
import { ScreenContainer } from '@/presentation/components/screen-container';
import { SegmentedTabs } from '@/presentation/components/segmented-tabs';
import { StatTile } from '@/presentation/components/stat-tile';
import { Txt } from '@/presentation/components/txt';
import { AppError } from '@/shared/errors';
import { useSubjects } from '@/presentation/hooks/use-subjects';
import { useTone } from '@/presentation/hooks/use-tone';
import { useTutoria } from '@/presentation/hooks/use-tutorias';
import { useUI } from '@/presentation/hooks/use-ui';
import { useSessions } from '@/presentation/hooks/use-sessions';
import { ROUTES } from '@/presentation/navigation/access';
import type { AvailabilityBlock } from '@/domain/sesiones/session';
import { formatDate, formatTimeRange, joinDetails, plural, semesterLabel } from '@/shared/format';
import { blockOccupancy } from '@/domain/sesiones/session-machine';

type Tab = 'resumen' | 'resenas' | 'horarios' | 'historial';

type Props = { tutorId: string; subjectCode?: string };

/** Perfil PÚBLICO de un Tutor (lo ve un Tutee desde la búsqueda): resumen, reseñas, horarios con cupos e historial. El perfil propio es `mi-perfil-tutor-screen`. */
export default function PerfilPublicoTutorScreen({ tutorId, subjectCode }: Props) {
  const router = useRouter();
  const ui = useUI();
  const success = useTone('success');
  const { reserved } = useSessions();
  const { data: tutor, error, isLoading, isRefreshing, refresh } = useTutoria(tutorId);
  const { subjects } = useSubjects();
  const subjectName = (code: string) => subjects.find((s) => s.code === code)?.name;
  const [tab, setTab] = useState<Tab>('resumen');

  const distribution = useMemo(
    () => [5, 4, 3, 2, 1].map((star) => ({ star, count: tutor?.reviews.filter((r) => r.rating === star).length ?? 0 })),
    [tutor],
  );

  const days = useMemo(() => {
    const map = new Map<string, AvailabilityBlock[]>();
    for (const block of tutor?.availability ?? []) {
      const key = formatDate(block.startsAt);
      map.set(key, [...(map.get(key) ?? []), block]);
    }
    return [...map.entries()];
  }, [tutor]);

  const back = () => (router.canGoBack() ? router.back() : router.navigate(ROUTES.buscar));

  if (isLoading) {
    return (
      <ScreenContainer>
        <LoadingState message="Cargando perfil del tutor…" />
      </ScreenContainer>
    );
  }

  if (!tutor && error && !(error instanceof AppError && error.status === 404)) {
    return (
      <ScreenContainer>
        <ErrorState message={error.message} onRetry={refresh} />
        <AppButton label="Volver" variant="secondary" onPress={back} />
      </ScreenContainer>
    );
  }

  if (!tutor) {
    return (
      <ScreenContainer>
        <EmptyState icon="🙈" title="No encontramos a este tutor" message="Vuelve a la búsqueda e intenta con otro." />
        <AppButton label="Volver" onPress={back} />
      </ScreenContainer>
    );
  }

  const requestWithTutor = () =>
    router.navigate({
      pathname: ROUTES.buscar,
      params: { tutor: tutor.id, subject: subjectCode ?? tutor.subjectCodes[0] },
    });

  const maxSessions = Math.max(1, ...tutor.bySubject.map((s) => s.sessions));

  return (
    <ScreenContainer refreshing={isRefreshing} onRefresh={refresh}>
      <Pressable accessibilityRole="button" onPress={back} hitSlop={8} style={styles.back}>
        <Txt variant="label" color="primary">
          ‹ Volver
        </Txt>
      </Pressable>

      <Card>
        <View style={styles.headerRow}>
          <Avatar name={tutor.name} size={72} />
          <View style={styles.flex}>
            <Txt variant="h2">{tutor.name}</Txt>
            {joinDetails(tutor.career, semesterLabel(tutor.semester)) ? (
              <Txt variant="small" color="muted">
                {joinDetails(tutor.career, semesterLabel(tutor.semester))}
              </Txt>
            ) : null}
            {tutor.reputation !== null ? (
              <View style={styles.ratingRow}>
                <RatingStars value={Math.round(tutor.reputation)} size={16} />
                <Txt variant="label">{tutor.reputation.toFixed(1)}</Txt>
                <Txt variant="small" color="muted">
                  ({plural(tutor.ratingsCount, 'reseña', 'reseñas')})
                </Txt>
              </View>
            ) : (
              <Txt variant="small" color="muted">
                Nuevo tutor · sin reseñas aún
              </Txt>
            )}
            {tutor.verified ? (
              <View style={[styles.pill, { backgroundColor: success.bg }]}>
                <Txt variant="caption" style={{ color: success.fg, fontWeight: '700' }}>
                  ✓ Certificado de notas verificado
                </Txt>
              </View>
            ) : (
              <Txt variant="caption" color="muted">
                Certificado en revisión
              </Txt>
            )}
          </View>
        </View>
        <AppButton label="Ver horarios disponibles" onPress={requestWithTutor} />
      </Card>

      <View style={styles.tiles}>
        <StatTile value={String(tutor.stats.sessions)} label="Tutorías" />
        <StatTile value={`${tutor.stats.hours} h`} label="Horas dadas" />
        <StatTile value={tutor.stats.responseTime} label="Responde en" />
        <StatTile value={`${tutor.stats.repeatRate}%`} label="Repiten" />
      </View>

      <SegmentedTabs<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { key: 'resumen', label: 'Resumen' },
          { key: 'resenas', label: `Reseñas (${tutor.reviews.length})` },
          { key: 'horarios', label: 'Horarios' },
          { key: 'historial', label: 'Historial' },
        ]}
      />

      {tab === 'resumen' ? (
        <>
          <Card>
            <Txt variant="h3">Sobre {tutor.name.split(' ')[0]}</Txt>
            <Txt variant="body">{tutor.bio}</Txt>
          </Card>
          <Card>
            <Txt variant="h3">Materias que enseña</Txt>
            {tutor.subjectCodes.map((code) => {
              const subject = subjects.find((s) => s.code === code);
              return (
                <View key={code} style={styles.subjectRow}>
                  <View style={styles.flex}>
                    <Txt variant="label">{subject?.name ?? code}</Txt>
                    <Txt variant="caption" color="muted">
                      {code} · {subject?.units.slice(0, 2).join(' · ')}…
                    </Txt>
                  </View>
                  <AppButton
                    label="Ver horarios"
                    size="sm"
                    variant="secondary"
                    onPress={() => router.navigate({ pathname: ROUTES.buscar, params: { tutor: tutor.id, subject: code } })}
                  />
                </View>
              );
            })}
          </Card>
          {tutor.reviews.length > 0 ? (
            <Card>
              <Txt variant="h3">Distribución de calificaciones</Txt>
              {distribution.map(({ star, count }) => (
                <View key={star} style={styles.barRow}>
                  <Txt variant="caption" color="muted" style={styles.starLabel}>
                    {star} ★
                  </Txt>
                  <View style={[styles.track, { backgroundColor: ui.surfaceAlt }]}>
                    <View style={[styles.fill, { backgroundColor: ui.star, width: `${(count / tutor.reviews.length) * 100}%` }]} />
                  </View>
                  <Txt variant="caption" color="muted" style={styles.countLabel}>
                    {count}
                  </Txt>
                </View>
              ))}
            </Card>
          ) : null}
        </>
      ) : null}

      {tab === 'resenas' ? (
        tutor.reviews.length > 0 ? (
          tutor.reviews.map((review) => <ReviewCard key={review.id} review={review} subjectName={subjectName(review.subjectCode)} />)
        ) : (
          <EmptyState icon="💬" title="Aún no hay reseñas" message="Este tutor todavía no recibe calificaciones. ¡Puedes ser de los primeros!" />
        )
      ) : null}

      {tab === 'horarios' ? (
        days.length > 0 ? (
          days.map(([day, blocks]) => (
            <Card key={day}>
              <Txt variant="h3">{day}</Txt>
              {blocks.map((block) => {
                return (
                  <View key={block.id} style={[styles.blockRow, { borderColor: ui.border }]}>
                    <View style={styles.flex}>
                      <Txt variant="label">{formatTimeRange(block.startsAt, block.endsAt)}</Txt>
                      <Txt variant="caption" color="muted">
                        Capacidad máxima: {block.capacity}
                      </Txt>
                    </View>
                    <CapacityMeter enrolled={blockOccupancy(block, reserved)} capacity={block.capacity} />
                  </View>
                );
              })}
            </Card>
          ))
        ) : (
          <EmptyState icon="📅" title="Sin horarios publicados" />
        )
      ) : null}

      {tab === 'historial' ? (
        tutor.bySubject.length > 0 ? (
          <>
            <Card>
              <Txt variant="h3">Tutorías por materia</Txt>
              {tutor.bySubject.map(({ code, sessions }) => (
                <View key={code} style={styles.gap6}>
                  <View style={styles.between}>
                    <Txt variant="label">{subjectName(code) ?? code}</Txt>
                    <Txt variant="caption" color="muted">
                      {plural(sessions, 'tutoría', 'tutorías')}
                    </Txt>
                  </View>
                  <View style={[styles.track, { backgroundColor: ui.surfaceAlt }]}>
                    <View style={[styles.fill, { backgroundColor: ui.primary, width: `${(sessions / maxSessions) * 100}%` }]} />
                  </View>
                </View>
              ))}
            </Card>
            <Card>
              <Txt variant="h3">Últimas tutorías</Txt>
              {tutor.recent.map((item) => (
                <View key={`${item.subjectCode}-${item.date}`} style={[styles.blockRow, { borderColor: ui.border }]}>
                  <View style={styles.flex}>
                    <Txt variant="label">{subjectName(item.subjectCode) ?? item.subjectCode}</Txt>
                    <Txt variant="caption" color="muted">
                      {formatDate(item.date)}
                    </Txt>
                  </View>
                  <RatingStars value={item.rating} size={14} />
                </View>
              ))}
            </Card>
          </>
        ) : (
          <EmptyState icon="🌱" title="Aún sin historial" message="Este tutor todavía no completa tutorías en la plataforma." />
        )
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  back: { alignSelf: 'flex-start', paddingVertical: 4 },
  headerRow: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, marginTop: 4 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  subjectRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  starLabel: { width: 28 },
  countLabel: { width: 20, textAlign: 'right' },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  blockRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 10, borderTopWidth: 1 },
  gap6: { gap: 6 },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
});
