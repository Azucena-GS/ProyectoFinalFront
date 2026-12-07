import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { createApp, initializeDatabase } from "./app.js";

const serverDirectory = dirname(fileURLToPath(import.meta.url));
const databaseDirectory = resolve(serverDirectory, "data");
mkdirSync(databaseDirectory, { recursive: true });

const database = new DatabaseSync(resolve(databaseDirectory, "libros.sqlite"));
initializeDatabase(database);

const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT debe ser un número entre 1 y 65535.");
}

const server = createApp(database, { allowedOrigins }).listen(port, () => {
    console.log(`API de libros lista en http://localhost:${port}/api/libros`);
});

const shutdown = () => {
    server.close(() => {
        database.close();
        process.exit(0);
    });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
