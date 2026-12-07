export const isDemoMode = () => {
    if (typeof window === "undefined") return false;
    if (window.location.hostname.endsWith("github.io")) return true;

    if (new URLSearchParams(window.location.search).get("demo") === "1") {
        window.sessionStorage.setItem("demo-mode", "1");
    }
    return window.sessionStorage.getItem("demo-mode") === "1";
};

const demoUsersKey = "demo-usuarios";
const demoBooksKey = "demo-libros";
const passwordIterations = 310000;
const initialDemoBooks = [
    { id: 1, titulo: "Cien años de soledad", autor: "Gabriel García Márquez", genero: "Realismo mágico", anio_publicacion: 1967 },
    { id: 2, titulo: "El principito", autor: "Antoine de Saint-Exupéry", genero: "Fábula", anio_publicacion: 1943 }
];

function randomHex(byteLength) {
    if (!globalThis.crypto?.getRandomValues) {
        throw new Error("Este navegador no permite crear una cuenta de demostración.");
    }

    return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(byteLength)), (byte) =>
        byte.toString(16).padStart(2, "0")
    ).join("");
}

async function hashDemoPassword(password, salt) {
    if (!globalThis.crypto?.subtle) {
        throw new Error("Este navegador no permite crear una cuenta de demostración.");
    }

    const key = await globalThis.crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(password),
        "PBKDF2",
        false,
        ["deriveBits"]
    );
    const bits = await globalThis.crypto.subtle.deriveBits({
        name: "PBKDF2",
        salt: new TextEncoder().encode(salt),
        iterations: passwordIterations,
        hash: "SHA-256"
    }, key, 256);

    return Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function readDemoUsers() {
    const stored = localStorage.getItem(demoUsersKey);
    if (!stored) return [];

    const users = JSON.parse(stored);
    if (!Array.isArray(users)) {
        throw new Error("No se pudieron leer las cuentas de demostración guardadas.");
    }
    return users;
}

export async function registerDemoUser({ nombre, apellido, email, password }) {
    const normalizedEmail = email.trim().toLowerCase();
    const users = readDemoUsers();
    if (users.some((user) => user.email === normalizedEmail)) {
        throw new Error("Ya existe una cuenta con este correo electrónico en este navegador.");
    }

    const salt = randomHex(16);
    const passwordHash = await hashDemoPassword(password, salt);
    users.push({
        nombre: nombre.trim(),
        apellido: apellido.trim(),
        email: normalizedEmail,
        salt,
        passwordHash
    });
    localStorage.setItem(demoUsersKey, JSON.stringify(users));
}

export async function loginDemoUser({ email, password }) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = readDemoUsers().find((item) => item.email === normalizedEmail);
    if (!user || await hashDemoPassword(password, user.salt) !== user.passwordHash) {
        throw new Error("Correo electrónico o contraseña incorrectos.");
    }

    return {
        usuario: user.email,
        token: `demo-${randomHex(24)}`
    };
}

function readDemoBooks() {
    const stored = localStorage.getItem(demoBooksKey);
    if (stored) return JSON.parse(stored);

    localStorage.setItem(demoBooksKey, JSON.stringify(initialDemoBooks));
    return initialDemoBooks;
}

export function requestDemoApi(path = "", options = {}) {
    let libros = readDemoBooks();
    const method = options.method || "GET";

    if (method === "GET" && !path) return libros;
    if (method === "POST" && !path) {
        const libro = { id: Date.now(), ...JSON.parse(options.body) };
        libros = [libro, ...libros];
        localStorage.setItem(demoBooksKey, JSON.stringify(libros));
        return libro;
    }

    const match = path.match(/^\/(\d+)$/);
    if (!match) throw new Error("La solicitud de demostración no es válida.");
    const id = Number(match[1]);

    if (method === "GET") {
        const libro = libros.find((item) => item.id === id);
        if (!libro) throw new Error("Libro no encontrado.");
        return libro;
    }

    if (method === "PUT") {
        const libro = { id, ...JSON.parse(options.body) };
        if (!libros.some((item) => item.id === id)) throw new Error("Libro no encontrado.");
        libros = libros.map((item) => item.id === id ? libro : item);
        localStorage.setItem(demoBooksKey, JSON.stringify(libros));
        return libro;
    }

    if (method === "DELETE") {
        if (!libros.some((item) => item.id === id)) throw new Error("Libro no encontrado.");
        libros = libros.filter((item) => item.id !== id);
        localStorage.setItem(demoBooksKey, JSON.stringify(libros));
        return null;
    }

    throw new Error("Método no permitido en la demostración.");
}
