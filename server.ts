import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import digitalizeHandler from "./api/digitalize.js";

// Cargar variables de entorno
dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware para parsear cuerpos JSON grandes (para imágenes base64 de hasta 15MB)
  app.use(express.json({ limit: "15mb" }));
  app.use(express.urlencoded({ limit: "15mb", extended: true }));

  // Ruta principal para digitalización
  app.post("/api/digitalize", async (req, res) => {
    try {
      await digitalizeHandler(req, res);
    } catch (err: any) {
      console.error("Error capturado en el ruteador de Express:", err);
      res.status(500).json({ error: "Error en el servidor de Express al delegar la digitalización." });
    }
  });

  // Ruta de chequeo de salud
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", mode: process.env.NODE_ENV || "development" });
  });

  // Integración de Vite Middleware para desarrollo o servir estáticos en producción
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite dev middleware incorporado correctamente.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log(`Sirviendo archivos estáticos de producción desde: ${distPath}`);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Server] Corriendo en http://localhost:${PORT} - Modo: ${process.env.NODE_ENV || "development"}`);
  });
}

startServer();
