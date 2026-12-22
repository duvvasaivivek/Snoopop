import { createDirectorHandler } from '../server/director.ts';

const env = (globalThis as typeof globalThis & { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

export default { fetch: createDirectorHandler(env) };
