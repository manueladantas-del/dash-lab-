import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;

// API routes first
app.get("/api/sheet-data", async (req, res) => {
  const envUrl = process.env.SHEET_CSV_URL || "";
  const queryUrl = (req.query.url as string) || "";
  let targetUrl = envUrl || queryUrl;

  if (!targetUrl) {
    return res.json({
      status: "empty",
      message: "Nenhuma URL de planilha configurada no servidor ou informada.",
      hasEnvUrl: false,
    });
  }

  try {
    // Auto-convert standard Google Sheets links (/edit or sharing) to export?format=csv
    const editMatch = targetUrl.match(/https:\/\/docs\.google\.com\/spreadsheets\/d\/([^/]+)/);
    if (editMatch) {
      const sheetId = editMatch[1];
      if (targetUrl.includes("/edit") || (!targetUrl.includes("pub?output=csv") && !targetUrl.includes("export?format=csv"))) {
        const gidMatch = targetUrl.match(/[?&]gid=([^&#]+)/);
        const gid = gidMatch ? gidMatch[1] : null;
        let exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
        if (gid) {
          exportUrl += `&gid=${gid}`;
        }
        targetUrl = exportUrl;
      }
    }

    // Append a cache-buster query param to prevent ANY browser or upstream intermediary caching
    const urlObj = new URL(targetUrl);
    urlObj.searchParams.set("t", Date.now().toString());

    const response = await fetch(urlObj.toString(), {
      headers: {
        "Cache-Control": "no-cache, no-store, must-revalidate",
        "Pragma": "no-cache",
        "Expires": "0"
      }
    });

    if (!response.ok) {
      throw new Error(`Falha ao obter dados: ${response.status} ${response.statusText}`);
    }
    const csvContent = await response.text();
    return res.json({
      status: "success",
      data: csvContent,
      source: envUrl ? "env" : "query",
      hasEnvUrl: !!envUrl,
    });
  } catch (err: any) {
    console.error("Error fetching Google Sheets CSV:", err);
    return res.status(500).json({
      status: "error",
      message: err.message || "Erro de conexão ao buscar dados da planilha.",
      hasEnvUrl: !!envUrl,
    });
  }
});

app.get("/api/config", (req, res) => {
  return res.json({
    hasEnvUrl: !!process.env.SHEET_CSV_URL,
    envUrl: process.env.SHEET_CSV_URL ? process.env.SHEET_CSV_URL.substring(0, 15) + "..." : "",
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
