import { defineConfig } from "vite"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  root: path.resolve(here, ".."), logLevel: "warn",
  resolve: { alias: [{ find: /^\.\/firebase\.js$/, replacement: path.resolve(here, "fake-firebase.js") }] },
  build: { outDir: "dist-test", emptyOutDir: true, target: "es2020", lib: { entry: "src/main.js", formats: ["iife"], name: "SKMain", fileName: () => "main.iife.js" } }
});
