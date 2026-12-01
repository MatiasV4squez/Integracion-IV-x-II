import { Card } from '@/presentation/components/card';
import { ScreenContainer } from '@/presentation/components/screen-container';
import { Txt } from '@/presentation/components/txt';

export default function AyudaRoute() {
  return (
    <ScreenContainer>
      <Txt variant="body">
        Bienvenido a Studia. Aquí encontrarás instrucciones para utilizar
        las principales funciones de la plataforma.
      </Txt>

      <Card>
        <Txt variant="label">1. Publicar disponibilidad</Txt>
        <Txt variant="body">
          Ingresa a la sección de disponibilidad, selecciona una fecha,
          establece el horario y publica el bloque para que otros usuarios
          puedan reservarlo.
        </Txt>
      </Card>

      <Card>
        <Txt variant="label">2. Repetir horarios semanalmente</Txt>
        <Txt variant="body">
          Activa la opción de repetición semanal, selecciona los días que
          deseas ofrecer y establece una fecha de término. Studia generará
          los horarios correspondientes y comprobará si existen conflictos.
        </Txt>
      </Card>

      <Card>
        <Txt variant="label">3. Editar o eliminar horarios</Txt>
        <Txt variant="body">
          En la sección Mis horarios publicados puedes editar o quitar
          horarios individuales que todavía no tengan reservas.
        </Txt>
      </Card>

      <Card>
        <Txt variant="label">4. Eliminar varios horarios</Txt>
        <Txt variant="body">
          Utiliza la opción Seleccionar varios horarios, marca los bloques
          que deseas eliminar y confirma la operación. Los horarios que
          tengan reservas no se pueden seleccionar.
        </Txt>
      </Card>

      <Card>
        <Txt variant="label">5. Reservas y protección de horarios</Txt>
        <Txt variant="body">
          Los horarios que ya tienen reservas están protegidos para evitar
          que sean modificados o eliminados accidentalmente.
        </Txt>
      </Card>

      <Card>
        <Txt variant="label">¿Necesitas ayuda adicional?</Txt>
        <Txt variant="body">
          Si tienes problemas al utilizar Studia, comunícate con el equipo
          de soporte de la plataforma.
        </Txt>
      </Card>
    </ScreenContainer>
  );
}