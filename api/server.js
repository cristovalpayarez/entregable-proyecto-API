/* =========================================================
   Recetario — server.js
   Backend propio, hecho ÚNICAMENTE con el módulo nativo
   "http" de Node.js. Sin Express ni librerías externas.

   Rutas:
     GET  /favoritos        -> lista todos los favoritos guardados
     POST /favoritos        -> guarda un nuevo favorito (objeto JS)

   Ejecutar con: node server.js
   ========================================================= */

const http = require("http");

const PUERTO = 3001;

/* ---------------------------------------------------------
   Estilo de consola (códigos ANSI nativos, sin librerías)
   --------------------------------------------------------- */

const color = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  verde: "\x1b[32m",
  verdeBrillante: "\x1b[92m",
  amarillo: "\x1b[33m",
  cian: "\x1b[36m",
  magenta: "\x1b[35m",
  rojo: "\x1b[31m",
  grisFondo: "\x1b[100m",
};

/**
 * Imprime una tarjeta legible en terminal cada vez que se guarda
 * un nuevo favorito. Usa solo códigos ANSI (sin dependencias).
 */
function imprimirFavoritoGuardado(favorito, totalActual) {
  const hora = new Date().toLocaleTimeString();
  const ancho = 52;
  const linea = "─".repeat(ancho);

  console.log(`${color.verde}╭${linea}╮${color.reset}`);
  console.log(
    `${color.verde}│${color.reset} ${color.bold}${color.verdeBrillante}🍲 Nueva receta favorita guardada${color.reset}${" ".repeat(
      ancho - 36
    )}${color.verde}│${color.reset}`
  );
  console.log(`${color.verde}├${linea}┤${color.reset}`);
  imprimirFila("Nombre", favorito.nombre, color.cian, ancho);
  imprimirFila("Categoría", favorito.categoria, color.amarillo, ancho);
  imprimirFila("Origen", favorito.origen, color.amarillo, ancho);
  imprimirFila("ID interno", String(favorito.id), color.magenta, ancho);
  imprimirFila("Hora", hora, color.dim, ancho);
  console.log(`${color.verde}├${linea}┤${color.reset}`);
  console.log(
    `${color.verde}│${color.reset} ${color.bold}Total guardadas: ${totalActual}${color.reset}${" ".repeat(
      Math.max(ancho - 19 - String(totalActual).length, 0)
    )}${color.verde}│${color.reset}`
  );
  console.log(`${color.verde}╰${linea}╯${color.reset}\n`);
}

/** Imprime una fila "Etiqueta: valor" dentro de la tarjeta, alineada al ancho fijo. */
function imprimirFila(etiqueta, valor, colorValor, ancho) {
  const espacioDisponible = ancho - etiqueta.length - 4; // ": " + 2 espacios de margen
  const valorMostrado =
    valor.length > espacioDisponible
      ? valor.slice(0, Math.max(espacioDisponible - 1, 0)) + "…"
      : valor;

  const textoPlano = `${etiqueta}: ${valorMostrado}`;
  const relleno = " ".repeat(Math.max(ancho - textoPlano.length - 1, 0));
  console.log(
    `\x1b[32m│\x1b[0m ${color.bold}${etiqueta}:${color.reset} ${colorValor}${valorMostrado}${color.reset}${relleno}\x1b[32m│\x1b[0m`
  );
}

/* ---------------------------------------------------------
   POO — Modelo
   --------------------------------------------------------- */

/**
 * Representa una receta favorita guardada por el usuario.
 * Encapsula su propia validación y forma de presentarse.
 */
class RecetaFavorita {
  constructor({ idExterno, nombre, categoria, origen, imagen, guardadoEn }) {
    if (!nombre || typeof nombre !== "string") {
      throw new Error("La receta favorita necesita un 'nombre' válido.");
    }

    this.id = RecetaFavorita.contador++; // id interno autoincremental
    this.idExterno = idExterno || null;
    this.nombre = nombre;
    this.categoria = categoria || "Sin categoría";
    this.origen = origen || "Origen desconocido";
    this.imagen = imagen || null;
    this.guardadoEn = guardadoEn || new Date().toISOString();
  }

  /** Representación lista para enviar como JSON. */
  toJSON() {
    return {
      id: this.id,
      idExterno: this.idExterno,
      nombre: this.nombre,
      categoria: this.categoria,
      origen: this.origen,
      imagen: this.imagen,
      guardadoEn: this.guardadoEn,
    };
  }
}
RecetaFavorita.contador = 1;

/* ---------------------------------------------------------
   POO — Almacén en memoria
   --------------------------------------------------------- */

/**
 * Administra la colección de favoritos en memoria. Es el único
 * punto del programa que toca el array interno, así el resto
 * del código no manipula datos crudos directamente.
 */
class AlmacenFavoritos {
  constructor() {
    this.items = [];
  }

  agregar(datosFavorito) {
    const favorito = new RecetaFavorita(datosFavorito);
    this.items.push(favorito);
    return favorito;
  }

  listarTodos() {
    // Más reciente primero
    return [...this.items].reverse().map((item) => item.toJSON());
  }

  contar() {
    return this.items.length;
  }
}

const almacen = new AlmacenFavoritos();

/* ---------------------------------------------------------
   Utilidades de respuesta / CORS
   --------------------------------------------------------- */

/**
 * Aplica las cabeceras CORS necesarias para que el frontend
 * (servido desde otro origen, p. ej. file:// o un puerto
 * distinto) pueda comunicarse con este backend.
 */
function aplicarCORS(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function enviarJSON(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

/**
 * Lee y junta el body de una petición POST, devolviéndolo
 * parseado como JSON. Usa una Promise para poder usar
 * await en el handler principal.
 */
function leerCuerpoJSON(req) {
  return new Promise((resolve, reject) => {
    let datosCrudos = "";

    req.on("data", (chunk) => {
      datosCrudos += chunk;

      // Protección simple contra payloads gigantes
      if (datosCrudos.length > 1_000_000) {
        reject(new Error("El cuerpo de la petición es demasiado grande."));
        req.destroy();
      }
    });

    req.on("end", () => {
      if (!datosCrudos) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(datosCrudos));
      } catch (error) {
        reject(new Error("El cuerpo de la petición no es JSON válido."));
      }
    });

    req.on("error", reject);
  });
}

/* ---------------------------------------------------------
   Manejadores de rutas
   --------------------------------------------------------- */

function manejarListarFavoritos(req, res) {
  const lista = almacen.listarTodos();
  enviarJSON(res, 200, lista);
}

async function manejarCrearFavorito(req, res) {
  try {
    const datos = await leerCuerpoJSON(req);
    const favorito = almacen.agregar(datos);

    // Mensaje en terminal, como pide la rúbrica — con formato legible
    imprimirFavoritoGuardado(favorito, almacen.contar());

    enviarJSON(res, 201, favorito.toJSON());
  } catch (error) {
    console.error(`${color.rojo}✖ No se pudo guardar el favorito: ${error.message}${color.reset}`);
    enviarJSON(res, 400, { error: error.message });
  }
}

/* ---------------------------------------------------------
   Servidor HTTP
   --------------------------------------------------------- */

const servidor = http.createServer(async (req, res) => {
  aplicarCORS(res);

  // Petición de pre-vuelo CORS
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const { method, url } = req;

  try {
    if (url === "/favoritos" && method === "GET") {
      manejarListarFavoritos(req, res);
    } else if (url === "/favoritos" && method === "POST") {
      await manejarCrearFavorito(req, res);
    } else {
      enviarJSON(res, 404, { error: `Ruta no encontrada: ${method} ${url}` });
    }
  } catch (error) {
    console.error(`[ERROR] Fallo inesperado en el servidor: ${error.message}`);
    enviarJSON(res, 500, { error: "Error interno del servidor." });
  }
});

servidor.listen(PUERTO, () => {
  console.log(`${color.cian}${color.bold}🍲 Recetario — backend listo${color.reset}`);
  console.log(`${color.dim}Escuchando en http://localhost:${PUERTO}${color.reset}`);
  console.log(`${color.dim}  GET  /favoritos${color.reset}`);
  console.log(`${color.dim}  POST /favoritos${color.reset}\n`);
});