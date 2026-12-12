/// <reference types="vite/client" />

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
