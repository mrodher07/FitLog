/**
 * El aviso de que se acabó el descanso, con la aplicación delante o con el móvil en el bolsillo.
 *
 * Se programa en Android en el momento en que empieza el descanso, como una alarma. Antes lo
 * llevaba un temporizador de la propia aplicación, y tenía un agujero: si Android la cerraba para
 * liberar memoria —en mitad de un descanso de tres minutos, por ejemplo—, no avisaba nadie. Así
 * suena aunque la aplicación ya no esté.
 */

import * as Notificaciones from 'expo-notifications';

/** Dos canales, porque en Android la vibración es del canal y no se puede cambiar por aviso. */
const CANAL = 'descanso';
const CANAL_CALLADO = 'descanso-sin-vibrar';
const AVISO = 'fin-del-descanso';

/* Con la aplicación delante no hace falta tapar la pantalla con un aviso: ya se está viendo. */
Notificaciones.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function prepararCanal(vibrar: boolean): Promise<string> {
  const id = vibrar ? CANAL : CANAL_CALLADO;
  await Notificaciones.setNotificationChannelAsync(id, {
    name: vibrar ? 'Descanso entre series' : 'Descanso entre series, sin vibrar',
    description: 'Avisa cuando acaba el descanso.',
    importance: Notificaciones.AndroidImportance.HIGH,
    enableVibrate: vibrar,
    vibrationPattern: vibrar ? [0, 250, 120, 250] : null,
    lockscreenVisibility: Notificaciones.AndroidNotificationVisibility.PUBLIC,
  });
  return id;
}

/**
 * Pide permiso para avisar, si hace falta, y dice si se tiene. Android sólo pregunta las dos
 * primeras veces; después contesta que no sin enseñar nada, y hay que ir a los ajustes del móvil.
 */
export async function pedirPermiso(): Promise<boolean> {
  /* Sin un canal creado, Android 13 y siguientes ni siquiera enseñan la pregunta. */
  await prepararCanal(true);
  const actual = await Notificaciones.getPermissionsAsync();
  if (actual.granted) return true;
  return (await Notificaciones.requestPermissionsAsync()).granted;
}

export async function tengoPermiso(): Promise<boolean> {
  return (await Notificaciones.getPermissionsAsync()).granted;
}

/** Programa el aviso. Si ya había uno, lo sustituye: sólo hay un descanso a la vez. */
export async function avisarA(fin: number, cuerpo: string, vibrar: boolean): Promise<void> {
  if (fin <= Date.now()) return;
  const channelId = await prepararCanal(vibrar);
  await Notificaciones.scheduleNotificationAsync({
    identifier: AVISO,
    content: { title: 'Descanso terminado', body: cuerpo, sound: 'default' },
    trigger: {
      type: Notificaciones.SchedulableTriggerInputTypes.DATE,
      date: fin,
      channelId,
      /* Como un despertador: es lo único que ningún fabricante retrasa para ahorrar batería, y un
         aviso de noventa segundos que llega a los cinco minutos no avisa de nada. */
      delivery: 'alarmClock',
    },
  });
}

/** Quita el aviso que ya haya salido: si se ha vuelto a la aplicación, ya se sabe. */
export async function recoger(): Promise<void> {
  await Notificaciones.dismissNotificationAsync(AVISO);
}

/** Quita el aviso programado y el que ya hubiera salido. */
export async function callar(): Promise<void> {
  await Notificaciones.cancelScheduledNotificationAsync(AVISO);
  await recoger();
}
