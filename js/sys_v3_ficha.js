/**
 * YOU CONTROL - SISTEMATIKOS
 * Módulo: Ficha de Producto unificada - Versión Completa y Restaurada
 */

import { db } from './firebase-config.js';
import { collection, getDocs, doc, setDoc, deleteDoc, query, getDoc, limit } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const USER_ID = localStorage.getItem('youcontrol_empresa_id');
let listaProductosGlobal = [];
let indiceRes = -1;
let tasaBCV = 1.00;
let productoCargadoId = null;
let puedeEliminarActual = false;

function obtenerRolActual() {
    const rolGuardado = (localStorage.getItem('youcontrol_usuario_rol') || '').toLowerCase().trim();
    return rolGuardado || 'admin';
}

function setEstadoBotonEliminar(habilitado, mensaje = '') {
    const btn = document.getElementById('btn-eliminar-prod');
    const aviso = document.getElementById('aviso-dependencias-prod');
    puedeEliminarActual = Boolean(habilitado);

    if (btn) {
        btn.disabled = !puedeEliminarActual;
        btn.style.cursor = puedeEliminarActual ? 'pointer' : 'not-allowed';
        btn.style.opacity = puedeEliminarActual ? '1' : '0.5';
    }
    if (aviso) {
        aviso.textContent = mensaje;
        aviso.style.color = puedeEliminarActual ? '#059669' : '#DC2626';
    }
}

async function verificarDependenciasProducto(prod) {
    const motivos = [];
    if (!prod) return { puedeEliminar: false, motivos: ['No hay un producto cargado.'] };

    const rol = obtenerRolActual();
    if (rol !== 'admin') {
        return { puedeEliminar: false, motivos: ['Solo un usuario Administrador puede eliminar códigos.'] };
    }

    // 1. Stock distinto de cero
    const stockNum = Number(prod.stock || 0);
    if (stockNum !== 0) {
        motivos.push(`stock actual en ${stockNum}`);
    }

    // 2. Usado como componente/insumo en combos
    const idsRef = [prod.id, prod.sku, prod.barras].filter(Boolean).map(v => String(v).toLowerCase());
    const usadoEnCombo = listaProductosGlobal.some(p => {
        if (p.id === prod.id) return false;
        const componentes = p.componentes || p.insumos || p.items_combo || [];
        if (!Array.isArray(componentes)) return false;
        return componentes.some(c => {
            const cId = String(c?.id || c?.producto_id || c?.sku || '').toLowerCase();
            return cId && idsRef.includes(cId);
        });
    });
    if (usadoEnCombo) {
        motivos.push('forma parte de un combo/compuesto');
    }

    // 3. Presencia en ventas (muestra reciente para evitar lecturas excesivas)
    try {
        const snapVentas = await getDocs(query(collection(db, "usuarios", USER_ID, "ventas"), limit(200)));
        let enVentas = false;
        snapVentas.forEach(docSnap => {
            if (enVentas) return;
            const items = docSnap.data()?.items || [];
            if (Array.isArray(items) && items.some(it => {
                const itId = String(it?.id || it?.sku || '').toLowerCase();
                const itBarras = String(it?.barras || '').toLowerCase();
                return (itId && idsRef.includes(itId)) || (itBarras && idsRef.includes(itBarras));
            })) {
                enVentas = true;
            }
        });
        if (enVentas) motivos.push('tiene historial en ventas');
    } catch (e) {
        console.warn("No se pudo verificar ventas:", e);
        motivos.push('no se pudo validar historial de ventas');
    }

    // 4. Presencia en compras
    try {
        const snapCompras = await getDocs(query(collection(db, "usuarios", USER_ID, "compras"), limit(200)));
        let enCompras = false;
        snapCompras.forEach(docSnap => {
            if (enCompras) return;
            const items = docSnap.data()?.items || [];
            if (Array.isArray(items) && items.some(it => {
                const itId = String(it?.id || it?.sku || '').toLowerCase();
                const itBarras = String(it?.barras || '').toLowerCase();
                return (itId && idsRef.includes(itId)) || (itBarras && idsRef.includes(itBarras));
            })) {
                enCompras = true;
            }
        });
        if (enCompras) motivos.push('tiene historial en compras');
    } catch (e) {
        // Si la colección compras aún no existe o no aplica, no bloquea solo por eso
        console.warn("No se pudo verificar compras:", e);
    }

    return {
        puedeEliminar: motivos.length === 0,
        motivos
    };
}

async function iniciarFicha() {
    if (!USER_ID) return;
    setEstadoBotonEliminar(false, '');

    try {
        const userDoc = await getDoc(doc(db, "usuarios", USER_ID));
        if (userDoc.exists()) tasaBCV = parseFloat(userDoc.data().tasa_bcv) || 1.00;
    } catch (e) { console.error("Error tasa:", e); }

    const snapDeptos = await getDocs(query(collection(db, "usuarios", USER_ID, "departamentos")));
    const deptoSelect = document.getElementById('prod-depto');
    deptoSelect.innerHTML = '<option value="GENERAL">GENERAL</option>';
    snapDeptos.forEach(d => {
        deptoSelect.innerHTML += `<option value="${d.id}">${d.data().nombre.toUpperCase()}</option>`;
    });

    const snapProds = await getDocs(collection(db, "usuarios", USER_ID, "productos"));
    listaProductosGlobal = snapProds.docs.map(d => ({ id: d.id, ...d.data() }));
}

function evaluarCalculo(str) {
    let s = str.toString().replace(/,/g, '.');
    if (s.includes('+') && s.includes('%')) {
        const partes = s.split('+');
        const base = parseFloat(partes[0]);
        const porcentaje = parseFloat(partes[1].replace('%', ''));
        return base + (base * (porcentaje / 100));
    }
    try { return eval(s) || 0; } catch (e) { return parseFloat(s) || 0; }
}

window.actualizarPrecioBs = function(precioUsd) {
    const inputBs = document.getElementById('prod-precio-bs');
    if (inputBs) inputBs.value = (precioUsd * tasaBCV).toLocaleString('es-VE', {minimumFractionDigits: 2, maximumFractionDigits: 2});
};

window.calcularPrecio = function() {
    let costo = evaluarCalculo(document.getElementById('prod-costo').value);
    let ganancia = evaluarCalculo(document.getElementById('prod-ganancia').value);
    let precio = costo + (costo * (ganancia / 100));
    document.getElementById('prod-precio').value = precio.toFixed(2);
    window.actualizarPrecioBs(precio);
};

window.procesarCalculoCosto = (input) => { 
    input.value = evaluarCalculo(input.value).toFixed(2); 
    window.calcularPrecio(); 
    document.getElementById('prod-ganancia').focus(); 
};

window.procesarCalculoGanancia = (input) => { 
    input.value = evaluarCalculo(input.value).toFixed(1); 
    window.calcularPrecio(); 
    document.getElementById('prod-precio').focus(); 
};

window.procesarCalculoPrecioManual = (input) => {
    const p = evaluarCalculo(input.value);
    const c = evaluarCalculo(document.getElementById('prod-costo').value);
    if (c > 0) document.getElementById('prod-ganancia').value = (((p - c) / c) * 100).toFixed(1);
    input.value = p.toFixed(2);
    window.actualizarPrecioBs(p);
};

window.guardarProducto = async function() {
    const sku = document.getElementById('prod-sku').value.trim();
    if (!sku) return alert("El SKU es obligatorio.");
    
    const costoFinal = evaluarCalculo(document.getElementById('prod-costo').value);
    const gananciaFinal = evaluarCalculo(document.getElementById('prod-ganancia').value);
    const precioFinal = evaluarCalculo(document.getElementById('prod-precio').value);
    const stockInput = document.getElementById('prod-stock').value;
    const barrasInput = document.getElementById('prod-barras').value.trim();
    
    try {
        const dataProd = {
            sku: sku,
            nombre: document.getElementById('prod-nombre').value,
            barras: barrasInput,
            costo: parseFloat(costoFinal || 0),
            ganancia: parseFloat(gananciaFinal || 0),
            precio: parseFloat(precioFinal || 0),
            stock: parseInt(stockInput || 0),
            departamento: document.getElementById('prod-depto').value
        };

        await setDoc(doc(db, "usuarios", USER_ID, "productos", sku), dataProd);

        const idxExistente = listaProductosGlobal.findIndex(p => p.id === sku);
        if (idxExistente >= 0) {
            listaProductosGlobal[idxExistente] = { id: sku, ...dataProd };
        } else {
            listaProductosGlobal.push({ id: sku, ...dataProd });
        }
        
        alert("¡Producto guardado correctamente!");
        window.limpiarFormulario();
        
        const buscador = document.getElementById('buscador-prod');
        if (buscador) {
            buscador.focus();
            buscador.select();
        }
        
    } catch (e) { 
        alert("Error al guardar: " + e.message); 
    }
};

window.eliminarProductoActual = async function() {
    if (!productoCargadoId) return;

    const prod = listaProductosGlobal.find(x => x.id === productoCargadoId);
    const chequeo = await verificarDependenciasProducto(prod);

    if (!chequeo.puedeEliminar) {
        setEstadoBotonEliminar(false, `No se puede eliminar: ${chequeo.motivos.join(', ')}.`);
        alert(`⚠️ No se puede eliminar este producto:\n- ${chequeo.motivos.join('\n- ')}`);
        return;
    }

    const confirmar = confirm(`¿Seguro que deseas eliminar permanentemente el producto "${prod.nombre || prod.id}" (SKU: ${prod.sku || prod.id})? Esta acción no tiene dependencias.`);
    if (!confirmar) return;

    try {
        await deleteDoc(doc(db, "usuarios", USER_ID, "productos", prod.id));
        listaProductosGlobal = listaProductosGlobal.filter(p => p.id !== prod.id);
        alert("✅ Producto eliminado correctamente.");
        window.limpiarFormulario();
    } catch (e) {
        alert("Error al eliminar: " + e.message);
    }
};

window.limpiarFormulario = () => {
    productoCargadoId = null;
    setEstadoBotonEliminar(false, '');

    ["prod-sku", "prod-nombre", "prod-barras", "prod-costo", "prod-ganancia", "prod-precio", "prod-precio-bs", "prod-stock", "buscador-prod"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = "";
    });
    document.getElementById('prod-depto').value = "GENERAL";
    document.getElementById('lista-resultados').style.display = 'none';
};

// 1. Lógica de filtrado visual (mientras escribes)
document.getElementById('buscador-prod').addEventListener('input', (e) => {
    const term = e.target.value.toLowerCase();
    const lista = document.getElementById('lista-resultados');
    indiceRes = -1;
    
    if (term.length < 2) { lista.style.display = 'none'; return; }
    
    const filtrados = listaProductosGlobal.filter(p => 
        (p.nombre?.toLowerCase().includes(term) || p.sku?.toLowerCase().includes(term))
    );
    
    if (filtrados.length > 0) {
        lista.style.display = 'block';
        lista.innerHTML = filtrados.map((p, i) => `
            <div class="item-res" id="res-${i}" onclick="window.cargarProducto('${p.id}')" style="padding:10px; cursor:pointer;">
                ${p.nombre} (SKU: ${p.sku})
            </div>
        `).join('');
    } else {
        lista.style.display = 'none';
    }
});

// 2. Lógica de navegación y detección (al presionar teclas)
document.getElementById('buscador-prod').addEventListener('keydown', (e) => {
    const lista = document.getElementById('lista-resultados');
    const items = lista.querySelectorAll('.item-res');
    
    if (e.key === 'ArrowDown' && indiceRes < items.length - 1) { 
        indiceRes++; 
        items.forEach((it, i) => it.style.background = (i === indiceRes) ? '#F1F5F9' : 'white'); 
    } 
    else if (e.key === 'ArrowUp' && indiceRes > 0) { 
        indiceRes--; 
        items.forEach((it, i) => it.style.background = (i === indiceRes) ? '#F1F5F9' : 'white'); 
    } 
    else if (e.key === 'Enter') {
        e.preventDefault();
        const term = document.getElementById('buscador-prod').value.trim();
        
        if (indiceRes >= 0 && items[indiceRes]) {
            items[indiceRes].click();
        } else {
            const encontrado = listaProductosGlobal.find(p => p.sku === term || p.barras === term);
            if (encontrado) {
                window.cargarProducto(encontrado.id);
            } else {
                alert("⚠️ CÓDIGO NO REGISTRADO");
                window.limpiarFormulario();
                document.getElementById('prod-sku').value = term;
                document.getElementById('buscador-prod').value = term;
                document.getElementById('prod-nombre').focus();
            }
        }
    }
});

window.cargarProducto = async (id) => {
    const p = listaProductosGlobal.find(x => x.id === id);
    if (!p) return;

    productoCargadoId = p.id;
    document.getElementById('prod-sku').value = p.sku || "";
    document.getElementById('prod-nombre').value = p.nombre || "";
    document.getElementById('prod-barras').value = p.barras || "";
    document.getElementById('prod-costo').value = p.costo || 0;
    document.getElementById('prod-ganancia').value = p.ganancia || 0;
    document.getElementById('prod-precio').value = p.precio || 0;
    document.getElementById('prod-stock').value = p.stock !== undefined ? p.stock : ""; 
    document.getElementById('prod-depto').value = p.departamento || "GENERAL";
    window.actualizarPrecioBs(p.precio || 0);
    document.getElementById('lista-resultados').style.display = 'none';

    setEstadoBotonEliminar(false, 'Verificando dependencias...');
    const chequeo = await verificarDependenciasProducto(p);
    if (chequeo.puedeEliminar) {
        setEstadoBotonEliminar(true, 'Sin dependencias: disponible para eliminar.');
    } else {
        setEstadoBotonEliminar(false, `Eliminación deshabilitada: ${chequeo.motivos.join(', ')}.`);
    }
};

document.addEventListener('keydown', (e) => {
    if (e.key === 'F9') {
        e.preventDefault();
        window.guardarProducto();
    }
});

document.addEventListener('DOMContentLoaded', iniciarFicha);
