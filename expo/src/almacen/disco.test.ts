import { describe, expect, it } from 'vitest';
import { borrarJson, discoDeMemoria, guardarJson, leerJson, type Disco } from './disco';

/** Un disco que se apaga después de `pasos` operaciones que cambian algo. */
function discoQueSeApaga(pasos: number, archivos: Record<string, string>, aMedias = false): Disco {
  const real = discoDeMemoria(archivos);
  let quedan = pasos;
  const gastar = () => {
    if (quedan <= 0) throw new Error('apagón');
    quedan -= 1;
  };
  return {
    existe: real.existe,
    leer: real.leer,
    async escribir(archivo, texto) {
      if (quedan <= 0 && aMedias) archivos[archivo] = texto.slice(0, Math.floor(texto.length / 2));
      gastar();
      await real.escribir(archivo, texto);
    },
    async renombrar(de, a) {
      gastar();
      await real.renombrar(de, a);
    },
    async borrar(archivo) {
      gastar();
      await real.borrar(archivo);
    },
  };
}

describe('guardar y leer', () => {
  it('devuelve lo guardado', async () => {
    const disco = discoDeMemoria();
    await guardarJson(disco, 'entrenos', [{ id: 'a' }]);
    await guardarJson(disco, 'entrenos', [{ id: 'a' }, { id: 'b' }]);
    expect(await leerJson(disco, 'entrenos')).toEqual([{ id: 'a' }, { id: 'b' }]);
  });

  it('lo que no existe es `null`, no un error', async () => {
    expect(await leerJson(discoDeMemoria(), 'entrenos')).toBeNull();
  });

  it('se corte donde se corte, queda lo de antes o lo nuevo, nunca nada', async () => {
    for (const aMedias of [false, true]) {
      for (let pasos = 0; pasos <= 5; pasos++) {
        const archivos: Record<string, string> = {};
        const sano = discoDeMemoria(archivos);
        await guardarJson(sano, 'entrenos', ['uno']);
        await guardarJson(sano, 'entrenos', ['uno', 'dos']);

        const roto = discoQueSeApaga(pasos, archivos, aMedias);
        const acabo = await guardarJson(roto, 'entrenos', ['uno', 'dos', 'tres']).then(() => true, () => false);

        const leido = (await leerJson(discoDeMemoria(archivos), 'entrenos')) as string[];
        expect([2, 3]).toContain(leido.length);
        if (acabo) expect(leido).toHaveLength(3);

        /* Y después del apagón se puede seguir guardando. */
        await guardarJson(discoDeMemoria(archivos), 'entrenos', ['otra']);
        expect(await leerJson(discoDeMemoria(archivos), 'entrenos')).toEqual(['otra']);
      }
    }
  });

  it('si el bueno está cortado usa el anterior y aparta el roto', async () => {
    const disco = discoDeMemoria();
    await guardarJson(disco, 'entrenos', ['uno']);
    await guardarJson(disco, 'entrenos', ['uno', 'dos']);
    disco.archivos['entrenos.json'] = '["uno","do';
    expect(await leerJson(disco, 'entrenos')).toEqual(['uno']);
    expect(disco.archivos['entrenos.roto']).toBe('["uno","do');
    await guardarJson(disco, 'entrenos', ['uno', 'tres']);
    expect(await leerJson(disco, 'entrenos')).toEqual(['uno', 'tres']);
  });

  it('borrar se lleva también las copias de reserva', async () => {
    const disco = discoDeMemoria();
    await guardarJson(disco, 'entrenos', ['uno']);
    await guardarJson(disco, 'entrenos', ['dos']);
    await borrarJson(disco, 'entrenos');
    expect(await leerJson(disco, 'entrenos')).toBeNull();
    expect(Object.keys(disco.archivos)).toEqual([]);
  });
});
