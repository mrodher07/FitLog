import { describe, expect, it } from 'vitest';
import { DISCOS } from '@/motor/discos';
import { CLARO, OSCURO, SERIES, type Colores } from './colores';

const canal = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
function luz(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => canal(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Contraste según WCAG: 4,5 para texto y 3 para lo que es un dibujo o una cifra grande. */
function contraste(a: string, b: string): number {
  const [clara, oscura] = [luz(a), luz(b)].sort((x, y) => y - x);
  return (clara + 0.05) / (oscura + 0.05);
}

describe.each([['oscuro', OSCURO], ['claro', CLARO]] as [string, Colores][])('el tema %s', (nombre, c) => {
  it('todo texto se lee sobre los fondos en los que se pone', () => {
    const parejas: [keyof Colores, (keyof Colores)[]][] = [
      ['texto', ['fondo', 'panel', 'panelAlto', 'acentoApagado', 'peligroFondo', 'placaLibre']],
      ['suave', ['fondo', 'panel', 'panelAlto', 'placaLibre']],
      ['acentoTexto', ['fondo', 'panel', 'panelAlto']],
      ['tintaAcento', ['acento']],
      ['tintaPlaca', ['placa']],
      ['aviso', ['fondo', 'panel']],
      ['peligro', ['fondo', 'panel', 'panelAlto', 'peligroFondo']],
    ];
    for (const [letra, fondos] of parejas) {
      for (const fondo of fondos) {
        const n = contraste(c[letra] as string, c[fondo] as string);
        expect(n, `${letra} sobre ${fondo}: ${n.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('los bordes de lo que se toca se distinguen del fondo', () => {
    expect(contraste(c.lineaFuerte, c.fondo)).toBeGreaterThanOrEqual(2);
    expect(contraste(c.hierro, c.fondo)).toBeGreaterThanOrEqual(3);
  });

  it('las dos series de los gráficos se ven sobre su panel', () => {
    const s = SERIES[nombre as 'oscuro' | 'claro'];
    for (const color of [s.ahora, s.antes]) expect(contraste(color, c.panel)).toBeGreaterThanOrEqual(3);
  });
});

it('el número de cada disco se lee encima de su color', () => {
  for (const d of DISCOS) expect(contraste(d.tinta, d.color), `${d.kg}`).toBeGreaterThanOrEqual(4.5);
});
