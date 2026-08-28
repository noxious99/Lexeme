/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * Absolute origin of the API, with no trailing slash.
   *
   * Empty in development, where Vite proxies /api to the server and a
   * relative path is correct. Set for a deployed build, where the client
   * and the API are on different origins.
   */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
