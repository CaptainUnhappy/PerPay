// SPDX-License-Identifier: MIT

export const SESSION_COOKIE = "perpay_session";
export const SECURE_SESSION_COOKIE = "__Host-perpay_session";
export const CSRF_COOKIE = "perpay_csrf";
export const SECURE_CSRF_COOKIE = "__Host-perpay_csrf";

/**
 * Cookies mounted below a prefix use a path-scoped name instead of __Host-:
 * browsers reject the __Host- prefix unless Path is "/". That keeps the shared
 * origin's other applications from receiving or reading PerPay's cookies.
 */
export function authenticationCookiePath(basePath = ""): string {
  return basePath || "/";
}

export function sessionCookieName(secure: boolean, basePath = ""): string {
  if (basePath) return (secure ? "__Secure-" : "") + "perpay_session";
  return secure ? SECURE_SESSION_COOKIE : SESSION_COOKIE;
}

export function csrfCookieName(secure: boolean, basePath = ""): string {
  if (basePath) return (secure ? "__Secure-" : "") + "perpay_csrf";
  return secure ? SECURE_CSRF_COOKIE : CSRF_COOKIE;
}
