import { defineConfig } from "@playwright/test";
export default defineConfig({testDir:"./e2e", expect:{timeout:20_000},timeout:180_000,fullyParallel:false, workers:1,
 use:{baseURL:"http://127.0.0.1:4189",launchOptions:{executablePath:process.env.CHROMIUM_BIN||undefined,args:["--enable-webgl","--ignore-gpu-blocklist","--use-angle=swiftshader","--enable-unsafe-swiftshader"]}},
 webServer:{command:"NITRO_HOST=127.0.0.1 NITRO_PORT=4189 node .output/server/index.mjs",url:"http://127.0.0.1:4189/health",reuseExistingServer:!process.env.CI,timeout:60_000}});
