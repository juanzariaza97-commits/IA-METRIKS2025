/* ========== TENDENCIAS (Versión Profesional: Dashboard de Prospectiva) ========== */

// --- Variables y Datos del Módulo ---
const megatendenciasBase = [
    "Cambios demográficos", "Expansión de la clase media", "Escasez de los recursos",
    "Cambio climático", "Globalización económica", "Empoderamiento ciudadano",
    "Convergencia tecnológica y masificación del conocimiento"
];
let datosProspectiva = {
    analisis: {}, // { "Cambio climático": { tendencia: "", oportunidad: true, impedimento: "" } }
    mapa: {}      // { direccionador: "", area: "", lineas: [{ nombre: "", sublineas: [""] }] }
};

mapaTrayectoriaNetwork = null;

// ----------------- Abrir  -----------------
function abrirModalTendencias() {
    document.getElementById('modal-tendencias').classList.add('show');
    cargarDatosProspectiva();
    renderizarAnalisisMegatendencias();
    renderizarMapaTrayectoria();
}

// ----------------- Renderizado y UI -----------------
function renderizarAnalisisMegatendencias() {
    const container = document.getElementById('megatendencias-container');
    let tableHTML = `<table class="tabla-megatendencias">
        <thead><tr><th>Megatendencia</th><th>Tendencia Específica</th><th>Oportunidad / Amenaza</th><th>¿Qué lo impide/facilita?</th></tr></thead>
        <tbody>`;
    
    megatendenciasBase.forEach(mega => {
        const analisis = datosProspectiva.analisis[mega] || { tendencia: "", oportunidad: 'oportunidad', impedimento: "" };
        tableHTML += `<tr>
            <td>${mega}</td>
            <td><input type="text" value="${analisis.tendencia}" onchange="actualizarDatoProspectiva('analisis', '${mega}', 'tendencia', this.value)"></td>
            <td><select onchange="actualizarDatoProspectiva('analisis', '${mega}', 'oportunidad', this.value)">
                <option value="oportunidad" ${analisis.oportunidad === 'oportunidad' ? 'selected' : ''}>Oportunidad</option>
                <option value="amenaza" ${analisis.oportunidad === 'amenaza' ? 'selected' : ''}>Amenaza</option>
            </select></td>
            <td><input type="text" value="${analisis.impedimento}" onchange="actualizarDatoProspectiva('analisis', '${mega}', 'impedimento', this.value)"></td>
        </tr>`;
    });
    tableHTML += '</tbody></table>';
    container.innerHTML = tableHTML;
}

function renderizarMapaTrayectoria() {
    const container = document.getElementById('mapa-trayectoria-form');
    const mapa = datosProspectiva.mapa;
    container.innerHTML = `
        <input type="text" placeholder="Direccionador del Desarrollo (Ej: Disminución del impacto ambiental...)" value="${mapa.direccionador || ''}" onchange="actualizarDatoProspectiva('mapa', 'direccionador', null, this.value)">
        <input type="text" placeholder="Área Tecnológica (Ej: Producción de plásticos biológicos...)" value="${mapa.area || ''}" onchange="actualizarDatoProspectiva('mapa', 'area', null, this.value)">
    `;
    // Aquí iría la lógica para renderizar líneas y sublíneas dinámicamente
    renderizarVisualizacionMapa();
}

function renderizarVisualizacionMapa() {
    const container = document.getElementById('mapa-trayectoria-vis');
    // Lógica para dibujar el gráfico con vis.js
    // ... (similar a los árboles anteriores, mostrando la jerarquía del mapa)
    container.innerHTML = '<p style="text-align:center; opacity:0.7;">La visualización del mapa se activará al completar los campos.</p>';
}


// ----------------- Gestión de Datos -----------------
function actualizarDatoProspectiva(seccion, clave, subclave, valor) {
    if (seccion === 'analisis') {
        if (!datosProspectiva.analisis[clave]) datosProspectiva.analisis[clave] = {};
        datosProspectiva.analisis[clave][subclave] = valor;
    } else if (seccion === 'mapa') {
        datosProspectiva.mapa[clave] = valor;
    }
    
    guardarDatosProspectiva();
    // Podríamos querer actualizar visualizaciones en tiempo real aquí
    if (seccion === 'mapa') renderizarVisualizacionMapa();
}

function guardarDatosProspectiva() {
    localStorage.setItem('datosProspectiva', JSON.stringify(datosProspectiva));
    console.log("Datos de prospectiva guardados.");
}

function cargarDatosProspectiva() {
    const savedData = JSON.parse(localStorage.getItem('datosProspectiva'));
    if (savedData) {
        datosProspectiva = savedData;
    }
}

// ----------------- Exportación a PDF -----------------
async function exportarProspectivaPDF() {
    alert("Función de exportación en desarrollo.");
    // Lógica para capturar las dos columnas con html2canvas y generar un PDF
}

function guardarProgresoTendencias() {
    // Tu lógica para guardar los datos de las tendencias
    console.log("Guardando progreso de tendencias...");

    // Ejemplo de implementación:
    const formData = new FormData(document.getElementById('form-ideacion'));
    const datos = Object.fromEntries(formData.entries());
    localStorage.setItem('tendencias', JSON.stringify(datos));

    return true;
}

console.log("✅ main.js cargado - guardarProgresoTendencias definida:", 
            typeof guardarProgresoTendencias === 'function');