import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig(({ mode }) => {
  const sharedEnvDir = path.resolve(process.cwd(), "../backend");
  const env = loadEnv(mode, sharedEnvDir, "");
  return {
    envDir: sharedEnvDir,
    define: {
      "process.env.BackendURL": JSON.stringify(env.BackendURL),
    },
    plugins: [react(), tailwindcss()],
  };
});
