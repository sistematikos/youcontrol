/**
 * YOU CONTROL - SISTEMATIKOS
 * Módulo de Lector de Balanza Inteligente y Códigos Directos (pos-balanza.js)
 */

// Si algún código de 13 dígitos es de un producto normal y NO de balanza, ponlo aquí:
const CODIGOS_DIRECTOS_13_DIGITOS = [];

export function procesarCodigoBalanza(codigoBruto) {
    const texto = String(codigoBruto || "").trim();
    const esNumerico = /^\d+$/.test(texto);
    const forzarDirecto = CODIGOS_DIRECTOS_13_DIGITOS.includes(texto);

    // 1. Etiqueta de balanza de 13 dígitos (tu configuración actual)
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

    // 2. Código numérico normal (harina, repuesto, código de barras de 13 dígitos, etc.)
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

    // Si es etiqueta de balanza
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

    // Si es código numérico normal (código de barras sencillo)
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
