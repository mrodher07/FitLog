/* Lo primero: si lo que se carga después falla, tiene que enterarse. */
import './src/sistema/caidas';
import { registerRootComponent } from 'expo';
import App from './App';

registerRootComponent(App);
