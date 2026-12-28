/**
 * Dónde se está dentro de la aplicación.
 *
 * Hay tres capas, y son las que uno tiene en la cabeza al usarla: la **pestaña** de abajo, las
 * **páginas** que se abren encima y ocupan toda la pantalla, y las **hojas** que asoman desde
 * abajo para una cosa concreta. El botón de atrás de Android quita siempre la de más arriba.
 *
 * Es propio y no una librería porque son cien líneas, y las librerías de navegación traen módulos
 * de Android: cada vez que subieran de versión habría que volver a instalar la aplicación a mano,
 * que es justo lo que se quiere dejar de hacer.
 */

import type { ReactElement } from 'react';

export type Pestana = 'semana' | 'entrenar' | 'ejercicios' | 'rutinas' | 'progreso';

export interface Capa {
  clave: number;
  /** Para no abrir dos veces lo mismo con un doble toque. */
  nombre: string;
  elemento: ReactElement;
  /** Ha terminado de entrar. Si es una página, desde ese momento tapa todo lo que tiene debajo. */
  puesta: boolean;
  /** Ya se ha cerrado y está terminando de salir. */
  saliendo: boolean;
}

export interface Sitio {
  pestana: Pestana;
  paginas: Capa[];
  hojas: Capa[];
}

export function crearNavegacion() {
  let sitio: Sitio = { pestana: 'semana', paginas: [], hojas: [] };
  let siguiente = 1;
  const oyentes = new Set<() => void>();

  function poner(cambio: Partial<Sitio>) {
    sitio = { ...sitio, ...cambio };
    for (const avisar of oyentes) avisar();
  }

  const abiertas = (capas: Capa[]) => capas.filter((c) => !c.saliendo);
  const cerrar = (capas: Capa[], clave?: number) => {
    const cual = clave ?? abiertas(capas).at(-1)?.clave;
    return capas.map((c) => (c.clave === cual ? { ...c, saliendo: true } : c));
  };
  const cerrarTodas = (capas: Capa[]) => capas.map((c) => ({ ...c, saliendo: true }));

  function abrir(tipo: 'paginas' | 'hojas', nombre: string, elemento: ReactElement) {
    if (abiertas(sitio[tipo]).at(-1)?.nombre === nombre) return;
    poner({ [tipo]: [...sitio[tipo], { clave: siguiente++, nombre, elemento, puesta: false, saliendo: false }] });
  }

  return {
    leer: () => sitio,
    suscribir(avisar: () => void) {
      oyentes.add(avisar);
      return () => void oyentes.delete(avisar);
    },

    irA: (pestana: Pestana) => poner({ pestana, paginas: cerrarTodas(sitio.paginas), hojas: cerrarTodas(sitio.hojas) }),
    /** Abre una página encima de lo que haya. Las hojas se cierran: ya han hecho su trabajo. */
    abrirPagina(nombre: string, elemento: ReactElement) {
      abrir('paginas', nombre, elemento);
      if (abiertas(sitio.hojas).length > 0) poner({ hojas: cerrarTodas(sitio.hojas) });
    },
    abrirHoja: (nombre: string, elemento: ReactElement) => abrir('hojas', nombre, elemento),
    cerrarPagina: (clave?: number) => poner({ paginas: cerrar(sitio.paginas, clave) }),
    cerrarHoja: (clave?: number) => poner({ hojas: cerrar(sitio.hojas, clave) }),

    /** Lo llama cada página cuando termina de entrar. */
    haEntrado: (clave: number) =>
      poner({ paginas: sitio.paginas.map((c) => (c.clave === clave ? { ...c, puesta: true } : c)) }),

    /** Lo llama cada capa cuando termina de salir: hasta entonces sigue pintada. */
    quitar: (clave: number) =>
      poner({
        paginas: sitio.paginas.filter((c) => c.clave !== clave),
        hojas: sitio.hojas.filter((c) => c.clave !== clave),
      }),

    /** El botón de atrás. Devuelve `false` si ya no queda nada que cerrar y toca salir. */
    atras(): boolean {
      if (abiertas(sitio.hojas).length > 0) poner({ hojas: cerrar(sitio.hojas) });
      else if (abiertas(sitio.paginas).length > 0) poner({ paginas: cerrar(sitio.paginas) });
      else if (sitio.pestana !== 'semana') poner({ pestana: 'semana' });
      else return false;
      return true;
    },
  };
}

export const navegacion = crearNavegacion();
