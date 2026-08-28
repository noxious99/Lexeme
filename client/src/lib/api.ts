/* ============================================================
   Where the API is

   In development the client and the server share an origin: Vite proxies
   /api to localhost:3000, so a relative path is correct and the session
   cookie needs no CORS dance. That is why the base is empty by default.

   In production they are two different origins — the client on a static
   host, the API on its own — so the base has to be absolute, and every
   request becomes cross-site. Two things follow from that, and both are
   easy to get wrong once and then not notice:

     the browser will not attach the session cookie unless the request
     says credentials: 'include', and

     the server will not accept it unless CLIENT_ORIGIN names this origin
     and the cookie is SameSite=None; Secure

   So the fetch wrapper sets credentials rather than leaving it to each
   call site. Forgetting it does not fail loudly — the request succeeds,
   arrives without a cookie, and the API answers as though nobody is
   signed in.
   ============================================================ */

/** No trailing slash, so `${API}/api/x` never doubles up. */
export const API = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export function api(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${API}${path}`, { credentials: 'include', ...init })
}
