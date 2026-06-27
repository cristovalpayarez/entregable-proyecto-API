/* =========================================================
   Recetario — app.js
   Consume TheMealDB (frontend) y envía favoritos a nuestro
   backend propio en Node.js (sin frameworks).
   ========================================================= */

// URL base de la API gratuita (TheMealDB). "1" es la API key
// de prueba pública que ofrece el propio servicio, no requiere
// registro.
const MEALDB_BASE_URL = "https://www.themealdb.com/api/json/v1/1";

// URL base de NUESTRO backend (Node.js puro), levantado en el
// puerto 3000 por server.js
const BACKEND_BASE_URL = "http://localhost:3001";

// Referencias al DOM
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const statusMsg = document.getElementById("status-msg");
const resultsGrid = document.getElementById("results");
const detailPanel = document.getElementById("detail");
const detailContent = document.getElementById("detail-content");
const closeDetailBtn = document.getElementById("close-detail");
const favoritesList = document.getElementById("favorites-list");
const favsStatus = document.getElementById("favs-status");
const refreshFavsBtn = document.getElementById("refresh-favs");

/**
 * Muestra un mensaje de estado (cargando, error, vacío) en el
 * elemento indicado.
 */
function setStatus(element, text, isError = false) {
  element.textContent = text;
  element.classList.toggle("error", isError);
}

/**
 * Busca recetas en TheMealDB por nombre.
 * Usa async/await + try/catch/finally y valida response.ok
 * antes de confiar en los datos.
 */
async function buscarRecetas(nombre) {
  setStatus(statusMsg, "Buscando recetas…");
  resultsGrid.innerHTML = "";

  try {
    const respuesta = await fetch(`${MEALDB_BASE_URL}/search.php?s=${encodeURIComponent(nombre)}`);

    if (!respuesta.ok) {
      throw new Error(`La API respondió con estado ${respuesta.status}`);
    }

    const datos = await respuesta.json();

    if (!datos.meals) {
      setStatus(statusMsg, `No se encontraron recetas para "${nombre}". Prueba otro término.`);
      return;
    }

    setStatus(statusMsg, `${datos.meals.length} receta(s) encontradas.`);
    renderizarResultados(datos.meals);

  } catch (error) {
    setStatus(statusMsg, `Ocurrió un error al buscar: ${error.message}`, true);
    console.error("Error en buscarRecetas:", error);
  } finally {
    searchInput.blur();
  }
}

/**
 * Pinta las tarjetas de resultados en pantalla.
 */
function renderizarResultados(meals) {
  resultsGrid.innerHTML = "";

  meals.forEach((meal) => {
    const card = document.createElement("button");
    card.className = "meal-card";
    card.type = "button";
    card.setAttribute("aria-label", `Ver detalle de ${meal.strMeal}`);

    card.innerHTML = `
      <img src="${meal.strMealThumb}" alt="${meal.strMeal}" loading="lazy" />
      <div class="meal-card-body">
        <h3>${meal.strMeal}</h3>
        <span>${meal.strCategory || "Receta"}</span>
      </div>
    `;

    // Evento click: selecciona la receta y muestra el detalle
    card.addEventListener("click", () => mostrarDetalle(meal));

    resultsGrid.appendChild(card);
  });
}

/**
 * Construye y muestra el panel de detalle de una receta,
 * incluyendo el botón para guardarla como favorita en el backend.
 */
function mostrarDetalle(meal) {
  const ingredientes = extraerIngredientes(meal);

  detailContent.innerHTML = `
    <div class="detail-content-inner">
      <img src="${meal.strMealThumb}" alt="${meal.strMeal}" />
      <div>
        <h3>${meal.strMeal}</h3>
        <div class="detail-meta">
          <span>${meal.strCategory || "Sin categoría"}</span>
          <span>${meal.strArea || "Origen desconocido"}</span>
        </div>
        <ul class="detail-ingredients">
          ${ingredientes.map((i) => `<li>${i}</li>`).join("")}
        </ul>
        <button class="save-btn" id="save-fav-btn">Guardar como favorita</button>
      </div>
    </div>
  `;

  detailPanel.classList.remove("hidden");
  detailPanel.scrollIntoView({ behavior: "smooth", block: "start" });

  // Evento click sobre el botón "Guardar". Aquí se dispara la
  // integración completa frontend -> backend.
  const saveBtn = document.getElementById("save-fav-btn");
  saveBtn.addEventListener("click", () => guardarFavorita(meal, saveBtn));
}

/**
 * TheMealDB devuelve los ingredientes como pares de campos
 * sueltos (strIngredient1..20, strMeasure1..20). Esta función
 * los junta en una lista limpia.
 */
function extraerIngredientes(meal) {
  const lista = [];
  for (let i = 1; i <= 20; i++) {
    const ingrediente = meal[`strIngredient${i}`];
    const medida = meal[`strMeasure${i}`];
    if (ingrediente && ingrediente.trim()) {
      lista.push(`${medida ? medida.trim() + " — " : ""}${ingrediente.trim()}`);
    }
  }
  return lista;
}

/**
 * Construye el objeto JavaScript personalizado a partir de la
 * receta elegida y lo envía por POST a nuestro backend propio.
 */
async function guardarFavorita(meal, boton) {
  // Objeto personalizado: no enviamos el JSON crudo de la API,
  // sino una forma propia, más simple, pensada para nuestro uso.
  const favorito = {
    idExterno: meal.idMeal,
    nombre: meal.strMeal,
    categoria: meal.strCategory,
    origen: meal.strArea,
    imagen: meal.strMealThumb,
    guardadoEn: new Date().toISOString(),
  };

  boton.disabled = true;
  boton.textContent = "Guardando…";

  try {
    const respuesta = await fetch(`${BACKEND_BASE_URL}/favoritos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(favorito),
    });

    if (!respuesta.ok) {
      throw new Error(`El servidor respondió con estado ${respuesta.status}`);
    }

    const resultado = await respuesta.json();
    boton.textContent = "Guardada ✓";
    setStatus(favsStatus, `"${favorito.nombre}" se guardó correctamente.`);

    // Refrescamos la lista para reflejar el nuevo favorito
    await cargarFavoritos();

  } catch (error) {
    boton.disabled = false;
    boton.textContent = "Guardar como favorita";
    setStatus(
      favsStatus,
      `No se pudo guardar. ¿Está corriendo el backend en ${BACKEND_BASE_URL}? (${error.message})`,
      true
    );
    console.error("Error en guardarFavorita:", error);
  }
}

/**
 * Pide al backend la lista actual de favoritos guardados y la
 * pinta en pantalla.
 */
async function cargarFavoritos() {
  setStatus(favsStatus, "Cargando favoritas…");

  try {
    const respuesta = await fetch(`${BACKEND_BASE_URL}/favoritos`);

    if (!respuesta.ok) {
      throw new Error(`El servidor respondió con estado ${respuesta.status}`);
    }

    const favoritos = await respuesta.json();
    renderizarFavoritos(favoritos);

    setStatus(
      favsStatus,
      favoritos.length
        ? `${favoritos.length} receta(s) guardadas.`
        : "Todavía no has guardado ninguna receta."
    );

  } catch (error) {
    setStatus(
      favsStatus,
      `No se pudo conectar con el backend en ${BACKEND_BASE_URL}. Verifica que esté corriendo (node server.js).`,
      true
    );
    console.error("Error en cargarFavoritos:", error);
  }
}

function renderizarFavoritos(favoritos) {
  favoritesList.innerHTML = "";

  favoritos.forEach((fav) => {
    const li = document.createElement("li");
    const fecha = new Date(fav.guardadoEn).toLocaleString();
    li.innerHTML = `
      <span class="fav-name">${fav.nombre}</span>
      <span class="fav-time">${fecha}</span>
    `;
    favoritesList.appendChild(li);
  });
}

// ---------- Registro de eventos del DOM ----------

// submit del formulario de búsqueda (con preventDefault)
searchForm.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const termino = searchInput.value.trim();
  if (termino) {
    buscarRecetas(termino);
  }
});

// click para cerrar el panel de detalle
closeDetailBtn.addEventListener("click", () => {
  detailPanel.classList.add("hidden");
});

// click para refrescar manualmente la lista de favoritos
refreshFavsBtn.addEventListener("click", cargarFavoritos);

// Evento de carga de la página: al abrir, traemos los
// favoritos ya guardados en el backend.
document.addEventListener("DOMContentLoaded", () => {
  cargarFavoritos();
});
