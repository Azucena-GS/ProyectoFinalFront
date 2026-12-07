import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { createApp, initializeDatabase } from "./app.js";

let database;
let server;
let baseUrl;
let token;

before(async () => {
    database = new DatabaseSync(":memory:");
    initializeDatabase(database);
    server = createApp(database).listen(0);
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}/api`;
    await request("/auth/register", {
        method: "POST",
        body: { nombre: "Ana", apellido: "Prueba", email: "libros@example.com", password: "Secreto123!" }
    });
    const login = await request("/auth/login", {
        method: "POST",
        body: { email: "libros@example.com", password: "Secreto123!" }
    });
    assert.equal(login.status, 200);
    token = login.body.token;
    assert.ok(token);
});

after(async () => {
    await new Promise((resolve) => server.close(resolve));
    database.close();
});

async function request(path, { body, ...options } = {}) {
    const headers = { "Content-Type": "application/json", ...options.headers };
    if (token && !path.startsWith("/auth")) headers.Authorization = `Bearer ${token}`;
    const method = options.method || "GET";
    const fetchOptions = { method, headers };
    if (body !== undefined && method !== "GET" && method !== "HEAD") {
        fetchOptions.body = JSON.stringify(body);
    }
    const response = await fetch(`${baseUrl}${path}`, fetchOptions);
    return {
        status: response.status,
        body: response.status === 204 ? null : await response.json()
    };
}

test("supports listing, creating, reading, updating, and deleting books", async () => {
    assert.deepEqual((await request("/libros")).body, []);

    const created = await request("/libros", {
        method: "POST",
        body: { titulo: "La isla", autor: "A. Autora", genero: "Aventura", anio_publicacion: 2020 }
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.titulo, "La isla");

    const read = await request(`/libros/${created.body.id}`);
    assert.equal(read.status, 200);
    assert.equal(read.body.autor, "A. Autora");

    const updated = await request(`/libros/${created.body.id}`, {
        method: "PUT",
        body: { titulo: "La isla nueva", autor: "A. Autora", genero: "Aventura", anio_publicacion: 2021 }
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.titulo, "La isla nueva");
    assert.equal(updated.body.anio_publicacion, 2021);

    const listed = await request("/libros");
    assert.equal(listed.status, 200);
    assert.equal(listed.body.length, 1);
    assert.equal(listed.body[0].id, created.body.id);

    const deleted = await request(`/libros/${created.body.id}`, { method: "DELETE" });
    assert.equal(deleted.status, 204);
    assert.deepEqual((await request("/libros")).body, []);
});

test("rejects invalid book data and reports missing records", async () => {
    const invalid = await request("/libros", {
        method: "POST",
        body: { titulo: "", autor: "Autor", genero: "Drama", anio_publicacion: 2020 }
    });
    assert.equal(invalid.status, 400);

    const missing = await request("/libros/999", { method: "PUT", body: {} });
    assert.equal(missing.status, 400);

    const nonexistent = await request("/libros/999", { method: "DELETE" });
    assert.equal(nonexistent.status, 404);
});
