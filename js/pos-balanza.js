/**
 * YOU CONTROL - SISTEMATIKOS
 * Módulo de Lector de Balanza Inteligente y Códigos Directos (pos-balanza.js)
 * Mantiene la configuración de balanza de 13 dígitos y soporta códigos directos numéricos.
 */

// Opcional: si un producto directo (harina, repuesto, etc.) tiene exactamente 13 dígitos numéricos
// y no debe tratarse como balanza, agrégalo aquí para forzar lectura directa.
const CODIGOS_DIRECTOS_13_DIGITOS = [];

export function procesarCodigoBalanza(codigoBruto) {
    const texto = String(codigoBruto || "").trim();

    console.log("🔍 Código leído por la pistola:", texto, "Longitud:", texto.length);

    const esNumerico = /^\d+$/.test(texto);

    // Si es un código directo de 13 dígitos listado explícitamente, no se toma como balanza
    const forzarDirecto = CODIGOS_DIRECTOS_13_DIGITOS.includes(texto);

    // 1. Configuración original de balanza (13 dígitos)
    if (!forzarDirecto && texto.length === 13 && esNumerico) {
        // Estructura: 3 dígitos prefijo (0-2) | 4 dígitos producto (3-6) | 5 dígitos peso (7-11) | 1 dígito control (12)
        const codigoProducto = texto.substring(3, 7);
        const valorPesoGramos = parseInt(texto.substring(7, 12), 10);
        const pesoKg = Number((valorPesoGramos / 1000).toFixed(3));

        console.log("✅ Producto extraído:", codigoProducto, "| Peso calculado:", pesoKg, "kg");

        return {
            tipo: "balanza",
            esBalanza: true,
            codigoProd: codigoProducto,
            cantidad: pesoKg
        };
    }

    // 2. Código directo numérico (harina, repuesto, código corto/largo numérico, etc.)
    if (esNumerico && texto.length > 0) {
        console.log("🔢 Código directo numérico detectado:", texto);
        return {
            tipo: "directo",
            esBalanza: false,
            esCodigoDirecto: true,
            codigoProd: texto,
            cantidad: 1
        };
    }

    console.log("❌ Se procesará como búsqueda normal.");
    return { tipo: "normal", esBalanza: false, esCodigoDirecto: false };
}

export function manejarEscaneoBalanza(texto, productosMaster, agregarCarritoConCantidad) {
    const datos = procesarCodigoBalanza(texto);
    const listaProductos = productosMaster || [];

    // Caso A: Etiqueta de balanza
    if (datos.esBalanza) {
        const codigoBuscado = datos.codigoProd.toLowerCase();
        const productoBalanza = listaProductos.find(p =>
            (p.id && String(p.id).toLowerCase() === codigoBuscado) ||
            (p.barras && String(p.barras).toLowerCase() === codigoBuscado) ||
            (p.sku && String(p.sku).toLowerCase() === codigoBuscado)
        );

        if (productoBalanza) {
            agregarCarritoConCantidad(productoBalanza.id, datos.cantidad);
        } else {
            alert(`⚠️ El código de balanza [${datos.codigoProd}] extraído del sticker no está registrado en ningún producto.`);
        }

        return true;
    }

    // Caso B: Código directo numérico (harina, repuesto, etc.)
    if (datos.esCodigoDirecto) {
        const codigoBuscado = datos.codigoProd.toLowerCase();
        const productoDirecto = listaProductos.find(p =>
            (p.id && String(p.id).toLowerCase() === codigoBuscado) ||
            (p.barras && String(p.barras).toLowerCase() === codigoBuscado) ||
            (p.sku && String(p.sku).toLowerCase() === codigoBuscado)
        );

        if (productoDirecto) {
            agregarCarritoConCantidad(productoDirecto.id, datos.cantidad);
            return true;
        }

        // Si no coincide exacto en id/barras/sku, retorna false para que pos-core.js siga con su búsqueda normal
        return false;
    }

    return false;
}
