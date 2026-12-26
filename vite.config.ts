import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import { getSecurityHeaders } from "./src/lib/security.ts";
export default defineConfig(({mode}) => ({
  server: { allowedHosts: true },
  resolve: { tsconfigPaths: true },
  plugins: [nitro({serverDir:"server",routeRules:{"/**":{headers:getSecurityHeaders(mode==="production")}}}),tanstackStart(),viteReact()],
}));
