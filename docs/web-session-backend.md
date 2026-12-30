# Backend handoff for persistent Cric Kit web sessions

Deploy the backend change before releasing the new PWA. Keep the native and
older client contracts working throughout rollout. The frontend uses the
existing routes under the API base URL, which already includes `/api`.

## 1. Select the client contract

Use the request header `X-Dream-Team-Client: web` on the five POST routes below
to select cookie mode. The header selects the transport and is never proof of
identity. Require an allowed browser origin and JSON as described below.

For existing clients without the header, preserve the current request and
response formats, including JSON refresh tokens and `refreshExpiresAt`.
Never accept a cookie as a fallback credential on that path. In web mode,
reject body refresh tokens and never expose refresh credentials in JSON,
URLs, logs or browser-readable headers.

| POST route | Web JSON request | Successful response |
| --- | --- | --- |
| `/auth/login` | `{"email":"…","password":"…"}` | Issue cookie and access grant |
| `/auth/register` | `{"username":"…","email":"…","password":"…"}` | Issue cookie and access grant |
| `/auth/google` | `{"idToken":"…"}` | Same contract if enabled. The current web UI hides Google sign-in. |
| `/auth/refresh` | `{}` | Validate and rotate cookie, then return a new access grant |
| `/auth/logout` | `{}` | Revoke the current refresh session, expire the cookie and return 204 |

Web refresh and logout do not send an Authorization header. Read the cookie
before applying any validation that requires a native body token. Keep
`GET /auth/me`, Google linking and other protected endpoints on bearer
authentication. Ignore any incidental cookie on those routes.

Return an access grant with HTTP 200 or 201 and `Cache-Control: no-store`.
Use the existing public user fields. `expiresIn` is the remaining access token
lifetime in seconds, as a positive number. The example lifetime is illustrative.

```json
{
  "user": {
    "id": "81a9a90d-d8eb-4f8a-885a-debe2916c03c",
    "username": "sample",
    "email": "sample@example.com",
    "role": "user",
    "createdAt": "2026-12-30T00:00:00Z"
  },
  "tokenType": "Bearer",
  "accessToken": "<short-lived access token>",
  "expiresIn": 900
}
```

## 2. Issue a persistent refresh cookie

Use a host-only cookie with no Domain attribute. The server owns the name.
For a deployment at `/api`, the following is an example with seven days left
on the refresh session. Calculate Max-Age from the actual server-side expiry
on every rotation. Preserve the existing absolute session lifetime policy.

```http
Set-Cookie: __Secure-dream-refresh=<opaque-token>; Path=/api/auth; Max-Age=604800; HttpOnly; Secure; SameSite=Strict
Cache-Control: no-store
```

Set Path to the browser-visible auth prefix if a proxy changes the route.
On logout, expire the same name, host and path, including when the cookie
is absent or already expired.

```http
Set-Cookie: __Secure-dream-refresh=; Path=/api/auth; Max-Age=0; HttpOnly; Secure; SameSite=Strict
Cache-Control: no-store
```

- Reuse existing refresh token validation, revocation and atomic rotation.
  Invalidate the previous credential when issuing its replacement. Coordinate
  concurrent refreshes and avoid clearing a newer cookie on a stale response.
  The app serializes session requests across same-origin tabs when Web Locks
  are available. The server must still handle concurrency safely.
- Return **401** for a missing, expired, revoked or invalid refresh cookie.
  A fresh anonymous visit makes this call too. The picker stays available
  to guests and shows an expiry message if a signed-in session ends. Keep
  expired sessions distinct from validation errors and origin failures.
- Return **403** for rejected origins, **429** for rate limits and **5xx** for
  temporary server failures. Preserve the cookie on those failures. The app
  offers retry. A failed logout must not report success.
- Logout is idempotent. Send **204** only after revocation or if there is
  no valid session to revoke. The recovery screen also calls logout to clear
  a saved sign-in when no access token is available.

## 3. Configure hosting, CORS and CSRF protection

Prefer one HTTPS origin. For example, forward
`https://play.example.com/api/*` to the backend and build the web app with
`EXPO_PUBLIC_API_URL=https://play.example.com/api`. Forward Cookie, Set-Cookie,
Origin and the custom header unchanged. Bypass CDN caching for auth requests.
Do not redirect the browser to the upstream host.

Separate HTTPS hosts such as `play.example.com` and `api.example.com` can
also work under the same registrable domain. Two separate `*.vercel.app`
projects are cross-site because [vercel.app is a public suffix](https://publicsuffix.org/list/public_suffix_list.dat).
Use a same-origin proxy or same-site custom domains for that deployment.
[Safari blocks third-party cookies](https://webkit.org/tracking-prevention/),
so changing SameSite to None alone cannot ensure persistence.

For web session POSTs, enforce an exact Origin allowlist including scheme and
port, require the custom header and accept only application/json. Reject
missing, null or untrusted origins. Do not rely on CORS alone for CSRF
protection. Keep native requests without an Origin on their existing
non-cookie path.

For cross-origin requests, allow unauthenticated OPTIONS preflight and
return the exact allowed origin, credentials permission and Vary on actual
responses too, including errors. These example headers allow one trusted PWA origin.

```http
Access-Control-Allow-Origin: https://play.example.com
Access-Control-Allow-Credentials: true
Access-Control-Allow-Methods: POST, OPTIONS
Access-Control-Allow-Headers: Content-Type, X-Dream-Team-Client, Authorization
Vary: Origin
```

Merge these values with existing methods and headers. Keep the existing
bearer API's GET and other methods. Never use a wildcard origin for
credentialed requests. For local development, use the same hostname on both
ports, such as 127.0.0.1 on both. Prefer HTTPS. For local HTTP only, use a
separate unprefixed cookie name without Secure and keep HttpOnly and SameSite.

See [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html),
[MDN cookie attributes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie)
and [credentialed CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS).

## 4. Verify before releasing the PWA

1. With no cookie, POST refresh returns 401. The picker opens and Fantasy requests sign-in.
2. Register or log in. Inspect Set-Cookie and the JSON grant. Confirm there
   is no refresh token in the response body or browser storage accessible to scripts.
3. Reload, close and relaunch the installed PWA, then open two tabs together.
   Each successful restore rotates the cookie and returns the same user.
   Safari and a standalone PWA can have separate cookie stores. Verify a
   second launch after signing in inside the installed app.
4. Expire an access token. Confirm one refresh and a single retry of the
   protected request. Revoke the refresh session and verify return to the picker.
5. Simulate a temporary outage. Retry after recovery without signing in again.
   Log out, verify the expired cookie, then reopen and confirm login is required.
6. Verify untrusted origins and requests missing the web header cannot use
   the cookie. Check the native login, refresh and logout JSON flow separately.
