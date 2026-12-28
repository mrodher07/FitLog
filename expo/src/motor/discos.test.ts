import { describe, expect, it } from 'vitest';
import { barraPara, enPlacas, porLado, repartir, sumarPeso } from './discos';

describe('los discos', () => {
  it('se reparten de mayor a menor', () => {
    expect(repartir(porLado(80, 20))).toEqual({ discos: [25, 5], resto: 0 });
    expect(repartir(porLado(82.5, 20))).toEqual({ discos: [25, 5, 1.25], resto: 0 });
    expect(repartir(porLado(20, 20))).toEqual({ discos: [], resto: 0 });
    expect(repartir(porLado(180, 20))).toEqual({ discos: [25, 25, 25, 5], resto: 0 });
  });

  it('lo que no se puede cargar se dice, no se redondea en silencio', () => {
    expect(repartir(porLado(81, 20))).toEqual({ discos: [25, 5], resto: 0.5 });
  });

  it('cualquier peso de 2,5 en 2,5 cuadra', () => {
    for (let kg = 20; kg <= 300; kg += 2.5) {
      const { discos, resto } = repartir(porLado(kg, 20));
      expect(resto).toBe(0);
      expect(20 + 2 * discos.reduce((t, d) => t + d, 0)).toBe(kg);
    }
  });

  it('menos que la barra es la barra vacía', () => {
    expect(porLado(10, 20)).toBe(0);
  });
});

describe('la barra', () => {
  it('la olímpica mientras quepa', () => {
    expect([barraPara(undefined, undefined), barraPara(80, undefined), barraPara(20, undefined)]).toEqual([20, 20, 20]);
    expect([barraPara(17.5, undefined), barraPara(12, undefined), barraPara(5, undefined)]).toEqual([15, 10, 0]);
  });

  it('la elegida manda, aunque no cuadre', () => {
    expect(barraPara(80, 0)).toBe(0);
    expect(barraPara(5, 20)).toBe(20);
  });
});

describe('la pila de placas', () => {
  it('pasador, suplementos y lo que sobra', () => {
    expect(enPlacas(55, 10)).toEqual({ placas: 5, suplementos: [5], resto: 0 });
    expect(enPlacas(57.5, 10)).toEqual({ placas: 5, suplementos: [5, 2.5], resto: 0 });
    expect(enPlacas(52, 10)).toEqual({ placas: 5, suplementos: [], resto: 2 });
    expect(enPlacas(47.5, 5)).toEqual({ placas: 9, suplementos: [2.5], resto: 0 });
    expect(enPlacas(5, 10)).toEqual({ placas: 0, suplementos: [5], resto: 0 });
  });
});

describe('subir y bajar', () => {
  it('sin decimales raros ni pesos negativos', () => {
    expect(sumarPeso(0.1, 0.2)).toBe(0.3);
    expect(sumarPeso(2.5, -5)).toBe(0);
    expect(sumarPeso(undefined, 2.5)).toBe(2.5);
  });
});
