import { useContext, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Swal from "sweetalert2";
import Contexto from "../context/Contexto";
import { isDemoMode, requestDemoApi } from "../demo";

const apiLibrosUrl = `${(import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/+$/, "")}/libros`;
const initialForm = { titulo: "", autor: "", genero: "", anio_publicacion: "" };
const maxLengthByField = { titulo: 150, autor: 150, genero: 100 };
const labelByField = { titulo: "título", autor: "autor", genero: "género" };

function validarCampo(campo, valor) {
    const texto = valor.trim();
    if (campo === "anio_publicacion") {
        if (!texto) return "Escribe el año de publicación.";
        if (!/^\d+$/.test(texto)) return "El año debe ser un número entero.";
        const anio = Number(texto);
        if (anio < 1 || anio > 9999) return "El año debe estar entre 1 y 9999.";
        return "";
    }

    const etiqueta = labelByField[campo];
    if (!texto) return `Escribe el ${etiqueta} del libro.`;
    if (texto.length > maxLengthByField[campo]) {
        return `El ${etiqueta} no puede superar ${maxLengthByField[campo]} caracteres.`;
    }
    return "";
}

function validarLibro(libro) {
    return Object.keys(initialForm).reduce((errores, campo) => {
        const error = validarCampo(campo, libro[campo]);
        if (error) errores[campo] = error;
        return errores;
    }, {});
}

async function requestApi(path = "", options = {}) {
    if (isDemoMode()) return requestDemoApi(path, options);

    const token = localStorage.getItem("token");
    const headers = {
        ...(options.headers || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
    const response = await fetch(`${apiLibrosUrl}${path}`, { ...options, headers });
    if (response.status === 204) return null;

    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.message || "No se pudo completar la solicitud.");
    }
    return data;
}

function showRequestError(error) {
    Swal.fire({
        icon: "error",
        title: "No se pudo completar",
        text: error.message || "Ocurrió un error inesperado. Inténtalo de nuevo."
    });
}

const Usuario = () => {
    const { nombre } = useParams();
    const { cerrar_sesion } = useContext(Contexto);
    const navigate = useNavigate();
    const [libros, setLibros] = useState([]);
    const [form, setForm] = useState(initialForm);
    const [errores, setErrores] = useState({});
    const [editingId, setEditingId] = useState(null);
    const [busqueda, setBusqueda] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        requestApi("", { signal: controller.signal })
            .then((data) => {
                if (!Array.isArray(data)) {
                    throw new Error("La API de libros devolvió un formato no válido.");
                }
                setLibros(data);
            })
            .catch((error) => {
                if (!controller.signal.aborted) showRequestError(error);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });

        return () => controller.abort();
    }, []);

    const librosFiltrados = useMemo(() => {
        const termino = busqueda.trim().toLocaleLowerCase();
        if (!termino) return libros;
        return libros.filter((libro) =>
            [libro.titulo, libro.autor, libro.genero, String(libro.anio_publicacion)]
                .some((dato) => dato.toLocaleLowerCase().includes(termino))
        );
    }, [busqueda, libros]);

    const actualizarCampo = (event) => {
        const { name, value } = event.target;
        const actualizado = { ...form, [name]: value };
        setForm(actualizado);
        setErrores((actuales) => {
            if (!Object.hasOwn(actuales, name)) return actuales;
            const error = validarCampo(name, value);
            if (error) return { ...actuales, [name]: error };
            const restantes = { ...actuales };
            delete restantes[name];
            return restantes;
        });
    };

    const cancelarEdicion = () => {
        setEditingId(null);
        setForm(initialForm);
        setErrores({});
    };

    const guardarLibro = async (event) => {
        event.preventDefault();
        const erroresValidacion = validarLibro(form);
        setErrores(erroresValidacion);
        if (Object.keys(erroresValidacion).length > 0) return;

        setSaving(true);
        const isEditing = editingId !== null;
        try {
            const libro = await requestApi(isEditing ? `/${editingId}` : "", {
                method: isEditing ? "PUT" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    titulo: form.titulo.trim(),
                    autor: form.autor.trim(),
                    genero: form.genero.trim(),
                    anio_publicacion: Number(form.anio_publicacion)
                })
            });

            if (isEditing) {
                setLibros((actuales) => actuales.map((item) => item.id === libro.id ? libro : item));
            } else {
                setLibros((actuales) => [libro, ...actuales]);
            }
            cancelarEdicion();
            await Swal.fire({
                icon: "success",
                title: isEditing ? "Cambios guardados" : "Libro agregado",
                text: `“${libro.titulo}” ${isEditing ? "se actualizó" : "ya forma parte de tu biblioteca"}.`
            });
        } catch (error) {
            showRequestError(error);
        } finally {
            setSaving(false);
        }
    };

    const prepararEdicion = (libro) => {
        setEditingId(libro.id);
        setErrores({});
        setForm({
            titulo: libro.titulo,
            autor: libro.autor,
            genero: libro.genero,
            anio_publicacion: String(libro.anio_publicacion)
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const eliminarLibro = async (libro) => {
        const confirmacion = await Swal.fire({
            icon: "warning",
            title: "¿Eliminar este libro?",
            text: `“${libro.titulo}” se quitará de tu biblioteca.`,
            showCancelButton: true,
            confirmButtonText: "Sí, eliminar",
            cancelButtonText: "Conservar",
            confirmButtonColor: "#cf4b83",
            reverseButtons: true
        });
        if (!confirmacion.isConfirmed) return;

        try {
            await requestApi(`/${libro.id}`, { method: "DELETE" });
            setLibros((actuales) => actuales.filter((item) => item.id !== libro.id));
            await Swal.fire({
                icon: "success",
                title: "Libro eliminado",
                text: `“${libro.titulo}” se eliminó correctamente.`
            });
        } catch (error) {
            showRequestError(error);
        }
    };

    const cerrarSesion = async () => {
        const confirmacion = await Swal.fire({
            icon: "question",
            title: "¿Cerrar sesión?",
            showCancelButton: true,
            confirmButtonText: "Cerrar sesión",
            cancelButtonText: "Seguir aquí",
            confirmButtonColor: "#cf4b83",
            reverseButtons: true
        });
        if (!confirmacion.isConfirmed) return;
        cerrar_sesion();
        navigate("/login");
        await Swal.fire({ icon: "success", title: "Sesión cerrada" });
    };

    return (
        <main className="book-manager">
            <header className="manager-topbar">
                <Link to="/" className="manager-brand" aria-label="Volver al inicio">
                    <span className="manager-brand-mark" aria-hidden="true">L</span>
                    <span>LECTOR<span className="manager-brand-dot">.</span></span>
                </Link>
                <div className="manager-account">
                    <span className="manager-account-name">{nombre || "Lector"}</span>
                    <button className="manager-logout" type="button" onClick={cerrarSesion}>Cerrar sesión</button>
                </div>
            </header>

            <div className="manager-content">
                <section className="manager-page-heading" aria-labelledby="manager-title">
                    <div>
                        <span className="manager-eyebrow">TU ESPACIO DE LECTURA</span>
                        <h1 id="manager-title">Gestión de libros</h1>
                        <p>Organiza, consulta y actualiza los libros de tu colección.</p>
                    </div>
                    <div className="manager-total" aria-label={`${libros.length} libros en total`}>
                        <span>{libros.length}</span>
                        <small>LIBROS</small>
                    </div>
                </section>

                <div className="manager-layout">
                    <section className="manager-panel manager-editor" aria-labelledby="book-form-title">
                        <div className="manager-panel-heading">
                            <span className="manager-panel-icon" aria-hidden="true">{editingId !== null ? "✎" : "+"}</span>
                            <div>
                                <span className="manager-eyebrow">{editingId !== null ? "ACTUALIZAR REGISTRO" : "NUEVO REGISTRO"}</span>
                                <h2 id="book-form-title">{editingId !== null ? "Editar libro" : "Agregar libro"}</h2>
                            </div>
                        </div>
                        <p className="manager-panel-copy">Completa los datos para guardar un libro en tu biblioteca.</p>

                        <form className="manager-form" onSubmit={guardarLibro} noValidate>
                            <label htmlFor="book-title">Título del libro</label>
                            <input
                                id="book-title"
                                name="titulo"
                                value={form.titulo}
                                onChange={actualizarCampo}
                                placeholder="Ej. Como agua para chocolate"
                                aria-invalid={Boolean(errores.titulo)}
                                aria-describedby={errores.titulo ? "book-title-error" : undefined}
                            />
                            {errores.titulo && <p className="manager-field-error" id="book-title-error" role="alert">{errores.titulo}</p>}

                            <label htmlFor="book-author">Autor</label>
                            <input
                                id="book-author"
                                name="autor"
                                value={form.autor}
                                onChange={actualizarCampo}
                                placeholder="Nombre del autor"
                                aria-invalid={Boolean(errores.autor)}
                                aria-describedby={errores.autor ? "book-author-error" : undefined}
                            />
                            {errores.autor && <p className="manager-field-error" id="book-author-error" role="alert">{errores.autor}</p>}

                            <label htmlFor="book-genre">Género</label>
                            <input
                                id="book-genre"
                                name="genero"
                                value={form.genero}
                                onChange={actualizarCampo}
                                placeholder="Novela, fantasía..."
                                aria-invalid={Boolean(errores.genero)}
                                aria-describedby={errores.genero ? "book-genre-error" : undefined}
                            />
                            {errores.genero && <p className="manager-field-error" id="book-genre-error" role="alert">{errores.genero}</p>}

                            <label htmlFor="book-year">Año de publicación</label>
                            <input
                                id="book-year"
                                name="anio_publicacion"
                                type="text"
                                inputMode="numeric"
                                value={form.anio_publicacion}
                                onChange={actualizarCampo}
                                placeholder="2024"
                                aria-invalid={Boolean(errores.anio_publicacion)}
                                aria-describedby={errores.anio_publicacion ? "book-year-error" : undefined}
                            />
                            {errores.anio_publicacion && <p className="manager-field-error" id="book-year-error" role="alert">{errores.anio_publicacion}</p>}

                            <button className="manager-primary-button" type="submit" disabled={saving}>
                                <span aria-hidden="true">{saving ? "…" : editingId !== null ? "✓" : "+"}</span>
                                {saving ? "Guardando..." : editingId !== null ? "Guardar cambios" : "Agregar libro"}
                            </button>
                            {editingId !== null && (
                                <button className="manager-secondary-button" type="button" onClick={cancelarEdicion}>
                                    Cancelar edición
                                </button>
                            )}
                        </form>
                    </section>

                    <section className="manager-panel manager-catalog" aria-labelledby="catalog-title">
                        <div className="manager-catalog-heading">
                            <div>
                                <span className="manager-eyebrow">CATÁLOGO PERSONAL</span>
                                <h2 id="catalog-title">Libros registrados</h2>
                            </div>
                            <label className="manager-search">
                                <span aria-hidden="true">⌕</span>
                                <input
                                    type="search"
                                    value={busqueda}
                                    onChange={(event) => setBusqueda(event.target.value)}
                                    placeholder="Buscar libro..."
                                    aria-label="Buscar libros"
                                />
                            </label>
                        </div>

                        {loading ? (
                            <div className="manager-empty"><span className="manager-loader" />Cargando libros...</div>
                        ) : librosFiltrados.length === 0 ? (
                            <div className="manager-empty">
                                <span className="manager-empty-icon" aria-hidden="true">{busqueda ? "⌕" : "+"}</span>
                                <h3>{busqueda ? "No hay coincidencias" : "Aún no tienes libros"}</h3>
                                <p>{busqueda ? "Prueba con otro título, autor o género." : "Agrega tu primer libro desde el formulario."}</p>
                            </div>
                        ) : (
                            <div className="manager-table-scroll">
                                <table className="manager-table">
                                    <caption className="visually-hidden">Libros registrados en tu colección</caption>
                                    <thead>
                                        <tr>
                                            <th scope="col">Título</th>
                                            <th scope="col">Autor</th>
                                            <th scope="col">Género</th>
                                            <th scope="col">Año</th>
                                            <th scope="col" className="manager-actions-heading">Acciones</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {librosFiltrados.map((libro) => (
                                            <tr key={libro.id}>
                                                <td>
                                                    <span className="manager-book-title">
                                                        <span className="manager-book-mark" aria-hidden="true">{libro.titulo.charAt(0).toUpperCase()}</span>
                                                        <strong>{libro.titulo}</strong>
                                                    </span>
                                                </td>
                                                <td>{libro.autor}</td>
                                                <td><span className="manager-genre">{libro.genero}</span></td>
                                                <td>{libro.anio_publicacion}</td>
                                                <td>
                                                    <div className="manager-row-actions">
                                                        <button
                                                            className="manager-icon-button manager-edit-button"
                                                            type="button"
                                                            onClick={() => prepararEdicion(libro)}
                                                            aria-label={`Editar ${libro.titulo}`}
                                                            title="Editar"
                                                        >✎</button>
                                                        <button
                                                            className="manager-icon-button manager-delete-button"
                                                            type="button"
                                                            onClick={() => eliminarLibro(libro)}
                                                            aria-label={`Eliminar ${libro.titulo}`}
                                                            title="Eliminar"
                                                        >×</button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </div>

                <footer className="manager-footer">Hecho con <span aria-label="amor">♥</span> para tus historias favoritas</footer>
            </div>
        </main>
    );
};

export default Usuario;
