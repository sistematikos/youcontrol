import { collection, getDocs } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

let usuariosActivos = [];

function crearEstilosModal() {
    if (document.getElementById("estilosLoginUsuarioSeparado")) return;
    const style = document.createElement("style");
    style.id = "estilosLoginUsuarioSeparado";
    style.textContent = `
        #modalLoginUsuario {
            position: fixed;
            inset: 0;
            background: rgba(0, 42, 84, 0.72);
            backdrop-filter: blur(4px);
            display: none;
            justify-content: center;
            align-items: center;
            z-index: 3000;
            padding: 16px;
        }
        #modalLoginUsuario.active { display: flex; }
        .login-usuario-card {
            background: #FFFFFF;
            width: 100%;
            max-width: 420px;
            border-radius: 18px;
            padding: 24px;
            box-shadow: 0 24px 45px rgba(0,0,0,0.25);
            border: 1px solid #E2E8F0;
            font-family: 'Poppins', sans-serif;
        }
        .login-usuario-card h3 {
            margin: 0 0 6px 0;
            font-size: 1.1rem;
            color: #002A54;
            display: flex;
            align-items: center;
            gap: 8px;
        }
        .login-usuario-card p {
            margin: 0 0 16px 0;
            font-size: 0.82rem;
            color: #64748B;
        }
        .login-field { margin-bottom: 14px; }
        .login-field label {
            display: block;
            font-size: 0.78rem;
            font-weight: 600;
            color: #0F172A;
            margin-bottom: 5px;
        }
        .login-field select, .login-field input {
            width: 100%;
            padding: 10px 12px;
            border: 1px solid #CBD5E1;
            border-radius: 10px;
            font-family: 'Poppins', sans-serif;
            font-size: 0.88rem;
            box-sizing: border-box;
        }
        .login-error {
            color: #DC2626;
            font-size: 0.78rem;
            font-weight: 600;
            min-height: 18px;
            margin-bottom: 10px;
        }
        .btn-ingresar-usuario {
            width: 100%;
            background: #002A54;
            color: #FFFFFF;
            border: none;
            padding: 11px;
            border-radius: 10px;
            font-weight: 700;
            font-size: 0.88rem;
            cursor: pointer;
            font-family: 'Poppins', sans-serif;
        }
        .btn-ingresar-usuario:hover { background: #0284C7; }
        .btn-cambiar-usuario {
            background: #FFFFFF;
            color: #002A54;
            border: 1px solid #CBD5E1;
            padding: 6px 12px;
            border-radius: 20px;
            font-size: 0.74rem;
            font-weight: 600;
            cursor: pointer;
            display: none;
            align-items: center;
            gap: 5px;
            font-family: 'Poppins', sans-serif;
        }
        .btn-cambiar-usuario:hover { border-color: #0284C7; color: #0284C7; }
    `;
    document.head.appendChild(style);
}

function crearHtmlModal() {
    if (document.getElementById("modalLoginUsuario")) return;

    const modal = document.createElement("div");
    modal.id = "modalLoginUsuario";
    modal.innerHTML = `
        <div class="login-usuario-card">
            <h3><i class="fas fa-user-lock" style="color: #0284C7;"></i> Seleccionar Usuario</h3>
            <p>Elige tu usuario registrado para cargar tu perfil en el menú.</p>
            <div class="login-field">
                <label for="selectUsuarioLogin">Usuario</label>
                <select id="selectUsuarioLogin"></select>
            </div>
            <div id="grupoPinLogin" class="login-field" style="display: none;">
                <label for="inputPinLogin">PIN de acceso</label>
                <input type="password" id="inputPinLogin" placeholder="Ingresa tu PIN" autocomplete="off">
            </div>
            <div id="errorLoginUsuario" class="login-error"></div>
            <button type="button" id="btnConfirmarUsuario" class="btn-ingresar-usuario">
                <i class="fas fa-right-to-bracket"></i> Ingresar
            </button>
        </div>
    `;
    document.body.appendChild(modal);

    const badgePerfil = document.getElementById("badgePerfilUsuario");
    if (badgePerfil && !document.getElementById("btnCambiarUsuario")) {
        const btnCambiar = document.createElement("button");
        btnCambiar.type = "button";
        btnCambiar.id = "btnCambiarUsuario";
        btnCambiar.className = "btn-cambiar-usuario";
        btnCambiar.innerHTML = `<i class="fas fa-repeat"></i> Cambiar`;
        btnCambiar.addEventListener("click", () => abrirModal());
        badgePerfil.insertAdjacentElement("afterend", btnCambiar);
    }

    document.getElementById("selectUsuarioLogin")?.addEventListener("change", actualizarCampoPin);
    document.getElementById("btnConfirmarUsuario")?.addEventListener("click", confirmarUsuario);
}

function actualizarCampoPin() {
    const select = document.getElementById("selectUsuarioLogin");
    const grupoPin = document.getElementById("grupoPinLogin");
    const inputPin = document.getElementById("inputPinLogin");
    const errorEl = document.getElementById("errorLoginUsuario");
    if (!select || !grupoPin) return;

    const usuario = usuariosActivos.find(u => u.id === select.value);
    if (errorEl) errorEl.textContent = "";
    if (inputPin) inputPin.value = "";

    if (usuario && String(usuario.pin || "").trim() !== "") {
        grupoPin.style.display = "block";
        setTimeout(() => inputPin?.focus(), 40);
    } else {
        grupoPin.style.display = "none";
    }
}

function abrirModal() {
    if (!usuariosActivos.length) return;
    const modal = document.getElementById("modalLoginUsuario");
    const select = document.getElementById("selectUsuarioLogin");
    const guardado = localStorage.getItem("youcontrol_usuario_id") || "";

    select.innerHTML = usuariosActivos.map(u => {
        const nombre = u.nombre || u.id;
        const rol = (u.rol || "general").toUpperCase();
        return `<option value="${u.id}">${nombre} (${rol})</option>`;
    }).join("");

    if (guardado && usuariosActivos.some(u => u.id === guardado)) {
        select.value = guardado;
    }

    actualizarCampoPin();
    modal?.classList.add("active");
}

function cerrarModal() {
    document.getElementById("modalLoginUsuario")?.classList.remove("active");
}

function confirmarUsuario() {
    const select = document.getElementById("selectUsuarioLogin");
    const inputPin = document.getElementById("inputPinLogin");
    const errorEl = document.getElementById("errorLoginUsuario");

    const usuario = usuariosActivos.find(u => u.id === select?.value);
    if (!usuario) {
        if (errorEl) errorEl.textContent = "Selecciona un usuario.";
        return;
    }

    const pinRequerido = String(usuario.pin || "").trim();
    const pinIngresado = String(inputPin?.value || "").trim();

    if (pinRequerido && pinIngresado !== pinRequerido) {
        if (errorEl) errorEl.textContent = "PIN incorrecto.";
        inputPin?.focus();
        return;
    }

    const nombre = usuario.nombre || usuario.id;
    const rol = (usuario.rol || "general").toLowerCase().trim();

    localStorage.setItem("youcontrol_usuario_id", usuario.id);
    localStorage.setItem("youcontrol_usuario_nombre", nombre);
    localStorage.setItem("youcontrol_usuario_rol", rol);

    if (typeof window.aplicarPermisosMenu === "function") {
        window.aplicarPermisosMenu();
    }
    cerrarModal();
}

export async function iniciarLoginUsuarioSeparado(empresaID) {
    if (!empresaID) return;
    crearEstilosModal();
    crearHtmlModal();

    const btnCambiar = document.getElementById("btnCambiarUsuario");

    try {
        const { db } = await import("./firebase-config.js");
        if (!db) return;

        const snap = await getDocs(collection(db, "usuarios", empresaID, "usuarios"));
        usuariosActivos = snap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .filter(u => u.activo !== false);

        if (!usuariosActivos.length) {
            if (btnCambiar) btnCambiar.style.display = "none";
            return;
        }

        if (btnCambiar) btnCambiar.style.display = "inline-flex";
        abrirModal();
    } catch (err) {
        console.warn("Login de usuario omitido por error de consulta:", err);
    }
}
