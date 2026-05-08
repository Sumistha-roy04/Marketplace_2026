import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const sharedEnvDir = path.resolve(ROOT_DIR, "../backend");
  const env = loadEnv(mode, sharedEnvDir, "");
  return {
    envDir: sharedEnvDir,
    define: {
      "process.env.BackendURL": JSON.stringify(env.BackendURL),
    },
    plugins: [react(), tailwindcss()],
  };
});
