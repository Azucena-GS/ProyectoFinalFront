import { useForm } from "react-hook-form";
import { NavLink, useNavigate } from "react-router-dom";
import Contexto from "../context/Contexto";
import { useContext } from "react";
import Swal from "sweetalert2";
import { demoUsuario, isDemoMode } from "../demo";
const apiUrl = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/+$/, "");
const Login = () => {
    const { register, handleSubmit, formState: { errors } } = useForm();
    const { login } = useContext(Contexto);
    const navegacion = useNavigate();
    const demoMode = isDemoMode();
    const validacion = {
        email: {
            validate: (value) => {
                const email = value.trim();
                if (!email) return "El correo electrónico es obligatorio.";
                return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || "Escribe un correo electrónico válido.";
            }
        },
        password: {
            validate: (value) => value.trim().length > 0 || "La contraseña es obligatoria."
        }
    }
    const onSubmit = async (data) => {
        try {
            const response = await fetch(`${apiUrl}/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: data.email.trim(), password: data.password })
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || "No se pudo iniciar sesión.");

            login({ usuario: result.usuario.email, token: result.token });
            await Swal.fire({
                icon: "success",
                title: "Acceso correcto!",
                text: "Estás siendo redirigido..."
            });
            navegacion("/");
        } catch (error) {
            Swal.fire({
                icon: "error",
                title: "No se pudo iniciar sesión",
                text: error.message
            });
        }
    }
    const entrarComoInvitado = () => {
        login(demoUsuario);
        navegacion("/");
    }
    return (
        <main className="login-page">
            {demoMode ? (
                <section className="login-form" aria-labelledby="demo-login-title">
                    <h1 className="login-title" id="demo-login-title">Modo demostración</h1>
                    <p>Entra como visitante para probar la biblioteca. Los cambios se guardan solo en este navegador.</p>
                    <button type="button" className="login-button login-button-primary" onClick={entrarComoInvitado}>
                        Entrar como visitante
                    </button>
                </section>
            ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="login-form" noValidate>
                <h1 className="login-title">Iniciar sesión</h1>

                <div className="login-field">
                    <label htmlFor="email">Correo electrónico</label>
                    <input
                        id="email"
                        {...register("email", validacion.email)}
                        type="text"
                        inputMode="email"
                        autoComplete="email"
                        className="login-input"
                        aria-invalid={Boolean(errors.email)}
                    />
                    {errors.email && <p className="login-error" role="alert">{errors.email.message}</p>}
                </div>

                <div className="login-field">
                    <label htmlFor="password">Contraseña</label>
                    <input
                        id="password"
                        {...register("password", validacion.password)}
                        type="password"
                        autoComplete="current-password"
                        className="login-input"
                        aria-invalid={Boolean(errors.password)}
                    />
                    {errors.password && <p className="login-error" role="alert">{errors.password.message}</p>}
                </div>

                <button type="submit" className="login-button login-button-primary">
                    Iniciar sesión
                </button>
                <NavLink to="/registro" className="login-button login-button-secondary">
                    Crear cuenta
                </NavLink>
            </form>
            )}
        </main>
    )
}
export default Login;
