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

// --- FUNCIONES DE BOTONES --- 

/**
 * Guarda el progreso del formulario de tendencias.
 */
function guardarTendencias() {
    guardarDatosProspectiva();
    alert("Progreso de Tendencias y Prospectiva guardado con éxito.");
}

/**
 * Genera un PDF del contenido del modal de tendencias.
 */
async function exportarProspectivaPDF() {
    if (typeof window.jspdf === 'undefined' || typeof html2canvas === 'undefined') {
        alert('No se pueden generar PDFs. Faltan las librerías jsPDF o html2canvas.');
        return;
    }

    const { jsPDF } = window.jspdf;
    const modalBody = document.querySelector('#modal-tendencias .modal-body-columns');
    if (!modalBody) {
        alert("Error: No se encontró el contenido del modal para exportar.");
        return;
    }

    const spinner = document.createElement('div');
    spinner.className = 'arbol-notification info';
    spinner.textContent = 'Generando PDF, por favor espere...';
    document.body.appendChild(spinner);

    try {
        const canvas = await html2canvas(modalBody, { scale: 2, useCORS: true, backgroundColor: '#FFFFFF' });
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF({ orientation: 'p', unit: 'px', format: 'a4' });
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const ratio = pdfWidth / canvas.width;
        const scaledImgHeight = canvas.height * ratio;
        pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, scaledImgHeight);
        pdf.save('analisis-prospectiva.pdf');
    } catch (error) {
        console.error("Error al generar el PDF:", error);
        alert("Ocurrió un error al generar el PDF.");
    } finally {
        spinner.remove();
    }
}

/**
 * Guarda el progreso y navega al siguiente modal de vigilancia tecnológica.
 */
function vigilanciatecnologica() {
    guardarTendencias(); // Guarda el progreso actual
    cerrarModal(); // Cierra el modal de tendencias
    abrirModal('modal-vigilancia-tecnologica'); // Abre el siguiente modal
}

// Exponer las funciones al scope global para que data-action funcione
window.guardarTendencias = guardarTendencias;
window.exportarProspectivaPDF = exportarProspectivaPDF;
window.vigilanciatecnologica = vigilanciatecnologica;
