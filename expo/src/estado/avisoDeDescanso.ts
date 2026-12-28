/** Que el fin del descanso se note, esté donde esté el móvil. */

import { useEffect } from 'react';
import { AppState } from 'react-native';
import { enMayuscula } from '@/motor/textos';
import { siguienteEnTexto } from '@/pantallas/entreno/Descanso';
import { decir } from '@/piezas/avisos';
import { avisarA, callar, pedirPermiso, recoger, tengoPermiso } from '@/sistema/avisos';
import { finDelDescanso } from '@/sistema/vibrar';
import { estado, useFoto } from './usar';

/** Una cosa detrás de otra: programar y cancelar a la vez podría dejar sonando un descanso saltado. */
let cola: Promise<unknown> = Promise.resolve();
const enCola = (tarea: () => Promise<void>) => {
  cola = cola.then(tarea).catch(() => {});
};

async function programar(fin: number) {
  const siguePendiente = () => estado.leer().sesion.descanso?.fin === fin;
  if (!siguePendiente()) return;
  if (!(await tengoPermiso()) && !(await pedirPermiso())) {
    /* Se deja apagado, que es la verdad, en vez de volver a preguntar en cada descanso. */
    estado.cambiarAjustes({ avisoConPantallaApagada: false });
    decir('Sin permiso no puedo avisarte con la pantalla apagada. Se cambia en Ajustes.');
    return;
  }
  /* Mientras se contestaba a la pregunta se puede haber saltado el descanso. */
  if (!siguePendiente()) return;
  const foto = estado.leer();
  const sigue = foto.sesion.descanso ? siguienteEnTexto(foto, foto.sesion.descanso) : null;
  await avisarA(fin, sigue ? `${enMayuscula(sigue.titulo)}: ${sigue.numeros}` : 'A por la siguiente serie.', foto.datos.ajustes.avisoDescanso);
}

export function useAvisoDeDescanso() {
  const { sesion, datos } = useFoto();
  const { avisoDescanso, avisoConPantallaApagada } = datos.ajustes;
  const fin = sesion.descanso?.fin ?? 0;

  useEffect(() => {
    if (fin <= Date.now()) {
      enCola(callar);
      return;
    }
    if (avisoConPantallaApagada) enCola(() => programar(fin));
    else enCola(callar);
    /* Con la aplicación delante no sale el aviso, así que vibra ella. */
    const reloj = setTimeout(() => {
      if (AppState.currentState === 'active' && avisoDescanso) finDelDescanso();
    }, fin - Date.now());
    return () => clearTimeout(reloj);
  }, [fin, avisoDescanso, avisoConPantallaApagada]);

  useEffect(() => {
    const escucha = AppState.addEventListener('change', (e) => {
      if (e === 'active') enCola(recoger);
    });
    return () => escucha.remove();
  }, []);
}
