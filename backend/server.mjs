import "./config.mjs";
import { createServer } from "node:http";
import { databaseConfigured, initializeSchema, listContacts, listSegments, refreshContactsFromSql, upsertSegment } from "./db.mjs";

const port = Number(process.env.API_PORT || 3001);
const host = process.env.API_HOST || "127.0.0.1";

function send(response, status, data) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(data));
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 50 * 1024 * 1024) throw Object.assign(new Error("El archivo supera el límite de 50 MB."), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("JSON inválido."), { status: 400 }); }
}

const server = createServer(async (request, response) => {
  const path = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`).pathname;
  try {
    if (path === "/api/health" && request.method === "GET") {
      send(response, databaseConfigured() ? 200 : 503, { configured: databaseConfigured() }); return;
    }
    if (!path.startsWith("/api/")) { send(response, 404, { error: "Ruta no encontrada." }); return; }
    await initializeSchema();
    if (path === "/api/contacts" && request.method === "GET") send(response, 200, await listContacts());
    else if (path === "/api/contacts/refresh" && request.method === "POST") send(response, 200, await refreshContactsFromSql());
    else if (path === "/api/segments" && request.method === "GET") send(response, 200, await listSegments());
    else if (path === "/api/segments" && request.method === "POST") {
      const body = await readJson(request);
      if (!body || typeof body.id !== "string" || typeof body.name !== "string" || !["and", "or"].includes(body.join) || !Array.isArray(body.rules)) throw Object.assign(new Error("Segmento inválido."), { status: 400 });
      await upsertSegment(body); send(response, 200, { saved: true });
    } else send(response, 404, { error: "Ruta no encontrada." });
  } catch (error) {
    console.error(error);
    send(response, error.status || 500, { error: error.status ? error.message : "Error de base de datos. Revisá la configuración del servidor." });
  }
});

server.listen(port, host, () => console.log(`API de contactos en http://${host}:${port}`));
