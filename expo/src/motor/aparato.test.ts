import { describe, expect, it } from 'vitest';
import { EJERCICIOS } from '@comun/datos/ejercicios';
import { aparatoDe, desglose, discosDe, modoDe, pesoInicial } from './aparato';

const e = (id: string) => {
  const ejercicio = EJERCICIOS.find((x) => x.id === id);
  if (!ejercicio) throw new Error(`no existe ${id}`);
  return ejercicio;
};

describe('cómo se carga', () => {
  it.each([
    ['press-de-banca-con-barra', 'dos-lados', 20],
    ['press-de-banca-en-multipower', 'dos-lados', 20],
    ['curl-con-barra-z', 'dos-lados', 10],
    ['remo-en-punta-con-barra-t', 'un-lado', 20],
    ['landmine-press', 'un-lado', 20],
    ['remo-en-maquina-t', 'un-lado', 0],
    ['prensa-de-piernas-45', 'dos-lados', 0],
    ['prensa-de-piernas-horizontal', 'placas', 0],
    ['sentadilla-hack-en-maquina', 'dos-lados', 0],
    ['remo-en-maquina-de-palanca', 'dos-lados', 0],
    ['elevacion-de-talones-sentado-en-maquina', 'un-lado', 0],
    ['jalon-al-pecho-en-maquina', 'placas', 0],
    ['cruces-en-polea-alta', 'placas', 0],
    ['press-de-banca-con-mancuernas', 'numero', 0],
  ])('%s: %s, vacío pesa %i', (id, carga, barra) => {
    expect(aparatoDe(e(id), undefined)).toMatchObject({ carga, barra });
  });

  it('lo que se diga a mano manda', () => {
    const a = aparatoDe(e('prensa-de-piernas-45'), { carga: 'placas', placa: 15 });
    expect(a).toMatchObject({ carga: 'placas', placa: 15 });
    expect(aparatoDe(e('press-de-banca-con-barra'), { barra: 15 }, 80).barra).toBe(15);
  });
});

describe('la cuenta en palabras', () => {
  it.each([
    ['press-de-banca-con-barra', 82.5, 'Barra de 20 y 31,25 por lado'],
    ['press-de-banca-con-barra', 20, 'Sólo la barra, de 20'],
    ['press-de-banca-con-barra', 83, 'Barra de 20 y 31,5 por lado. No hay disco para 0,25'],
    ['curl-con-barra-z', 30, 'Barra de 10 y 10 por lado'],
    ['curl-con-barra-z', 5, '2,5 por lado'],
    ['remo-en-punta-con-barra-t', 50, 'Barra de 20 y 30 en discos'],
    ['prensa-de-piernas-45', 200, '100 por lado'],
    ['jalon-al-pecho-en-maquina', 55, '5 placas de 10 y 5 encima'],
    ['jalon-al-pecho-en-maquina', 58, '5 placas de 10 y 7,5 encima. Faltan 0,5'],
    ['jalon-al-pecho-en-maquina', 0, 'Toca la placa del pasador. Cada una pesa 10'],
    ['press-de-banca-con-mancuernas', 24, ''],
  ])('%s con %d', (id, peso, texto) => {
    expect(desglose(peso, aparatoDe(e(id), undefined, peso))).toBe(texto);
  });

  it('los discos de un solo lado no se parten por la mitad', () => {
    expect(discosDe(50, aparatoDe(e('remo-en-punta-con-barra-t'), undefined, 50)).discos).toEqual([25, 5]);
    expect(discosDe(80, aparatoDe(e('press-de-banca-con-barra'), undefined, 80)).discos).toEqual([25, 5]);
  });
});

it('la primera vez se propone la barra vacía, y con lo demás nada', () => {
  expect(pesoInicial(aparatoDe(e('press-de-banca-con-barra'), undefined))).toBe(20);
  expect(pesoInicial(aparatoDe(e('prensa-de-piernas-45'), undefined))).toBeUndefined();
  expect(pesoInicial(aparatoDe(e('jalon-al-pecho-en-maquina'), undefined))).toBeUndefined();
});

it('el cardio que sólo cuenta tiempo también va en minutos', () => {
  expect(modoDe(e('comba'))).toBe('cardio');
  expect(modoDe(e('plancha-copenhague'))).toBe('tiempo');
  expect(modoDe(e('flexiones'))).toBe('cuerpo');
  expect(modoDe(e('paseo-del-granjero'))).toBe('kilos');
});
