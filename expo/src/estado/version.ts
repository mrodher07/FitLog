/** La versión de la aplicación, a la vista de cualquier pantalla. La lleva `App` y la leen las demás. */

import { createContext, useContext } from 'react';
import type { Version } from '@/sistema/actualizaciones';

export const ContextoDeVersion = createContext<Version>({
  estado: 'apagada',
  de: null,
  buscar: async () => {},
  aplicar: async () => {},
});

export const useVersionActual = () => useContext(ContextoDeVersion);
