/** Lo que se nota en la mano sin mirar la pantalla. */

import { impactAsync, ImpactFeedbackStyle, notificationAsync, NotificationFeedbackType } from 'expo-haptics';
import { Vibration } from 'react-native';

/** Un toque corto al poner un disco o cambiar un número. */
export const toque = () => void impactAsync(ImpactFeedbackStyle.Light).catch(() => {});

/** Al dar una serie por hecha. */
export const hecho = () => void notificationAsync(NotificationFeedbackType.Success).catch(() => {});

/** Se acabó el descanso: dos golpes largos, que se notan con el móvil en el banco. */
export const finDelDescanso = () => Vibration.vibrate([0, 250, 120, 250]);
