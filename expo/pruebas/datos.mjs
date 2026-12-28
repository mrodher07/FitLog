/**
 * Diez semanas de entrenos inventados, tal como los guardaba la aplicación de Flutter.
 *
 * Empuje, tirón y pierna tres veces por semana, algo de cardio, una semana floja y el peso del
 * cuerpo bajando despacio. No son de nadie.
 */

const DIA = 86_400_000;
const dosCifras = (n) => String(n).padStart(2, '0');
const clave = (d) => `${d.getFullYear()}-${dosCifras(d.getMonth() + 1)}-${dosCifras(d.getDate())}`;

/** ejercicio, series, repeticiones, kilos y segundos de descanso. */
const DIAS = [
  ['Pecho y tríceps', [
    ['press-de-banca-con-barra', 3, '8', 80, 30],
    ['press-inclinado-con-mancuernas', 3, '10', 26, 90],
    ['cruces-en-polea-alta', 3, '12', 25, 60],
    ['fondos-en-paralelas', 3, '10', null, 90],
  ]],
  ['Espalda y bíceps', [
    ['peso-muerto-convencional', 3, '5', 120, 180],
    ['jalon-al-pecho-en-maquina', 3, '10', 55, 90],
    ['curl-con-barra-z', 3, '10', 30, 60],
  ]],
  ['Pierna y abdomen', [
    ['sentadilla-con-barra', 4, '6-8', 100, 180],
    ['prensa-de-piernas-45', 3, '10', 180, 120],
    ['plancha-copenhague', 3, '30 s', null, 60],
  ]],
];

/** Las colecciones, listas para escribirse cada una en su archivo. La última vez tocó pierna. */
export function datosDeEjemplo(ahora = new Date()) {
  let n = 0;
  const base = () => ({ id: `ejemplo-${++n}`, actualizadoEn: ahora.toISOString() });

  const rutina = {
    ...base(),
    nombre: 'Empuje, tirón y pierna',
    descripcion: 'Tres días, cuando puedo cuatro',
    favorita: true,
    dias: DIAS.map(([nombre, ejercicios], i) => ({
      id: `dia-${i + 1}`,
      nombre,
      ejercicios: ejercicios.map(([ejercicioId, series, reps, peso, descanso]) => ({ ejercicioId, series, reps, peso, descanso, notas: null })),
    })),
  };

  const entrenos = [];
  for (let hace = 30; hace >= 1; hace--) {
    const vuelta = 30 - hace;
    const [nombre, ejercicios] = DIAS[vuelta % 3];
    const comienzo = new Date(ahora.getTime() - Math.round(hace * 2.33) * DIA);
    comienzo.setHours(18, 10, 0, 0);
    entrenos.push({
      ...base(),
      fecha: clave(comienzo),
      nombre: `${rutina.nombre} · ${nombre}`,
      rutinaId: rutina.id,
      diaId: `dia-${(vuelta % 3) + 1}`,
      comienzo: comienzo.toISOString(),
      fin: new Date(comienzo.getTime() + 58 * 60_000).toISOString(),
      lugar: 'Gimnasio',
      notas: null,
      ejercicios: ejercicios.map(([ejercicioId, series, reps, peso, descanso]) => ({
        id: `${n}-${ejercicioId}`,
        ejercicioId,
        descanso,
        notas: null,
        series: Array.from({ length: series }, (_, i) => ({
          peso: peso && Math.round((peso * (0.86 + 0.14 * (vuelta / 30))) / 2.5) * 2.5,
          reps: reps.endsWith('s') ? null : parseInt(reps, 10) - (i === series - 1 ? 1 : 0),
          segundos: reps.endsWith('s') ? 30 : null,
          distancia: null,
          calorias: null,
          hecha: true,
          tipo: 'normal',
          rpe: null,
        })),
      })),
    });
  }

  const medidas = Array.from({ length: 11 }, (_, i) => ({
    ...base(),
    fecha: clave(new Date(ahora.getTime() - i * 7 * DIA)),
    peso: Math.round((78.4 + i * 0.28) * 10) / 10,
  }));

  return { entrenos: entrenos.reverse(), rutinas: [rutina], ejercicios: [], medidas, ajustes: { nombre: '', descansoPorDefecto: 90, tema: 'oscuro' } };
}
