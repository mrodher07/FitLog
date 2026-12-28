import { describe, expect, it } from 'vitest';
import { entrenoVacio, rutinaVacia } from '@comun/motor/rutinas';
import { abrir as leer, asentar, vaciar, type DiscoAntiguo } from './almacen';
import { crearCopia, fusionar, leerCopia } from './copia';
import { discoDeMemoria, guardarJson, type Disco } from './disco';
import { AJUSTES_POR_DEFECTO, DATOS_VACIOS, type Datos } from './formato';

/** Lo que hace la aplicación al arrancar: leer y, si hace falta, dejar escrito lo traído. */
async function abrir(disco: Disco, antiguo?: DiscoAntiguo) {
  const apertura = await leer(disco, antiguo);
  if (apertura.porAsentar) await asentar(disco, apertura);
  return { datos: apertura.datos, traidos: apertura.traidos };
}

const estropear = (texto: string) =>
  [...new TextEncoder().encode(texto)].map((b) => String.fromCharCode(b)).join('');

const entreno = (id: string, extra: object = {}) => ({
  id,
  actualizadoEn: '2026-08-19T19:00:00.000000',
  fecha: '2026-08-19',
  nombre: 'Torso',
  rutinaId: null,
  diaId: null,
  comienzo: '2026-08-19T18:00:00.000000',
  fin: '2026-08-19T19:00:00.000000',
  ejercicios: [],
  ...extra,
});

/** Lo que deja en su carpeta la aplicación de Flutter. */
const deFlutter = (entrenos: object[], ajustes: object = {}) =>
  discoDeMemoria({
    'entrenos.json': JSON.stringify(entrenos),
    'rutinas.json': JSON.stringify([
      { id: 'r1', actualizadoEn: '2026-08-01T10:00:00.000000', nombre: estropear('Día de pierna'), descripcion: null, favorita: true, dias: [] },
    ]),
    'ejercicios.json': JSON.stringify([
      { id: 'prensa-nueva', nombre: 'Prensa nueva', grupo: 'Cuádriceps', equipo: 'máquina', secundarios: ['Glúteos'], medida: 'peso-reps', unilateral: false, propio: true },
    ]),
    'medidas.json': JSON.stringify([{ id: 'm1', actualizadoEn: '2026-08-01T10:00:00', fecha: '2026-08-01', peso: 78.4, grasa: null }]),
    'ajustes.json': JSON.stringify({ nombre: 'Prueba', tema: 'claro', descansoPorDefecto: 120, avisoDescanso: true, avisoConPantallaApagada: false, ultimaCopia: null, ...ajustes }),
  });

describe('la primera vez que se abre', () => {
  it('sin nada de antes, empieza vacía y no vuelve a buscar', async () => {
    const disco = discoDeMemoria();
    expect(await abrir(disco, discoDeMemoria())).toEqual({ datos: DATOS_VACIOS, traidos: null });
    const despues = await abrir(disco, deFlutter([entreno('a')]));
    expect(despues.traidos).toBeNull();
  });

  it('trae todo lo de la aplicación anterior, con las tildes arregladas', async () => {
    const disco = discoDeMemoria();
    const antiguo = deFlutter([entreno('a'), entreno('b', { fecha: '2026-08-21', comienzo: '2026-08-21T18:00:00' })]);
    const antes = { ...antiguo.archivos };
    const { datos, traidos } = await abrir(disco, antiguo);

    expect(traidos).toBe(2);
    expect(datos.entrenos.map((e) => e.id)).toEqual(['b', 'a']);
    expect(datos.rutinas[0]).toMatchObject({ nombre: 'Día de pierna', favorita: true });
    expect(datos.ejercicios[0]).toMatchObject({ id: 'prensa-nueva', equipo: 'máquina', secundarios: ['Glúteos'] });
    expect(datos.medidas[0]).toMatchObject({ peso: 78.4 });
    expect(datos.ajustes).toEqual({
      ...AJUSTES_POR_DEFECTO, nombre: 'Prueba', tema: 'claro', descansoPorDefecto: 120, avisoConPantallaApagada: false,
    });

    /* Lo viejo no se toca, y a la segunda se lee de lo nuevo. */
    expect(antiguo.archivos).toEqual(antes);
    expect(await abrir(disco, antiguo)).toEqual({ datos, traidos: null });
  });

  it('un entreno a medias sigue a medias', async () => {
    const { datos } = await abrir(discoDeMemoria(), deFlutter([entreno('a', { fin: null })]));
    expect(datos.entrenos[0]).toMatchObject({ id: 'a', fin: null });
  });

  it('si se corta a mitad, la siguiente vez se completa sin duplicar', async () => {
    const disco = discoDeMemoria();
    const antiguo = deFlutter([entreno('a'), entreno('b')]);
    let quedan = 4;
    const escribir = disco.escribir;
    disco.escribir = async (archivo, texto) => {
      if (quedan-- <= 0) throw new Error('apagón');
      await escribir(archivo, texto);
    };
    await expect(abrir(disco, antiguo)).rejects.toThrow('apagón');
    disco.escribir = escribir;
    const { datos, traidos } = await abrir(disco, antiguo);
    expect(traidos).toBe(2);
    expect(datos.entrenos.map((e) => e.id).sort()).toEqual(['a', 'b']);
    expect(datos.rutinas).toHaveLength(1);
  });

  it('un archivo viejo estropeado no impide traer los demás', async () => {
    const antiguo = deFlutter([entreno('a')]);
    antiguo.archivos['rutinas.json'] = '[{"id":"r1","nom';
    const { datos } = await abrir(discoDeMemoria(), antiguo);
    expect(datos.entrenos).toHaveLength(1);
    expect(datos.rutinas).toEqual([]);
  });

  it('empezar de cero se lleva también lo de la versión anterior', async () => {
    const disco = discoDeMemoria();
    const antiguo = deFlutter([entreno('a')]);
    await abrir(disco, antiguo);
    expect(await vaciar(disco, antiguo)).toEqual(DATOS_VACIOS);
    expect(Object.keys(antiguo.archivos)).toEqual([]);
    expect(Object.keys(disco.archivos)).toEqual(['migracion.json']);
    expect((await abrir(disco, deFlutter([entreno('a')]))).datos).toEqual(DATOS_VACIOS);
  });
});

describe('la copia de seguridad', () => {
  const datos: Datos = {
    ...DATOS_VACIOS,
    entrenos: [{ ...entrenoVacio('Pecho'), id: 'e1', fin: '2026-08-19T19:00:00.000Z' }],
    rutinas: [{ ...rutinaVacia('Tirón'), id: 'r1' }],
  };

  it('va y vuelve igual', () => {
    const vuelta = leerCopia(crearCopia(datos));
    expect(vuelta.entrenos).toEqual(datos.entrenos);
    expect(vuelta.rutinas).toEqual(datos.rutinas);
  });

  it('restaurarla dos veces no duplica ni dice que ha traído nada', () => {
    const copia = leerCopia(crearCopia(datos));
    const una = fusionar(DATOS_VACIOS, copia);
    expect(una.importados).toBe(2);
    const otra = fusionar(una.datos, copia);
    expect(otra.importados).toBe(0);
    expect(otra.datos).toEqual(una.datos);
  });

  it('si chocan gana lo tocado más tarde', () => {
    const viejo = { ...datos.rutinas[0], nombre: 'Viejo', actualizadoEn: '2020-01-01T00:00:00.000Z' };
    const { datos: tras } = fusionar(datos, { entrenos: [], rutinas: [viejo], ejercicios: [], medidas: [] });
    expect(tras.rutinas[0].nombre).toBe('Tirón');
  });

  it('un entreno a medias de la copia llega terminado', () => {
    const aMedias = { ...entrenoVacio('Viejo'), id: 'x', comienzo: '2026-01-01T10:00:00.000Z', actualizadoEn: '2026-01-01T11:00:00.000Z' };
    const { datos: tras } = fusionar(datos, { entrenos: [aMedias], rutinas: [], ejercicios: [], medidas: [] });
    expect(tras.entrenos.find((e) => e.id === 'x')!.fin).toBe('2026-01-01T11:00:00.000Z');
  });

  it('un archivo que no es una copia lo dice', () => {
    expect(() => leerCopia('hola')).toThrow('no se entiende');
    expect(() => leerCopia('{"nada":1}')).toThrow('no es una copia');
    expect(() => leerCopia('[]')).toThrow('no es una copia');
    expect(leerCopia(`\uFEFF${crearCopia(datos)}`).entrenos).toHaveLength(1);
  });

  it('los ajustes del móvil no los pisa la copia', () => {
    const ajustes = { ...AJUSTES_POR_DEFECTO, nombre: 'Yo' };
    expect(fusionar({ ...DATOS_VACIOS, ajustes }, leerCopia(crearCopia(datos))).datos.ajustes).toEqual(ajustes);
  });
});

describe('lo guardado por esta versión', () => {
  it('vuelve igual al abrir', async () => {
    const disco = discoDeMemoria();
    await abrir(disco);
    const e = entrenoVacio('Pierna');
    await guardarJson(disco, 'entrenos', [e]);
    expect((await abrir(disco)).datos.entrenos).toEqual([e]);
  });
});
