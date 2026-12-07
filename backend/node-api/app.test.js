import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createApp, initializeDatabase } from "./app.js";

let database;
let server;
let baseUrl;

before(async () => {
    database = new DatabaseSync(":memory:");
    initializeDatabase(database);
    server = createApp(database).listen(0);
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
    await new Promise((resolve) => server.close(resolve));
    database.close();
});

async function request(path, { token, ...options } = {}) {
    const headers = { "Content-Type": "application/json", ...options.headers };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`${baseUrl}${path}`, {
        ...options,
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
    return {
        status: response.status,
        body: response.status === 204 ? null : await response.json()
    };
}

test("registers users, validates login, and protects per-user book CRUD", async () => {
    const unauthenticated = await request("/libros");
    assert.equal(unauthenticated.status, 401);

    const weakPassword = await request("/auth/register", {
        method: "POST",
        body: { nombre: "Ana", apellido: "Pérez", email: "weak@example.com", password: "secreto123" }
    });
    assert.equal(weakPassword.status, 400);
    assert.match(weakPassword.body.message, /mayúscula/);

    const registered = await request("/auth/register", {
        method: "POST",
        body: { nombre: "Ana", apellido: "Pérez", email: "ana@example.com", password: "Secreto123!" }
    });
    assert.equal(registered.status, 201);
    assert.equal(registered.body.usuario.email, "ana@example.com");
    assert.equal("password" in registered.body.usuario, false);

    const duplicate = await request("/auth/register", {
        method: "POST",
        body: { nombre: "Ana", apellido: "Pérez", email: "ANA@example.com", password: "Secreto123!" }
    });
    assert.equal(duplicate.status, 409);

    const invalidLogin = await request("/auth/login", {
        method: "POST",
        body: { email: "ana@example.com", password: "incorrecta" }
    });
    assert.equal(invalidLogin.status, 401);

    const login = await request("/auth/login", {
        method: "POST",
        body: { email: "ANA@example.com", password: "Secreto123!" }
    });
    assert.equal(login.status, 200);
    const { token } = login.body;

    const created = await request("/libros", {
        method: "POST",
        token,
        body: { titulo: "La isla", autor: "A. Autora", genero: "Aventura", anio_publicacion: 2020 }
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.titulo, "La isla");

    const invalidBook = await request("/libros", {
        method: "POST",
        token,
        body: { titulo: "", autor: "Autor", genero: "Drama", anio_publicacion: 2020 }
    });
    assert.equal(invalidBook.status, 400);

    const updated = await request(`/libros/${created.body.id}`, {
        method: "PUT",
        token,
        body: { titulo: "La isla nueva", autor: "A. Autora", genero: "Aventura", anio_publicacion: 2021 }
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.titulo, "La isla nueva");

    const list = await request("/libros", { token });
    assert.equal(list.status, 200);
    assert.equal(list.body.length, 1);

    const deleted = await request(`/libros/${created.body.id}`, { method: "DELETE", token });
    assert.equal(deleted.status, 204);
    assert.deepEqual((await request("/libros", { token })).body, []);

    assert.equal((await request("/auth/logout", { method: "POST", token })).status, 204);
    assert.equal((await request("/libros", { token })).status, 401);
});
