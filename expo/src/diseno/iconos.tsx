/** Los iconos, dibujados a mano con el mismo trazo. Todos caben en un cuadrado de 24. */

import type { ReactNode } from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

const TRAZOS = {
  volver: <Path d="M14.5 5 7.5 12l7 7" />,
  adelante: <Path d="M9.5 5l7 7-7 7" />,
  abajo: <Path d="M5 9l7 7 7-7" />,
  arriba: <Path d="M5 15l7-7 7 7" />,
  cerrar: <Path d="M6 6l12 12M18 6 6 18" />,
  mas: <Path d="M12 5v14M5 12h14" />,
  menos: <Path d="M5 12h14" />,
  hecho: <Path d="m5 12.5 4.5 4.5L19 7.5" />,
  puntos: (
    <>
      <Circle cx={5} cy={12} r={1.1} />
      <Circle cx={12} cy={12} r={1.1} />
      <Circle cx={19} cy={12} r={1.1} />
    </>
  ),
  compartir: <Path d="M12 14.5V3.5M8 7.2l4-4 4 4M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5" />,
  guardar: <Path d="M12 3.5v11M8 10.8l4 4 4-4M5 14.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-4.5" />,
  reloj: (
    <>
      <Circle cx={12} cy={13} r={8} />
      <Path d="M12 13V8.5M9.5 2.5h5" />
    </>
  ),
  buscar: (
    <>
      <Circle cx={10.5} cy={10.5} r={6.5} />
      <Path d="m15.5 15.5 5 5" />
    </>
  ),
  lista: <Path d="M4 6h16M4 12h16M4 18h10" />,
  progreso: <Path d="M3 17.5 9 11l4 3.5L21 6M15.5 6H21v5.5" />,
  ajustes: (
    <>
      <Path d="M4 7h9M18.5 7H20M4 17h1.5M11 17h9" />
      <Circle cx={15.7} cy={7} r={2.7} />
      <Circle cx={8.3} cy={17} r={2.7} />
    </>
  ),
  papelera: <Path d="M4.5 6.5h15M9.5 6.5v-2a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2M6.5 6.5l.8 12.6a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12.6" />,
  estrella: <Path d="m12 3.8 2.5 5.2 5.7.7-4.2 3.9 1.1 5.6-5.1-2.8-5.1 2.8L8 13.6 3.8 9.7 9.5 9z" />,
  copiar: <Path d="M9 9h9.5a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM5 15.5H4.5a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1H14a1 1 0 0 1 1 1V5" />,
  video: <Path d="M8 5.5v13l10.5-6.5z" />,
  lapiz: <Path d="M4.5 19.5l1-4.2L16.2 4.6a1.5 1.5 0 0 1 2.1 0l1.1 1.1a1.5 1.5 0 0 1 0 2.1L8.7 18.5z" />,
  lugar: (
    <>
      <Path d="M12 21s7-6.2 7-11.2A7 7 0 0 0 5 9.8C5 14.8 12 21 12 21z" />
      <Circle cx={12} cy={9.8} r={2.3} />
    </>
  ),
  descargar: <Path d="M12 3.5v12M7.5 11.2l4.5 4.5 4.5-4.5M5 20h14" />,
} satisfies Record<string, ReactNode>;

/** El de la semana es macizo: es una barra cargada, el dibujo que lo explica todo aquí dentro. */
const BARRA = 'M1 11h22v2H1zM4 7h3v10H4zM8 4h3v16H8zM13 4h3v16h-3zM17 7h3v10h-3z';

export type NombreDeIcono = keyof typeof TRAZOS | 'barra';

export function Icono({
  nombre,
  color,
  lado = 24,
  grosor = 2,
  relleno = false,
}: {
  nombre: NombreDeIcono;
  color: string;
  lado?: number;
  grosor?: number;
  relleno?: boolean;
}) {
  return (
    <Svg
      width={lado}
      height={lado}
      viewBox="0 0 24 24"
      fill={relleno || nombre === 'barra' ? color : 'none'}
      stroke={nombre === 'barra' ? 'none' : color}
      strokeWidth={grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {nombre === 'barra' ? <Path d={BARRA} /> : TRAZOS[nombre]}
    </Svg>
  );
}
