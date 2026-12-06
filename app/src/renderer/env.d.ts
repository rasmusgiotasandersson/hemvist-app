/// <reference types="vite/client" />
import type { Cp } from '../preload/index';
declare global { interface Window { cp: Cp } }
export {};
