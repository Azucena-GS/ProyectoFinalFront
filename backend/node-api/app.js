import express from "express";
import { createHash, randomBytes, randomUUID } from "node:crypto";

const BOOK_FIELDS = ["titulo", "autor", "genero"];

export function initializeDatabase(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS libros (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            titulo TEXT NOT NULL,
            autor TEXT NOT NULL,
            genero TEXT NOT NULL,
            anio_publicacion INTEGER NOT NULL,
            user_id TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS usuarios (
            id TEXT PRIMARY KEY,
            nombre TEXT NOT NULL,
            apellido TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS sesiones (
            token TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
    `);

    const columnas = db.prepare("PRAGMA table_info(libros)").all();
    if (!columnas.some(({ name }) => name === "user_id")) {
        db.exec("ALTER TABLE libros ADD COLUMN user_id TEXT");
    }
}

function hashPassword(password) {
    return createHash("sha256").update(password).digest("hex");
}

function validatePassword(password) {
    if (typeof password !== "string" || password.length <= 6) {
        return "La contraseña debe tener más de 6 caracteres.";
    }
    if (!/[A-ZÁÉÍÓÚÜÑ]/.test(password)) return "La contraseña debe tener una letra mayúscula.";
    if (!/[a-záéíóúüñ]/.test(password)) return "La contraseña debe tener una letra minúscula.";
    if (!/\d/.test(password)) return "La contraseña debe tener un número.";
    return null;
}

function validateBook(body) {
    for (const field of BOOK_FIELDS) {
        const maxLength = field === "genero" ? 100 : 150;
        if (typeof body?.[field] !== "string" || !body[field].trim() || body[field].trim().length > maxLength) {
            return { error: `${field} es obligatorio y no debe superar ${maxLength} caracteres.` };
        }
    }

    const year = Number(body.anio_publicacion);
    if (!Number.isInteger(year) || year < 1 || year > 9999) {
        return { error: "anio_publicacion debe ser un número entero entre 1 y 9999." };
    }

    return {
        data: {
            titulo: body.titulo.trim(),
            autor: body.autor.trim(),
            genero: body.genero.trim(),
            anio_publicacion: year
        }
    };
}

function findBook(db, id) {
    return db.prepare(`
        SELECT id, titulo, autor, genero, anio_publicacion, created_at, updated_at
        FROM libros WHERE id = ?
    `).get(id);
}

export function createApp(db, { allowedOrigins = ["http://localhost:5173"] } = {}) {
    const app = express();
    const allowed = new Set(allowedOrigins);

    function requireAuth(req, res, next) {
        const authorization = req.get("Authorization") || "";
        const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
        if (!token) return res.status(401).json({ message: "Inicia sesión para continuar." });

        const session = db.prepare("SELECT user_id FROM sesiones WHERE token = ?").get(token);
        if (!session) return res.status(401).json({ message: "La sesión no es válida." });

        req.userId = session.user_id;
        next();
    }

    app.use((req, res, next) => {
        const origin = req.get("Origin");
        if (origin && !allowed.has(origin)) {
            return res.status(403).json({ message: "Origen no permitido." });
        }
        if (origin) {
            res.set("Access-Control-Allow-Origin", origin);
            res.set("Vary", "Origin");
            res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
            res.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        }
        if (req.method === "OPTIONS") return res.sendStatus(204);
        next();
    });

    app.use(express.json({ limit: "10kb" }));

    app.post("/api/auth/register", (req, res) => {
        const { nombre, apellido, email, password } = req.body || {};
        if (typeof nombre !== "string" || !nombre.trim()) {
            return res.status(400).json({ message: "Escribe tu nombre." });
        }
        if (typeof apellido !== "string" || !apellido.trim()) {
            return res.status(400).json({ message: "Escribe tu apellido." });
        }
        if (typeof email !== "string" || !email.trim()) {
            return res.status(400).json({ message: "Escribe tu correo electrónico." });
        }

        const normalizedEmail = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({ message: "Escribe un correo electrónico válido." });
        }

        const passwordError = validatePassword(password);
        if (passwordError) return res.status(400).json({ message: passwordError });

        const existing = db.prepare("SELECT id FROM usuarios WHERE lower(email) = ?").get(normalizedEmail);
        if (existing) return res.status(409).json({ message: "Ya existe una cuenta con este correo electrónico." });

        const id = randomUUID();
        db.prepare(`
            INSERT INTO usuarios (id, nombre, apellido, email, password_hash)
            VALUES (?, ?, ?, ?, ?)
        `).run(id, nombre.trim(), apellido.trim(), normalizedEmail, hashPassword(password));

        const usuario = db.prepare(`
            SELECT id, nombre, apellido, email, created_at
            FROM usuarios WHERE id = ?
        `).get(id);
        res.status(201).json({ usuario });
    });

    app.post("/api/auth/login", (req, res) => {
        const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
        const password = typeof req.body?.password === "string" ? req.body.password : "";
        const usuario = db.prepare("SELECT * FROM usuarios WHERE lower(email) = ?").get(email);

        if (!usuario || usuario.password_hash !== hashPassword(password)) {
            return res.status(401).json({ message: "Correo electrónico o contraseña incorrectos." });
        }

        const token = randomBytes(32).toString("hex");
        db.prepare("INSERT INTO sesiones (token, user_id) VALUES (?, ?)").run(token, usuario.id);
        res.json({
            token,
            usuario: {
                id: usuario.id,
                nombre: usuario.nombre,
                apellido: usuario.apellido,
                email: usuario.email
            }
        });
    });

    app.post("/api/auth/logout", requireAuth, (req, res) => {
        const authorization = req.get("Authorization") || "";
        const token = authorization.slice(7).trim();
        db.prepare("DELETE FROM sesiones WHERE token = ?").run(token);
        res.sendStatus(204);
    });

    app.get("/api/libros", requireAuth, (req, res) => {
        const libros = db.prepare(`
            SELECT id, titulo, autor, genero, anio_publicacion, created_at, updated_at
            FROM libros WHERE user_id = ? ORDER BY id DESC
        `).all(req.userId);
        res.json(libros);
    });

    app.get("/api/libros/:id", requireAuth, (req, res) => {
        const libro = db.prepare(`
            SELECT id, titulo, autor, genero, anio_publicacion, created_at, updated_at
            FROM libros WHERE id = ? AND user_id = ?
        `).get(req.params.id, req.userId);
        if (!libro) return res.status(404).json({ message: "Libro no encontrado." });
        res.json(libro);
    });

    app.post("/api/libros", requireAuth, (req, res) => {
        const { data, error } = validateBook(req.body);
        if (error) return res.status(400).json({ message: error });

        const result = db.prepare(`
            INSERT INTO libros (titulo, autor, genero, anio_publicacion, user_id)
            VALUES (?, ?, ?, ?, ?)
        `).run(data.titulo, data.autor, data.genero, data.anio_publicacion, req.userId);
        res.status(201).json(findBook(db, result.lastInsertRowid));
    });

    app.put("/api/libros/:id", requireAuth, (req, res) => {
        const { data, error } = validateBook(req.body);
        if (error) return res.status(400).json({ message: error });

        const result = db.prepare(`
            UPDATE libros
            SET titulo = ?, autor = ?, genero = ?, anio_publicacion = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND user_id = ?
        `).run(data.titulo, data.autor, data.genero, data.anio_publicacion, req.params.id, req.userId);
        if (!result.changes) return res.status(404).json({ message: "Libro no encontrado." });
        res.json(findBook(db, req.params.id));
    });

    app.delete("/api/libros/:id", requireAuth, (req, res) => {
        const result = db.prepare("DELETE FROM libros WHERE id = ? AND user_id = ?").run(req.params.id, req.userId);
        if (!result.changes) return res.status(404).json({ message: "Libro no encontrado." });
        res.sendStatus(204);
    });

    app.use((req, res) => res.status(404).json({ message: "Ruta no encontrada." }));
    app.use((error, req, res, next) => {
        if (res.headersSent) return next(error);
        if (error instanceof SyntaxError && "body" in error) {
            return res.status(400).json({ message: "El cuerpo de la solicitud no es JSON válido." });
        }
        console.error(error);
        return res.status(500).json({ message: "Ocurrió un error interno en la API." });
    });

    return app;
}
