// SPDX-License-Identifier: MIT

const BASE_PATH_SEGMENT = /^[A-Za-z0-9._~-]+$/;

/** Normalize a mount prefix such as "/perpay" to "" or "/a/b". */
export function normalizeBasePath(value: string | undefined | null): string {
  const raw = (value ?? "").trim();
  if (raw === "" || raw === "/") return "";
  if (!raw.startsWith("/")) throw new Error("base path must start with '/'");
  if (/[?#\\]/.test(raw)) throw new Error("base path must not contain a query, fragment, or backslash");
  const trimmed = raw.replace(/\/+$/, "");
  if (trimmed === "") return "";
  const segments = trimmed.slice(1).split("/");
  if (segments.some((segment) => !BASE_PATH_SEGMENT.test(segment) || segment === "." || segment === "..")) {
    throw new Error("base path must use simple path segments");
  }
  return "/" + segments.join("/");
}

/** Public browser path for an application path served below a mount prefix. */
export function joinPublicPath(basePath: string, path: string): string {
  if (!path.startsWith("/")) throw new Error("public path must start with '/'");
  return basePath + path;
}

export function publicBaseUrl(origin: string, basePath: string): string {
  return origin.replace(/\/+$/, "") + basePath;
}

export function publicUrl(origin: string, basePath: string, path: string): string {
  return publicBaseUrl(origin, basePath) + path;
}
