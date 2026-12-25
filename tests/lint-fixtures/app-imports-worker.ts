// Must fail: the app has the worker by its script's address alone, not its code.
import { SimServer } from '../worker/server';

export const server = SimServer;
