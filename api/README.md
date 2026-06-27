# Recetario — Frontend + Backend con API gratuita (TheMealDB)

Proyecto académico que consume la API gratuita **TheMealDB** desde el
frontend y guarda recetas favoritas en un backend propio construido
únicamente con el módulo nativo `http` de Node.js (sin frameworks ni
librerías externas).

## ¿Qué hace la aplicación?

1. El usuario busca un plato por nombre (en inglés, ej. `chicken`,
   `pasta`, `cake`).
2. El frontend consume `TheMealDB` con `fetch` y muestra los
   resultados en tarjetas.
3. Al hacer clic en una receta, se abre un panel de detalle con
   ingredientes y un botón **"Guardar como favorita"**.
4. Ese botón dispara un evento que envía un objeto JavaScript
   personalizado (no el JSON crudo de la API) por `POST` a nuestro
   backend propio.
5. El backend (Node.js puro) recibe el objeto, lo guarda en memoria
   usando una clase `RecetaFavorita`, y muestra un mensaje en la
   terminal confirmando el guardado.
6. La sección "Tus favoritas" se actualiza leyendo `GET /favoritos`
   desde el backend.

## Estructura del proyecto

```
proyecto-recetas/
├── frontend/
│   ├── index.html      # Estructura de la página
│   ├── style.css        # Estilos (paleta cocina: crema/terracota/oliva)
│   └── app.js            # Lógica: fetch a TheMealDB + fetch al backend
├── backend/
│   └── server.js         # Servidor HTTP nativo de Node.js + POO
└── README.md
```

## API utilizada

- **Nombre:** TheMealDB
- **Sitio:** https://www.themealdb.com/api.php
- **Endpoint usado:** `https://www.themealdb.com/api/json/v1/1/search.php?s=NOMBRE`
- **Autenticación:** No requiere registro. El `1` en la URL es la
  clave de prueba pública que la propia API ofrece para desarrollo.
- **Por qué se eligió:** es gratuita, no exige API key personal,
  responde JSON simple y tiene contenido visual (imágenes) que hace
  la demo más atractiva. Es distinta a la PokeAPI usada en clase.

## Requisitos

- [Node.js](https://nodejs.org) versión 18 o superior (no se necesita
  instalar ninguna dependencia: el backend no usa `npm install`).
- Un navegador moderno.
- Conexión a internet (para consultar TheMealDB).

## Cómo ejecutar el proyecto

### 1. Levantar el backend

Abre una terminal en la carpeta `backend/` y ejecuta:

```bash
cd backend
node server.js
```

Si todo va bien, verás en la consola:

```
Servidor de Recetario corriendo en http://localhost:3000
Rutas disponibles:
  GET  /favoritos
  POST /favoritos
```

Deja esta terminal abierta — es el backend corriendo. Cada vez que
alguien guarde una receta desde el frontend, verás un mensaje como:

```
[10:07:09 PM] Nuevo favorito guardado: "Teriyaki Chicken Casserole" (id interno 1). Total: 1
```

### 2. Abrir el frontend

Con el backend ya corriendo, abre el archivo `frontend/index.html`
directamente en tu navegador (doble clic, o "Abrir con" tu navegador
preferido).

> Si tu navegador bloquea las peticiones `fetch` al abrir el HTML
> como archivo local (`file://`), puedes servir la carpeta `frontend/`
> con un servidor simple, por ejemplo:
> ```bash
> cd frontend
> npx serve .
> ```
> o con la extensión "Live Server" de VS Code.

### 3. Probar el flujo completo

1. Escribe un plato en el buscador (ej. `chicken`) y presiona **Buscar**.
2. Haz clic en cualquier tarjeta de resultado para ver el detalle.
3. Haz clic en **"Guardar como favorita"**.
4. Verifica que:
   - El botón cambia a "Guardada ✓".
   - La sección "Tus favoritas" se actualiza con el nuevo elemento.
   - En la terminal del backend aparece el mensaje de confirmación.

## Endpoints del backend

| Método | Ruta         | Descripción                                  |
|--------|--------------|-----------------------------------------------|
| GET    | `/favoritos` | Devuelve la lista de favoritos guardados      |
| POST   | `/favoritos` | Guarda un nuevo favorito (recibe JSON)        |

Ejemplo de objeto enviado por `POST /favoritos`:

```json
{
  "idExterno": "52772",
  "nombre": "Teriyaki Chicken Casserole",
  "categoria": "Chicken",
  "origen": "Japanese",
  "imagen": "https://www.themealdb.com/images/media/meals/wvpsxx1468256321.jpg"
}
```

## Decisiones técnicas (resumen para la entrega)

- **Eventos del DOM:** `DOMContentLoaded` (carga inicial), `submit`
  con `preventDefault` (búsqueda), `click` (selección de receta,
  guardar favorito, cerrar detalle, refrescar lista).
- **Fetch y URL base:** dos constantes (`MEALDB_BASE_URL` y
  `BACKEND_BASE_URL`) reutilizadas en todas las llamadas; toda
  respuesta se valida con `response.ok` antes de usar los datos.
- **Async/await:** todas las operaciones de red usan funciones
  `async` con `await`, sin mezclar con `.then()`.
- **Promesas y errores:** cada llamada está envuelta en
  `try/catch/finally`, mostrando mensajes claros en pantalla si la
  API o el backend no responden.
- **Backend con Node.js puro:** usa solo `require("http")`, define
  rutas manualmente comparando `req.url` y `req.method`, maneja CORS
  con cabeceras explícitas y responde a `OPTIONS` para las
  peticiones de pre-vuelo.
- **POO:** clase `RecetaFavorita` (modelo, con su propia validación y
  `toJSON()`) y clase `AlmacenFavoritos` (almacén en memoria que
  encapsula el array interno).
- **Integración completa:** el clic en "Guardar como favorita"
  dispara un `fetch` `POST` real hacia el backend, que responde con
  el objeto guardado y lo confirma en terminal; el frontend refresca
  la lista de favoritos automáticamente.

## Autoría

Proyecto realizado como entrega individual para la actividad
"Frontend + Backend con API gratuita", usando una API distinta a la
trabajada en clase (PokeAPI), tal como exige la consigna.
