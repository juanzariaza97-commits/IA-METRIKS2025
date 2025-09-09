/* ========== MAPA ESTRATÉGICO (Versión Profesional: Hoja de Ruta) ========== */

// --- Variables Globales del Módulo ---
let datosMapa = {
    dofa: { fortalezas: '', debilidades: '', oportunidades: '', amenazas: '' },
    perspectivas: {
        financiera: [{ id: 'f1', label: 'Sostenibilidad Financiera' }],
        cliente: [{ id: 'c1', label: 'Impacto en Stakeholders' }],
        procesos: [{ id: 'p1', label: 'Optimizar Procesos I+D+i' }],
        aprendizaje: [{ id: 'a1', label: 'Desarrollar Capacidades' }]
    },
    acciones: []
};

// ----------------- Abrir -----------------
function abrirModalMapaEstrategico() {
    document.getElementById('modal-mapa-estrategico').classList.add('show');
    cargarDatosMapa();
    configurarEventosMapa();
    renderizarVistaActiva();
}

// ----------------- Autollenado Inteligente -----------------
function autollenarMapaEstrategico() {
    const dataVester = JSON.parse(localStorage.getItem('vester_analysis')); // Asumiendo que Vester guarda aquí
    const dataIdeacion = JSON.parse(localStorage.getItem('ideacion_final'));

    if (!dataVester || !dataIdeacion) {
        alert("Se requiere completar la Matriz de Vester y la Tabla de Ideación para el autollenado.");
        return;
    }

    // Llenar DOFA
    datosMapa.dofa.fortalezas = `Basado en las variables CRÍTICAS de Vester: ${dataVester.criticas.join(', ')}`;
    datosMapa.dofa.oportunidades = `Basado en las variables ACTIVAS (palancas): ${dataVester.activas.join(', ')}`;
    
    // Llenar Perspectivas y Acciones desde Ideación
    const objetivoPrincipal = { id: 'c1', label: dataIdeacion.objetivo };
    const productos = { id: 'p1', label: `Desarrollar: ${dataIdeacion.productos}` };
    datosMapa.perspectivas.cliente = [objetivoPrincipal];
    datosMapa.perspectivas.procesos = [productos];
    datosMapa.acciones = [{
        nombre: `Iniciativa principal para: ${dataIdeacion.titulo}`,
        responsable: '',
        plazo: 'Mediano'
    }];
    
    alert("Dashboard autocompletado con datos de Vester e Ideación.");
    guardarDatosMapa();
    renderizarVistaActiva();
}

// ----------------- Gestión de la Interfaz (Vistas, Eventos) -----------------
function configurarEventosMapa() {
    document.querySelectorAll('.mapa-nav-btn').forEach(btn => {
        btn.onclick = (e) => {
            document.querySelector('.mapa-nav-btn.active').classList.remove('active');
            e.currentTarget.classList.add('active');
            document.querySelector('.mapa-vista.active').classList.remove('active');
            document.getElementById(`vista-${e.currentTarget.dataset.vista}`).classList.add('active');
            renderizarVistaActiva();
        };
    });
}

function renderizarVistaActiva() {
    const vistaActiva = document.querySelector('.mapa-nav-btn.active').dataset.vista;
    switch (vistaActiva) {
        case 'dofa':
            renderizarDOFA();
            break;
        case 'perspectivas':
            renderizarMapaPerspectivas();
            break;
        case 'acciones':
            renderizarPlanAccion();
            break;
    }
}

// ----------------- Lógica de cada Vista -----------------
function renderizarDOFA() {
    document.querySelector('[name="dofa_fortalezas"]').value = datosMapa.dofa.fortalezas;
    document.querySelector('[name="dofa_debilidades"]').value = datosMapa.dofa.debilidades;
    document.querySelector('[name="dofa_oportunidades"]').value = datosMapa.dofa.oportunidades;
    document.querySelector('[name="dofa_amenazas"]').value = datosMapa.dofa.amenazas;
    
    // Añadir listener para guardar al salir del campo
    document.querySelectorAll('#vista-dofa textarea').forEach(area => {
        area.onblur = (e) => {
            datosMapa.dofa[e.target.name.replace('dofa_', '')] = e.target.value;
            guardarDatosMapa();
        };
    });
}

function renderizarMapaPerspectivas() {
    const container = document.getElementById('mapa-estrategico-vis');
    if (!container) return;
    
    const nodes = [];
    const edges = [];
    const levels = ['financiera', 'cliente', 'procesos', 'aprendizaje'];
    
    levels.forEach((level, i) => {
        datosMapa.perspectivas[level].forEach(node => {
            nodes.push({ ...node, level: i, shape: 'box', color: ['#28a745', '#007bff', '#ffc107', '#6f42c1'][i] });
        });
    });

    // Crear conexiones (ejemplo simple: de abajo hacia arriba)
    for (let i = 3; i > 0; i--) {
        datosMapa.perspectivas[levels[i]].forEach(nodeAbajo => {
            datosMapa.perspectivas[levels[i-1]].forEach(nodeArriba => {
                edges.push({ from: nodeAbajo.id, to: nodeArriba.id });
            });
        });
    }

    const data = { nodes: new vis.DataSet(nodes), edges: new vis.DataSet(edges) };
    const options = {
        layout: { hierarchical: { direction: 'DU', sortMethod: 'directed', nodeSpacing: 150, levelSeparation: 100 } },
        physics: false,
        edges: { arrows: 'to', smooth: false },
        interaction: { dragNodes: false, zoomView: false, dragView: false }
    };
    
    if (mapaNetwork) mapaNetwork.destroy();
    mapaNetwork = new vis.Network(container, data, options);
}

function renderizarPlanAccion() {
    // Implementar la lógica para mostrar y añadir acciones
}

// ----------------- Guardado y Carga -----------------
function guardarDatosMapa() {
    localStorage.setItem('mapaEstrategico', JSON.stringify(datosMapa));
    console.log("Hoja de Ruta guardada.");
}

function cargarDatosMapa() {
    const savedData = JSON.parse(localStorage.getItem('mapaEstrategico'));
    if (savedData) {
        datosMapa = savedData;
    }
}

// ----------------- Exportación a PDF -----------------
async function exportarHojaDeRutaPDF() {
    alert("Generando PDF de la Hoja de Ruta Estratégica...");
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('p', 'mm', 'a4');

    // Aquí se añadiría la lógica para capturar cada vista (DOFA, Mapa, Acciones) con html2canvas
    // y añadirlas secuencialmente al documento PDF.
    
    doc.setFontSize(22);
    doc.text("Hoja de Ruta Estratégica", 105, 20, { align: 'center' });
    
    // Ejemplo de añadir la vista DOFA
    const dofaCanvas = await html2canvas(document.getElementById('vista-dofa'));
    doc.addImage(dofaCanvas.toDataURL('image/png'), 'PNG', 10, 30, 190, 0);
    
    doc.save('hoja-de-ruta-estrategica.pdf');
}

function guardarProgresoMapaEstrategico() {
    // Tu lógica para guardar los datos del mapa estratégico
    console.log("Guardando progreso de mapa estratégico...");

    // Ejemplo de implementación:
    const formData = new FormData(document.getElementById('form-ideacion'));
    const datos = Object.fromEntries(formData.entries());
    localStorage.setItem('mapaEstrategico', JSON.stringify(datos));

    return true;
}

console.log("✅ main.js cargado - guardarProgresoMapaEstrategico definida:", 
            typeof guardarProgresoMapaEstrategico === 'function');