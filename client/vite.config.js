import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// API routes served by the Express server (server/server.js).
const API_TARGET = "http://localhost:5000";
const apiProxy = Object.fromEntries(
    ["/usersrc", "/testenv", "/ndsg"].map((route) => [route, { target: API_TARGET, changeOrigin: true }])
);

export default defineConfig({
    plugins: [react()],
    server: {
        port: 3000,
        proxy: apiProxy,
    },
    preview: {
        port: 3000,
        proxy: apiProxy,
    },
    build: {
        outDir: "build",
    },
    test: {
        environment: "node",
        include: ["src/**/*.test.{js,jsx}"],
    },
});
