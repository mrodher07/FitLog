/** El marco de las cinco pestañas: título grande, botones a la derecha y contenido. */

import { createContext, useContext, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Texto } from '@/diseno/texto';

/** Cuánto ocupa lo que hay abajo: la barra de pestañas y, si hay un entreno en marcha, su tira. */
export const Abajo = createContext(0);
export const useAbajo = () => useContext(Abajo);

export function Titulo({ encima, titulo, nota, acciones }: { encima?: string; titulo: string; nota?: ReactNode; acciones?: ReactNode }) {
  const margen = useSafeAreaInsets();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingTop: margen.top + 10, paddingHorizontal: 20, paddingBottom: 8 }}>
      <View style={{ flex: 1 }}>
        {encima ? <Texto papel="nota" color="suave" numberOfLines={1} style={{ fontSize: 15 }}>{encima}</Texto> : null}
        <Texto papel="pagina" accessibilityRole="header" numberOfLines={1}>{titulo}</Texto>
        {nota}
      </View>
      {acciones}
    </View>
  );
}

export function Pantalla({ titulo, nota, acciones, children }: { titulo: string; nota?: ReactNode; acciones?: ReactNode; children: ReactNode }) {
  const abajo = useAbajo();
  return (
    <View style={{ flex: 1 }}>
      <Titulo titulo={titulo} nota={nota} acciones={acciones} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: abajo + 28 }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </View>
  );
}
