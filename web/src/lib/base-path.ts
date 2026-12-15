/// <reference types="vite/client" />
// The admin bundle uses Vite base "/admin/" at the root, or a prefixed base under a mount prefix.
const buildBase = import.meta.env.BASE_URL;
export const BASE_PATH = buildBase.endsWith("/admin/")
  ? buildBase.slice(0, -"/admin/".length)
  : buildBase.replace(/\/+$/, "");

export function stripBasePath(pathname: string): string {
  if (!BASE_PATH) return pathname;
  if (pathname === BASE_PATH) return "/";
  return pathname.startsWith(BASE_PATH + "/") ? pathname.slice(BASE_PATH.length) : pathname;
}