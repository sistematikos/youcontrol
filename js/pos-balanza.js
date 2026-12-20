/**
 * YOU CONTROL - SISTEMATIKOS
 * Módulo de Lector de Balanza Inteligente y Códigos Directos (pos-balanza.js)
 */

// Opcional: pon aquí códigos de 13 dígitos de productos normales si quieres forzarlos siempre como directos
const CODIGOS_DIRECTOS_13_DIGITOS = [];

function buscarProductoExacto(codigo, productosMaster) {
    const buscado = String(codigo || "").trim().toLowerCase();
    if (!buscado) return null;

    return (productosMaster || []).find(p =>
        (p.barras && String(p.barras).trim().toLowerCase() === buscado) ||
        (p.sku && String(p.sku).trim().toLowerCase() === buscado) ||
        (p.id && String(p.id).trim().toLowerCase() === buscado)
    ) || null;
}

export function procesarCodigoBalanza(codigoBruto, productosMaster = []) {
    const texto = String(codigoBruto || "").trim();
    const esNumerico = /^\d+$/.test(texto);

    if (!esNumerico || texto.length === 0) {
        return { esBalanza: false, esCodigoDirecto: false };
    }

    // Primero revisa si el código existe tal cual en algún producto (barras, sku o id)
    const coincideDirecto = buscarProductoExacto(texto, productosMaster);
    const forzarDirecto = CODIGOS_DIRECTOS_13_DIGITOS.includes(texto);

    if (coincideDirecto || forzarDirecto || texto.length !== 13) {
        return {
            esBalanza: false,
            esCodigoDirecto: true,
            codigoProd: texto,
            cantidad: 1,
            productoEncontrado: coincideDirecto
        };
    }

    // Si no coincide como producto directo y tiene 13 números, se trata como etiqueta de balanza
    const codigoProducto = texto.substring(3, 7);
    const valorPesoGramos = parseInt(texto.substring(7, 12), 10);
    const pesoKg = Number((valorPesoGramos / 1000).toFixed(3));

    return {
        esBalanza: true,
        esCodigoDirecto: false,
        codigoProd: codigoProducto,
        cantidad: pesoKg
    };
}

export function manejarEscaneoBalanza(texto, productosMaster, agregarCarritoConCantidad) {
    const listaProductos = productosMaster || [];
    const datos = procesarCodigoBalanza(texto, listaProductos);

    if (datos.esBalanza) {
        const productoBalanza = buscarProductoExacto(datos.codigoProd, listaProductos);

        if (productoBalanza) {
            agregarCarritoConCantidad(productoBalanza.id, datos.cantidad);
        } else {
            alert(`⚠️ Código de balanza [${datos.codigoProd}] (peso: ${datos.cantidad} kg) no encontrado en productos.`);
        }
        return true;
    }

    if (datos.esCodigoDirecto) {
        const productoDirecto = datos.productoEncontrado || buscarProductoExacto(datos.codigoProd, listaProductos);

        if (productoDirecto) {
            agregarCarritoConCantidad(productoDirecto.id, datos.cantidad);
            return true;
        }
        return false;
    }

    return false;
}
