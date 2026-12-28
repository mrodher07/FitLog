/**
 * Cómo se empaqueta la aplicación.
 *
 * Los cálculos, las fechas, el catálogo y la técnica viven en `../src`, compartidos con la
 * versión web, así que hay que decirle al empaquetador que esa carpeta también existe. El
 * resto es lo que trae Expo de serie.
 */
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.watchFolders = [path.resolve(__dirname, '../src')];

module.exports = config;
