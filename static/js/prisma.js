/* ========== PRISMA (Versión Profesional) ========== */



// ----------------- Abrir  -----------------
function abrirModalPrisma() {
    document.getElementById('modal-prisma').classList.add('show');
    inicializarDiagramaPrisma();
    // Cargar datos guardados si existen
    const savedData = localStorage.getItem('prisma_data');
    if (savedData) {
        const data = JSON.parse(savedData);
        Object.keys(data).forEach(key => {
            const el = document.querySelector(`#form-prisma [name="${key}"]`);
            if (el) el.value = data[key];
        });
    }
    actualizarDiagramaPrisma();
}

// ----------------- Autollenado Inteligente -----------------
function autollenarPrisma() {
    // Tomamos el número total de resultados de la búsqueda principal
    const resultadosBusqueda = window.publicacionesSeleccionadas || JSON.parse(localStorage.getItem('publicacionesSeleccionadas'));
    const totalResultados = resultadosBusqueda ? resultadosBusqueda.length : 0;
    
    if (totalResultados > 0) {
        document.querySelector('[name="records_identified"]').value = totalResultados;
        alert(`${totalResultados} registros identificados han sido autocompletados desde tu búsqueda principal.`);
        actualizarDiagramaPrisma();
    } else {
        alert("No se encontraron resultados de una búsqueda principal para autollenar. Por favor, realice una búsqueda en la 'Tabulada' primero.");
    }
}

// ----------------- Lógica del Diagrama y Autocálculo -----------------
function inicializarDiagramaPrisma() {
    const container = document.getElementById('prisma-diagram-vis');
    if (!container) return;
    if (prismaNetwork) prismaNetwork.destroy();

    const options = {
        layout: {
            hierarchical: {
                enabled: true,
                direction: 'UD', // Arriba hacia Abajo
                sortMethod: 'directed',
                nodeSpacing: 150,
                levelSeparation: 120,
            }
        },
        physics: { enabled: false },
        nodes: {
            shape: 'box',
            font: { size: 12, color: '#333' },
            widthConstraint: { minimum: 120, maximum: 200 },
            color: {
                border: '#007bff',
                background: '#f8f9fa',
                highlight: { border: '#0056b3', background: '#e9ecef' }
            },
        },
        edges: {
            arrows: { to: { enabled: true, scaleFactor: 0.5 } },
            smooth: false
        }
    };
    prismaNetwork = new vis.Network(container, { nodes: new vis.DataSet(), edges: new vis.DataSet() }, options);
}

function actualizarDiagramaPrisma() {
    // --- 1. Recolectar y calcular valores ---
    const form = document.getElementById('form-prisma');
    const idDb = parseInt(form.querySelector('[name="records_identified"]').value) || 0;
    const idOther = parseInt(form.querySelector('[name="records_other"]').value) || 0;
    const duplicates = parseInt(form.querySelector('[name="records_duplicates"]').value) || 0;
    const excludedScreening = parseInt(form.querySelector('[name="records_excluded_screening"]').value) || 0;
    
    const totalIdentified = idDb + idOther;
    const screened = totalIdentified - duplicates;
    const assessed = screened - excludedScreening;
    
    // Contar exclusiones por elegibilidad (contando los 'n=...')
    const reasonsText = form.querySelector('[name="excluded_reasons"]').value || '';
    const excludedEligibilityMatches = reasonsText.match(/n\s*=\s*(\d+)/g) || [];
    const excludedEligibility = excludedEligibilityMatches.reduce((sum, match) => sum + (parseInt(match.split('=')[1]) || 0), 0);
    
    const included = assessed - excludedEligibility;

    // --- 2. Actualizar campos calculados en el formulario ---
    form.querySelector('[name="records_screened"]').value = screened;
    form.querySelector('[name="records_assessed"]').value = assessed;
    form.querySelector('[name="studies_included"]').value = included;
    
    // --- 3. Guardar progreso ---
    guardarProgresoPrisma();

    // --- 4. Construir y actualizar el diagrama visual ---
    if (!prismaNetwork) return;

    const nodes = new vis.DataSet([
        { id: 'identification', level: 0, label: `Identificación\nRegistros totales: ${totalIdentified}` },
        { id: 'duplicates', level: 1, label: `Duplicados eliminados\n(n = ${duplicates})`, shape: 'ellipse', color: { background: '#fff0f0', border: '#dc3545'}
 },
        { id: 'screening', level: 1, label: `Cribado (Screening)\nRegistros a cribar: ${screened}` },
        { id: 'excluded_screening', level: 2, label: `Excluidos en cribado\n(n = ${excludedScreening})`, shape: 'ellipse', color: { background: '#fff0f0', border: '#dc3545'}
 },
        { id: 'eligibility', level: 2, label: `Elegibilidad\nReportes a evaluar: ${assessed}` },
        { id: 'excluded_eligibility', level: 3, label: `Excluidos en elegibilidad\n(n = ${excludedEligibility})\n\n${reasonsText}`, shape: 'ellipse', color: { background: '#fff0f0', border: '#dc3545'}
 },
        { id: 'included', level: 3, label: `Inclusión\nEstudios incluidos: ${included}`, color: { background: '#d4edda', border: '#28a745'}
 }
    ]);
    
    const edges = new vis.DataSet([
        { from: 'identification', to: 'screening' },
        { from: 'identification', to: 'duplicates' },
        { from: 'screening', to: 'eligibility' },
        { from: 'screening', to: 'excluded_screening' },
        { from: 'eligibility', to: 'included' },
        { from: 'eligibility', to: 'excluded_eligibility' }
    ]);

    prismaNetwork.setData({ nodes, edges });
}


// ----------------- Guardado y Exportación -----------------
function guardarProgresoPrisma() {
    const form = document.getElementById('form-prisma');
    const data = Object.fromEntries(new FormData(form));
    localStorage.setItem('prisma_data', JSON.stringify(data));
}

async function exportarPrismaPDF() {
    // Usaremos el contenedor del diagrama para el PDF
    const container = document.getElementById('prisma-diagram-vis');
    if (!container) return;

    alert("Generando PDF... Por favor espere.");

    const { jsPDF } = window.jspdf;
    const canvas = await html2canvas(container, {
        scale: 2, // Aumentar la resolución para mejor calidad
        backgroundColor: null // Fondo transparente
    });
    const imgData = canvas.toDataURL('image/png');

    const pdf = new jsPDF('l', 'mm', 'a4'); // 'l' para landscape (apaisado)
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    const imgProps = pdf.getImageProperties(imgData);
    const imgWidth = pdfWidth - 20; // con márgenes
    const imgHeight = (imgProps.height * imgWidth) / imgProps.width;

    let y_pos = (pdfHeight - imgHeight) / 2; // Centrar verticalmente
    if (y_pos < 10) y_pos = 10;

    pdf.text("Diagrama de Flujo PRISMA", pdfWidth / 2, y_pos - 5, { align: 'center' });
    pdf.addImage(imgData, 'PNG', 10, y_pos, imgWidth, imgHeight);
    pdf.save('diagrama-prisma.pdf');
}

function guardaryexportarPrismaPDF() {
    guardarProgresoPrisma();
    exportarPrismaPDF();
}

function tablaideacion() {
    guardarProgresoPrisma();
    cerrarModal();
    abrirModalIdeacion();
}

window.guardaryexportarPrismaPDF = guardaryexportarPrismaPDF;
window.tablaideacion = tablaideacion;