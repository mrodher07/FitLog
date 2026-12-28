import { afterEach, describe, expect, it, vi } from 'vitest';

type Manejador = (fallo: unknown, grave?: boolean) => void;

/** Carga el módulo de nuevas, como al abrir la aplicación, con el `ErrorUtils` que se le dé. */
async function cargar(ErrorUtils: unknown) {
  vi.resetModules();
  vi.stubGlobal('ErrorUtils', ErrorUtils);
  return import('./caidas');
}

describe('un fallo que nadie recoge', () => {
  afterEach(() => vi.unstubAllGlobals());

  function telefono() {
    const deAntes = vi.fn<Manejador>();
    let manejador: Manejador = deAntes;
    return {
      deAntes,
      fallar: (fallo: unknown, grave: boolean) => manejador(fallo, grave),
      ErrorUtils: { getGlobalHandler: () => manejador, setGlobalHandler: (m: Manejador) => void (manejador = m) },
    };
  }

  it('antes de verse nada lo apunta y lo deja seguir hasta Expo, que es quien vuelve atrás', async () => {
    const { ErrorUtils, fallar, deAntes } = telefono();
    const { haCaido } = await cargar(ErrorUtils);
    expect(haCaido()).toBe(false);
    const fallo = new Error('no arranca');
    fallar(fallo, true);
    expect(haCaido()).toBe(true);
    expect(deAntes).toHaveBeenCalledExactlyOnceWith(fallo, true);
  });

  it('cuando ya se veía algo se lo da a quien escucha, y a Android como si no fuera grave', async () => {
    const { ErrorUtils, fallar, deAntes } = telefono();
    const { alFallar, haCaido } = await cargar(ErrorUtils);
    const pantalla = vi.fn();
    const dejar = alFallar(pantalla);
    const fallo = new Error('un botón');
    fallar(fallo, true);
    expect(pantalla).toHaveBeenCalledExactlyOnceWith(fallo);
    expect(deAntes).toHaveBeenCalledExactlyOnceWith(fallo, false);
    expect(haCaido()).toBe(false);
    dejar();
    fallar(fallo, true);
    expect(pantalla).toHaveBeenCalledOnce();
    expect(haCaido()).toBe(true);
  });

  it('quien deja de escuchar no calla al que ha venido después', async () => {
    const { ErrorUtils, fallar } = telefono();
    const { alFallar } = await cargar(ErrorUtils);
    const segunda = vi.fn();
    const dejar = alFallar(vi.fn());
    alFallar(segunda);
    dejar();
    fallar(new Error('un botón'), true);
    expect(segunda).toHaveBeenCalledOnce();
  });

  it('uno que no impide seguir no cuenta', async () => {
    const { ErrorUtils, fallar, deAntes } = telefono();
    const { haCaido } = await cargar(ErrorUtils);
    fallar(new Error('una tontería'), false);
    expect(haCaido()).toBe(false);
    expect(deAntes).toHaveBeenCalledOnce();
  });
});
