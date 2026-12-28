/** Lo que se toca: botones, fichas, interruptores y campos. */

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Icono, type NombreDeIcono } from '@/diseno/iconos';
import { LETRA } from '@/diseno/letras';
import { useColores, type Tinta } from '@/diseno/tema';
import { Texto, type Papel } from '@/diseno/texto';

interface PropiedadesDeToque extends Omit<PressableProps, 'style' | 'children'> {
  /** Lo que lee en voz alta el lector de pantalla. Obligatorio si dentro no hay texto. */
  dice?: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/** Cualquier cosa que se pueda tocar. Se encoge un pelo al pulsarla: se nota que ha respondido. */
export function Toque({ dice, style, children, disabled, ...resto }: PropiedadesDeToque) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dice}
      disabled={disabled}
      {...resto}
      style={({ pressed }) => [style, pressed && estilos.pulsado, disabled && estilos.apagado]}
    >
      {children}
    </Pressable>
  );
}

type Tono = 'principal' | 'normal' | 'peligro' | 'suelto';

/** Un botón con letra. El principal es uno por pantalla: es lo que toca hacer ahora. */
export function Boton({
  texto,
  tono = 'normal',
  icono,
  grande,
  style,
  ...resto
}: PropiedadesDeToque & { texto: string; tono?: Tono; icono?: NombreDeIcono; grande?: boolean }) {
  const c = useColores();
  const [fondo, tinta]: [string | undefined, Tinta] = {
    principal: [c.acento, 'tintaAcento'] as [string, Tinta],
    normal: [c.panelAlto, 'texto'] as [string, Tinta],
    peligro: [c.peligroFondo, 'peligro'] as [string, Tinta],
    suelto: [undefined, 'texto'] as [undefined, Tinta],
  }[tono];
  const papel: Papel = grande ? 'boton' : 'fuerte';
  return (
    <Toque {...resto} style={[estilos.boton, grande && estilos.botonGrande, { backgroundColor: fondo }, style]}>
      {icono ? <Icono nombre={icono} color={c[tinta]} lado={grande ? 24 : 20} grosor={2.2} /> : null}
      <Texto papel={papel} color={tinta} centrado numberOfLines={2} style={{ flexShrink: 1 }}>
        {texto}
      </Texto>
    </Toque>
  );
}

export function BotonDeIcono({
  icono,
  dice,
  color = 'texto',
  fondo,
  relleno,
  lado = 48,
  ...resto
}: Omit<PropiedadesDeToque, 'dice'> & {
  icono: NombreDeIcono;
  dice: string;
  color?: Tinta;
  fondo?: boolean;
  /** El dibujo macizo: una estrella puesta y una sin poner no pueden distinguirse sólo por el color. */
  relleno?: boolean;
  lado?: number;
}) {
  const c = useColores();
  return (
    <Toque
      {...resto}
      dice={dice}
      style={[
        estilos.centro,
        { width: lado, height: lado, borderRadius: 12, backgroundColor: fondo ? c.panelAlto : undefined },
        resto.style,
      ]}
    >
      <Icono nombre={icono} color={c[color]} grosor={2.2} relleno={relleno} />
    </Toque>
  );
}

/** Una opción de varias: un filtro, un sitio, un tipo de serie. */
export function Ficha({
  texto,
  puesta,
  style,
  ...resto
}: PropiedadesDeToque & { texto: string; puesta: boolean }) {
  const c = useColores();
  return (
    <Toque
      {...resto}
      accessibilityState={{ selected: puesta }}
      hitSlop={{ top: 4, bottom: 4 }}
      style={[estilos.ficha, { backgroundColor: puesta ? c.acento : c.panelAlto }, style]}
    >
      <Texto papel="notaFuerte" color={puesta ? 'tintaAcento' : 'texto'} style={{ fontSize: 15 }}>
        {texto}
      </Texto>
    </Toque>
  );
}

/** Pestañas dentro de una pantalla. */
export function Selector<T extends string>({
  opciones,
  valor,
  alElegir,
}: {
  opciones: { valor: T; nombre: string }[];
  valor: T;
  alElegir: (valor: T) => void;
}) {
  const c = useColores();
  /* Lo elegido es lo que sobresale, y en claro lo que sobresale es lo blanco. */
  const [carril, elegida] = c.oscuro ? [c.panel, c.panelAlto] : [c.panelAlto, c.panel];
  return (
    <View accessibilityRole="tablist" style={[estilos.selector, { backgroundColor: carril }]}>
      {opciones.map((o) => {
        const puesta = o.valor === valor;
        return (
          <Toque
            key={o.valor}
            accessibilityRole="tab"
            accessibilityState={{ selected: puesta }}
            onPress={() => alElegir(o.valor)}
            style={[estilos.opcion, puesta && { backgroundColor: elegida }]}
          >
            <Texto papel="notaFuerte" color={puesta ? 'texto' : 'suave'} numberOfLines={1} style={{ fontSize: 15 }}>
              {o.nombre}
            </Texto>
          </Toque>
        );
      })}
    </View>
  );
}

/** Encendido o apagado, con su explicación. Toda la fila es el botón, no sólo el dibujo. */
export function Interruptor({
  titulo,
  nota,
  puesto,
  alCambiar,
}: {
  titulo: string;
  nota?: string;
  puesto: boolean;
  alCambiar: (puesto: boolean) => void;
}) {
  const c = useColores();
  return (
    <Toque
      accessibilityRole="switch"
      accessibilityState={{ checked: puesto }}
      onPress={() => alCambiar(!puesto)}
      style={estilos.interruptor}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Texto papel="fuerte">{titulo}</Texto>
        {nota ? <Texto papel="nota" color="suave">{nota}</Texto> : null}
      </View>
      <View style={[estilos.carril, { backgroundColor: puesto ? c.acento : c.lineaFuerte }]}>
        <View
          style={[
            estilos.pomo,
            { backgroundColor: puesto ? c.tintaAcento : c.fondo, transform: [{ translateX: puesto ? 22 : 0 }] },
          ]}
        />
      </View>
    </Toque>
  );
}

/** Lo que hay que hacer para guardar lo que tenga a medias cada campo abierto. */
const camposAbiertos = new Set<() => void>();

/**
 * Guarda ya lo que se esté escribiendo.
 *
 * Hay que llamarlo antes de mover o quitar lo que se edita. En Android un botón se puede pulsar
 * sin salir del campo, así que lo escrito se guardaría después, y para entonces en ese puesto ya
 * hay otra cosa: las repeticiones de un ejercicio acabarían en el de al lado.
 */
export function guardarLoEscrito() {
  for (const guardar of [...camposAbiertos]) guardar();
}

/**
 * Un campo para escribir. Guarda al salir y no a cada letra; y si se cierra la hoja con el teclado
 * todavía abierto, también: lo escrito, escrito está.
 */
export function Campo({
  etiqueta,
  valor,
  alGuardar,
  alEscribir,
  vaciarAlGuardar,
  style,
  ...resto
}: Omit<TextInputProps, 'value' | 'onChangeText'> & {
  etiqueta?: string;
  valor: string;
  /** Al terminar de escribir. */
  alGuardar?: (texto: string) => void;
  /** Con cada letra, para lo que filtra mientras se escribe. */
  alEscribir?: (texto: string) => void;
  /** Para los que añaden algo a una lista: se quedan listos para lo siguiente. */
  vaciarAlGuardar?: boolean;
}) {
  const c = useColores();
  const [texto, setTexto] = useState(valor);
  const sinGuardar = useRef<(() => void) | null>(null);
  const guardar = useCallback(() => {
    const pendiente = sinGuardar.current;
    sinGuardar.current = null;
    pendiente?.();
  }, []);
  useEffect(() => {
    camposAbiertos.add(guardar);
    return () => {
      camposAbiertos.delete(guardar);
      guardar();
    };
  }, [guardar]);
  const [enfocado, setEnfocado] = useState(false);
  const [deFuera, setDeFuera] = useState(valor);
  /* Si cambia por otro lado mientras no se está escribiendo, se enseña lo nuevo. */
  if (valor !== deFuera) {
    setDeFuera(valor);
    if (!enfocado) setTexto(valor);
  }
  return (
    <View style={{ gap: 6 }}>
      {etiqueta ? <Texto papel="notaFuerte" color="suave">{etiqueta}</Texto> : null}
      <TextInput
        accessibilityLabel={etiqueta}
        placeholderTextColor={c.suave}
        selectionColor={c.acentoTexto}
        maxFontSizeMultiplier={1.3}
        {...resto}
        value={texto}
        onFocus={() => setEnfocado(true)}
        onChangeText={(t) => {
          setTexto(t);
          alEscribir?.(t);
          sinGuardar.current = t === valor ? null : () => alGuardar?.(t);
        }}
        onBlur={() => {
          setEnfocado(false);
          guardar();
          if (vaciarAlGuardar) setTexto('');
        }}
        style={[
          estilos.campo,
          { backgroundColor: c.panelAlto, color: c.texto, borderColor: enfocado ? c.acentoTexto : c.panelAlto },
          resto.multiline && { minHeight: 88, textAlignVertical: 'top' },
          style,
        ]}
      />
    </View>
  );
}

/** Una fila que lleva a otro sitio o abre algo. */
export function Fila({
  titulo,
  nota,
  derecha,
  izquierda,
  sinLinea,
  ...resto
}: PropiedadesDeToque & {
  titulo: string;
  nota?: string;
  izquierda?: ReactNode;
  derecha?: ReactNode;
  sinLinea?: boolean;
}) {
  const c = useColores();
  return (
    <Toque
      {...resto}
      style={[estilos.fila, { borderBottomWidth: sinLinea ? 0 : StyleSheet.hairlineWidth * 2, borderColor: c.linea }]}
    >
      {izquierda}
      <View style={{ flex: 1, gap: 1 }}>
        <Texto numberOfLines={2}>{titulo}</Texto>
        {nota ? <Texto papel="nota" color="suave" numberOfLines={2}>{nota}</Texto> : null}
      </View>
      {derecha}
    </Toque>
  );
}

const estilos = StyleSheet.create({
  pulsado: { opacity: 0.72, transform: [{ scale: 0.985 }] },
  apagado: { opacity: 0.4 },
  centro: { alignItems: 'center', justifyContent: 'center' },
  boton: {
    minHeight: 50,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  botonGrande: { minHeight: 64, borderRadius: 14 },
  ficha: { minHeight: 40, paddingHorizontal: 15, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  selector: { flexDirection: 'row', borderRadius: 12, padding: 4 },
  opcion: { flex: 1, minHeight: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  interruptor: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 60, paddingVertical: 10 },
  carril: { width: 52, height: 30, borderRadius: 15, padding: 3 },
  pomo: { width: 24, height: 24, borderRadius: 12 },
  campo: {
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 2,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: LETRA.texto,
    fontSize: 17,
  },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 62, paddingVertical: 9 },
});
