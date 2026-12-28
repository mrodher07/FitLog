/** En el navegador de pruebas no hay avisos que programar. */

export const pedirPermiso = async (): Promise<boolean> => true;
export const tengoPermiso = async (): Promise<boolean> => true;
export const avisarA = async (_fin: number, _cuerpo: string, _vibrar: boolean): Promise<void> => {};
export const recoger = async (): Promise<void> => {};
export const callar = async (): Promise<void> => {};
