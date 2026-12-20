/**
 * YOU CONTROL - SISTEMATIKOS
 * Módulo de Lector de Balanza Inteligente y Códigos Directos (pos-balanza.js)
 * Mantiene la configuración de balanza de 13 dígitos y lee códigos numéricos directos.
 */

// Si algún código de 13 dígitos pertenece a un producto normal y NO a balanza,
// escríbelo aquí entre comillas para que nunca intente leerlo como sticker de balanza.
// Ejemplo: const CODIGOS_DIRECTOS_13_DIGITOS = ["7861223808926"];
const CODIGOS_DIRECTOS_13_DIGITOS = [];

export function procesarCodigoBalanza(codigoBruto) {
    const texto = String(codigoBruto || "").trim();
    const esNumerico = /^\d+$/.test(texto);
    const forzarDirecto = CODIGOS_DIRECTOS_13_DIGITOS.includes(texto);

    // 1. Etiqueta de balanza de 13 dígitos (estructura original)
    if (!forzarDirecto && texto.length === 13 && esNumerico) {
        const codigoProducto = texto.substring(3, 7);
        const valorPesoGramos = parseInt(texto.substring(7, 12), 10);
        const pesoKg = Number((valorPesoGramos / 1000).toFixed(3));

        return {
            esBalanza: true,
            codigoProd: codigoProducto,
            cantidad: pesoKg
        };
    }

    // 2. Código numérico directo (harina, repuesto, código de barras normal, etc.)
    if (esNumerico && texto.length > 0) {
        return {
            esBalanza: false,
            esCodigoDirecto: true,
            codigoProd: texto,
            cantidad: 1
        };
    }

    return { esBalanza: false, esCodigoDirecto: false };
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
            alert(`⚠️ Código de balanza [${datos.codigoProd}] (peso: ${datos.cantidad} kg) no encontrado en productos.`);
        }
        return true;
    }

    // Caso B: Código numérico directo (código de barras de producto terminado)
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
        return false;
    }

    return false;
}
