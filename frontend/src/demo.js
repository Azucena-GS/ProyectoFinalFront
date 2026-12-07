export const isDemoMode = () =>
    typeof window !== "undefined" &&
    (window.location.hostname.endsWith("github.io") ||
        window.location.search.includes("demo=1"));

export const demoUsuario = {
    usuario: "profesor@demo.com",
    token: "demo-github-pages"
};

const demoBooksKey = "demo-libros";
const initialDemoBooks = [
    { id: 1, titulo: "Cien años de soledad", autor: "Gabriel García Márquez", genero: "Realismo mágico", anio_publicacion: 1967 },
    { id: 2, titulo: "El principito", autor: "Antoine de Saint-Exupéry", genero: "Fábula", anio_publicacion: 1943 }
];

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
