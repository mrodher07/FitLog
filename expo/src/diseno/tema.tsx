/** Con qué colores se pinta todo lo que cuelga de aquí. */

import { createContext, useContext, type ReactNode } from 'react';
import { CLARO, OSCURO, type Colores } from './colores';

const Contexto = createContext<Colores>(OSCURO);

export function Tema({ oscuro, children }: { oscuro: boolean; children: ReactNode }) {
  return <Contexto value={oscuro ? OSCURO : CLARO}>{children}</Contexto>;
}

export const useColores = () => useContext(Contexto);

/** Los colores que son texto: los únicos que se le pueden pedir a una letra. */
export type Tinta = 'texto' | 'suave' | 'acentoTexto' | 'tintaAcento' | 'aviso' | 'peligro' | 'tintaPlaca';
