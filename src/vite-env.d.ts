/// <reference types="vite/client" />

/**
 * Replaced at build time by vite.config.ts. True when the UI is built on Vercel,
 * where Socket.IO is served from an API function instead of the default path.
 */
declare const __VERCEL__: boolean;

interface ImportMetaEnv {
  /**
   * Absolute URL of the Socket.IO game server when the UI is hosted separately
   * (e.g. Vercel). Leave empty to connect to the same origin (local dev proxy
   * or a single-service deployment that serves both the UI and the API).
   */
  readonly VITE_SERVER_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
