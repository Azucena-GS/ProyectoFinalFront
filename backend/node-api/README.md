# API de libros

Inicia la API desde la raíz con `npm run dev:node-api` durante el desarrollo o `npm run start:node-api` para ejecutarla normalmente. Por defecto escucha en `http://localhost:3000/api` y conserva los datos en `backend/node-api/data/libros.sqlite`.

| Método | Ruta | Acción |
| --- | --- | --- |
| `GET` | `/api/libros` | Listar libros |
| `GET` | `/api/libros/:id` | Consultar un libro |
| `POST` | `/api/libros` | Crear un libro |
| `PUT` | `/api/libros/:id` | Editar un libro |
| `DELETE` | `/api/libros/:id` | Eliminar un libro |

El cuerpo de creación y edición debe incluir `titulo`, `autor`, `genero` y `anio_publicacion`. Ejecuta `npm run test:node-api` desde la raíz para probar las rutas.
