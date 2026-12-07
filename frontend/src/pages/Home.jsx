import Contexto from "../context/Contexto";
import { useContext } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";

const Home = () => {
    const { usuario, cerrar_sesion } = useContext(Contexto);
    const logout = () => {
        Swal.fire({
            icon: "success",
            title: "Cerrando sesion!",
            text: "Estas siendo redirigido"
        });
        cerrar_sesion();
    }
    return (
        <main className="home-page">
            <section className="home-card">
                <span className="home-eyebrow">Tu espacio de lectura</span>
                <h1>¡Hola!</h1>
                <p>Has iniciado sesión como <strong>{usuario.usuario}</strong>.</p>
                <div className="home-actions">
                    <Link to={`/usuario/${encodeURIComponent(usuario.usuario)}`} className="btn btn-primary">
                        Gestionar libros
                    </Link>
                    <button onClick={() => logout()} className="btn btn-danger">Cerrar sesión</button>
                </div>
            </section>
        </main>
    )
}
export default Home;
