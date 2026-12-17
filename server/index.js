import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "0.0.0.0";
const dbPath = process.env.SIDEKICK_DB_PATH || path.join(here, "data", "sidekick.db");
const distDir = path.join(root, "dist");

const { server } = createApp({ dbPath, distDir });

server.listen(port, host, () => {
  const shownHost = host === "0.0.0.0" ? "localhost" : host;
  console.log(`Sidekick server running at http://${shownHost}:${port}`);
  console.log(`SQLite database: ${dbPath}`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 3000).unref();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
