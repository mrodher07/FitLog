/** Sacar una copia de los datos fuera del móvil, y volver a meterla. */

import { hoy } from '@comun/motor/fechas';
import { estado } from '@/estado/usar';
import { contar } from '@/motor/numeros';
import { decir } from '@/piezas/avisos';
import { confirmar } from '@/piezas/pedir';
import { elegirCopia, enviar, guardarFuera } from '@/sistema/archivos';

const nombre = () => `fitlog-${hoy()}.json`;
const motivo = (e: unknown) => (e instanceof Error && /[a-záéíóú] /i.test(e.message) ? e.message : 'No se ha podido');

/** Abre el «guardar como» del móvil. Es la buena: Android confirma si se ha guardado o no. */
export async function guardarCopia() {
  try {
    if (!(await guardarFuera(nombre(), estado.copia()))) return;
    estado.apuntarCopia();
    decir('Copia guardada');
  } catch {
    decir('La copia no se ha guardado. Prueba en otra carpeta, o envíala por otra aplicación.');
  }
}

/**
 * La manda por otra aplicación. Android no dice si al final se envió, así que se pregunta: dar
 * por hecha una copia que se canceló sería la peor forma de perderlo todo.
 */
export async function enviarCopia() {
  try {
    await enviar(nombre(), estado.copia());
  } catch {
    decir('No se ha podido enviar. Prueba a guardarla en el móvil.');
    return;
  }
  confirmar({
    titulo: '¿Ha llegado?',
    texto: 'Si la copia ya está en otro sitio —tu correo, tu Drive, otro chat—, dejo de recordártelo.',
    si: 'Sí, ya la tengo',
    no: 'No la he enviado',
    tranquilo: true,
    alConfirmar: () => {
      estado.apuntarCopia();
      decir('Apuntado');
    },
  });
}

export async function restaurarCopia() {
  let texto: string | null;
  try {
    texto = await elegirCopia();
  } catch {
    decir('No se ha podido abrir ese archivo. Si está en la nube, descárgalo antes.');
    return;
  }
  if (texto === null) return;
  const leido = texto;
  confirmar({
    titulo: 'Restaurar copia',
    texto: 'Se añade lo que traiga el archivo a lo que ya tienes. No se borra nada, y si algo está en los dos sitios se queda lo más reciente.',
    si: 'Restaurar',
    tranquilo: true,
    alConfirmar: () => {
      try {
        const n = estado.restaurar(leido);
        decir(n > 0 ? `He traído ${contar(n, 'registro', 'registros')}` : 'No traía nada que no tuvieras ya');
      } catch (e) {
        decir(motivo(e));
      }
    },
  });
}
