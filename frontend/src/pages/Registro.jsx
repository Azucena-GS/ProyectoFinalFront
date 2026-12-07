import { useForm } from "react-hook-form";
import { NavLink, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { isDemoMode, registerDemoUser } from "../demo";

const passwordRequirements = [
  { label: "más de 6 caracteres", isMet: (value) => value.length > 6 },
  { label: "una letra mayúscula", isMet: (value) => /[A-ZÁÉÍÓÚÜÑ]/.test(value) },
  { label: "una letra minúscula", isMet: (value) => /[a-záéíóúüñ]/.test(value) },
  { label: "un número", isMet: (value) => /\d/.test(value) },
];

export default function Registro() {
  const { register, handleSubmit, formState: { errors } } = useForm({ mode: "onChange" });
  const navigate = useNavigate();
  const apiUrl = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/+$/, "");

  const onSubmit = async (data) => {
    try {
      if (isDemoMode()) {
        await registerDemoUser({
          nombre: data.nombre,
          apellido: data.apellido,
          email: data.email,
          password: data.password
        });
      } else {
        const response = await fetch(`${apiUrl}/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nombre: data.nombre.trim(),
            apellido: data.apellido.trim(),
            email: data.email.trim(),
            password: data.password
          })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "No se pudo crear la cuenta.");
      }

      await Swal.fire({
        icon: "success",
        title: "Cuenta creada",
        text: isDemoMode()
          ? "Tu cuenta quedó guardada en este navegador. Ya puedes iniciar sesión."
          : "Tu registro fue exitoso. Ahora puedes iniciar sesión."
      });
      navigate("/login");
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "No se pudo registrar",
        text: error.message
      });
    }
  };

  return (
    <main className="register-page">
      <div className="row justify-content-center">
        <div className="col-md-7">
          <div className="card p-4">
            <h2 className="mb-4 text-center">Crear cuenta</h2>
            {isDemoMode() && (
              <p className="register-hint" role="note">
                Cuenta de demostración: se guarda solo en este navegador. No uses una contraseña de otros sitios.
              </p>
            )}

            <form noValidate onSubmit={handleSubmit(onSubmit)}>
              <div className="row g-3">
                <div className="col-md-6">
                  <label htmlFor="nombre" className="form-label">
                    Nombre
                  </label>
                  <input
                    id="nombre"
                    type="text"
                    className={`form-control${errors.nombre ? " is-invalid" : ""}`}
                    placeholder="Tu nombre"
                    aria-invalid={Boolean(errors.nombre)}
                    aria-describedby={errors.nombre ? "nombre-error" : undefined}
                    {...register("nombre", {
                      validate: (value) => value.trim().length > 0 || "Escribe tu nombre."
                    })}
                  />
                  {errors.nombre && <p className="register-error" id="nombre-error" role="alert">{errors.nombre.message}</p>}
                </div>

                <div className="col-md-6">
                  <label htmlFor="apellido" className="form-label">
                    Apellido
                  </label>
                  <input
                    id="apellido"
                    type="text"
                    className={`form-control${errors.apellido ? " is-invalid" : ""}`}
                    placeholder="Tu apellido"
                    aria-invalid={Boolean(errors.apellido)}
                    aria-describedby={errors.apellido ? "apellido-error" : undefined}
                    {...register("apellido", {
                      validate: (value) => value.trim().length > 0 || "Escribe tu apellido."
                    })}
                  />
                  {errors.apellido && <p className="register-error" id="apellido-error" role="alert">{errors.apellido.message}</p>}
                </div>

                <div className="col-12">
                  <label htmlFor="registro-email" className="form-label">
                    Correo electrónico
                  </label>
                  <input
                    id="registro-email"
                    type="text"
                    inputMode="email"
                    autoComplete="email"
                    className={`form-control${errors.email ? " is-invalid" : ""}`}
                    placeholder="tu@email.com"
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "registro-email-error" : undefined}
                    {...register("email", {
                      validate: (value) => {
                        const email = value.trim();
                        if (!email) return "Escribe tu correo electrónico.";
                        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || "Escribe un correo electrónico válido.";
                      }
                    })}
                  />
                  {errors.email && <p className="register-error" id="registro-email-error" role="alert">{errors.email.message}</p>}
                </div>

                <div className="col-md-6">
                  <label htmlFor="registro-password" className="form-label">
                    Contraseña
                  </label>
                  <input
                    id="registro-password"
                    type="password"
                    autoComplete="new-password"
                    className={`form-control${errors.password ? " is-invalid" : ""}`}
                    placeholder="••••••••"
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? "registro-password-hint registro-password-error" : "registro-password-hint"}
                    {...register("password", {
                      deps: "confirmPassword",
                      validate: (value) => {
                        const faltantes = passwordRequirements
                          .filter(({ isMet }) => !isMet(value))
                          .map(({ label }) => label);
                        return faltantes.length === 0 || `La contraseña debe tener ${faltantes.join(", ")}.`;
                      }
                    })}
                  />
                  <p className="register-hint" id="registro-password-hint">
                    Debe tener más de 6 caracteres, mayúscula, minúscula y número.
                  </p>
                  {errors.password && <p className="register-error" id="registro-password-error" role="alert">{errors.password.message}</p>}
                </div>

                <div className="col-md-6">
                  <label htmlFor="confirm-password" className="form-label">
                    Confirmar contraseña
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    className={`form-control${errors.confirmPassword ? " is-invalid" : ""}`}
                    placeholder="••••••••"
                    aria-invalid={Boolean(errors.confirmPassword)}
                    aria-describedby={errors.confirmPassword ? "confirm-password-error" : undefined}
                    {...register("confirmPassword", {
                      validate: (value, values) => {
                        if (!value) return "Confirma tu contraseña.";
                        return value === values.password || "Las contraseñas no coinciden.";
                      }
                    })}
                  />
                  {errors.confirmPassword && <p className="register-error" id="confirm-password-error" role="alert">{errors.confirmPassword.message}</p>}
                </div>
              </div>

              <div className="d-grid gap-2 mt-4">
                <button type="submit" className="btn btn-success">
                  Registrarse
                </button>
              </div>
            </form>

            <div className="mt-3 text-center">
              <NavLink to="/login">¿Ya tienes una cuenta? Inicia Sesión</NavLink>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
