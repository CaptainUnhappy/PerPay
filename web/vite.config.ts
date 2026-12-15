import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { adminInitialization } from "./dev/initialization.ts";
import { adminBasePath } from "./dev/base-path.ts";
import { normalizeBasePath } from "../src/shared/base-path.ts";

const root = fileURLToPath(new URL(".", import.meta.url));
const backend = process.env.PERPAY_DEV_API_URL ?? "http://localhost:6190";
const basePath = normalizeBasePath(process.env.PERPAY_BASE_PATH);

export default defineConfig({
  root,
  base: basePath + "/admin/",
  plugins: [
    adminBasePath(),
    adminInitialization(backend),
    react(),
    tailwindcss(),
  ],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: {
    outDir: "../web-dist/admin",
    emptyOutDir: true,
    sourcemap: false,
    target: "es2023",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (/[\\/]node_modules[\\/](?:react|react-dom|react-router|scheduler)[\\/]/.test(id)) {
            return "vendor-react";
          }
          if (/[\\/]node_modules[\\/]@tanstack[\\/]/.test(id)) {
            return "vendor-tanstack";
          }
          if (/[\\/]node_modules[\\/](?:@base-ui|@floating-ui)[\\/]/.test(id)) {
            return "vendor-ui";
          }
        },
      },
    },
  },
  server: {
    host: "127.0.0.1",
    port: 6191,
    strictPort: true,
    proxy: {
      [basePath + "/api"]: {
        target: backend,
        changeOrigin: true,
        rewrite: (path) => path.slice(basePath.length),
        configure(proxy) {
          proxy.on("proxyReq", (proxyRequest, request) => {
            const origin = request.headers.origin;
            if (
              origin === "http://127.0.0.1:6191" ||
              origin === "http://localhost:6191"
            ) {
              proxyRequest.setHeader("origin", new URL(backend).origin);
            }
          });
        },
      },
      [basePath + "/checkout"]: { target: backend, changeOrigin: true, rewrite: (path) => path.slice(basePath.length) },
      [basePath + "/assets/app"]: { target: backend, changeOrigin: true, rewrite: (path) => path.slice(basePath.length) },
      [basePath + "/assets/checkout"]: { target: backend, changeOrigin: true, rewrite: (path) => path.slice(basePath.length) },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./test/setup.ts"],
    include: ["test/**/*.test.{ts,tsx}"],
    clearMocks: true,
    restoreMocks: true,
    maxWorkers: 4,
    testTimeout: 15000,
  },
});
