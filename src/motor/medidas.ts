/** Peso y perímetros del cuerpo. */

/** Todo opcional: se apunta lo que se mide ese día, no todo. */
export interface Medida {
  id: string;
  actualizadoEn: string;
  /** `AAAA-MM-DD` local. */
  fecha: string;
  peso?: number;
  grasa?: number;
  musculo?: number;
  cintura?: number;
  pecho?: number;
  brazo?: number;
  pierna?: number;
  cadera?: number;
  notas?: string;
}

/** Lo que se mide, en el orden en que se pregunta. */
export const CAMPOS_DEL_CUERPO = [
  { clave: 'peso', nombre: 'Peso', unidad: 'kg' },
  { clave: 'grasa', nombre: 'Grasa', unidad: '%' },
  { clave: 'cintura', nombre: 'Cintura', unidad: 'cm' },
  { clave: 'pecho', nombre: 'Pecho', unidad: 'cm' },
  { clave: 'brazo', nombre: 'Brazo', unidad: 'cm' },
  { clave: 'pierna', nombre: 'Pierna', unidad: 'cm' },
] as const;

export type CampoDelCuerpo = (typeof CAMPOS_DEL_CUERPO)[number]['clave'];

/** Un hueco vacío es «no me lo he medido», que no es lo mismo que «mide cero». */
export function medidaVacia(m: Medida): boolean {
  return [m.peso, m.grasa, m.musculo, m.cintura, m.pecho, m.brazo, m.pierna, m.cadera].every(
    (v) => typeof v !== 'number',
  );
}
