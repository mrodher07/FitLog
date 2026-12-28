/**
 * Qué se hace con un fallo que nadie ha recogido. Depende de si ya se veía algo.
 *
 * **Si todavía no se veía nada**, lo mejor es caerse. Una versión nueva que no arranca la quita Expo
 * solo: apunta que ha fallado y vuelve a la de antes. Pero la da por buena en cuanto ve algo pintado,
 * y un fallo no para la aplicación en seco: durante unas décimas lo demás sigue adelante. Si en ese
 * rato llega a salir la primera pantalla, la versión rota queda apuntada como buena, ya no se vuelve
 * atrás y se cerraría cada vez que se abriese. Por eso `App` pregunta antes si `haCaido`, y no pinta.
 *
 * **Si ya se veía**, caerse no arregla nada: esa versión ya consta como buena, y es la que saldría al
 * volver a abrirla. Se le pasa a quien esté escuchando, que es `Red`, y ella saca la página desde la
 * que se puede seguir.
 *
 * `index.ts` carga esto lo primero, para que se entere también de lo que falle al cargar lo demás.
 */

type Oyente = (fallo: unknown) => void;

let caida = false;
let oyente: Oyente | null = null;

const anterior = ErrorUtils.getGlobalHandler();

ErrorUtils.setGlobalHandler((fallo, grave) => {
  if (!grave) return anterior(fallo, grave);
  if (!oyente) {
    caida = true;
    return anterior(fallo, grave);
  }
  oyente(fallo);
  /* Como si no fuera grave: queda apuntado en el registro del móvil, pero la aplicación sigue. */
  anterior(fallo, false);
});

export const haCaido = () => caida;

/** Desde que la primera pantalla está puesta, los fallos van aquí. Devuelve cómo dejar de escuchar. */
export function alFallar(nuevo: Oyente): () => void {
  oyente = nuevo;
  return () => {
    if (oyente === nuevo) oyente = null;
  };
}
