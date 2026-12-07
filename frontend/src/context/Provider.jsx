import Contexto from "./Contexto";
import { useReducer } from "react";
import MiReducer from "./MiReducer";
import type from "./type";
import { isDemoMode } from "../demo";

const inicio = () =>{
    const storedUser = localStorage.getItem("usuario");
    const usuario = storedUser ? JSON.parse(storedUser) : null;
    if (isDemoMode() && usuario?.token === "demo-github-pages") {
        localStorage.removeItem("usuario");
        localStorage.removeItem("token");
        return { logged: false, usuario: null, token: null };
    }

    return {
        logged:!!usuario,
        usuario,
        token:localStorage.getItem("token")
    }
}
const Provider = ({children}) => {
    const [logeado,dispatch] = useReducer(MiReducer,{},inicio);
    const login = (sesion) =>{
        const action = {
            type:type.login,
            payload:sesion
        }
        localStorage.setItem('usuario',JSON.stringify(sesion));
        if (sesion.token) localStorage.setItem('token',sesion.token);
        dispatch(action);
    }
    const cerrar_sesion = () =>{
        const action = {
            type:type.logout,
            payload:null
        }
        localStorage.removeItem('usuario');
        localStorage.removeItem('token');
        dispatch(action);
    }
    return (
        <Contexto.Provider value={{ ... logeado,login,cerrar_sesion}}>
            {children}
        </Contexto.Provider>
    )
}
export default Provider;
