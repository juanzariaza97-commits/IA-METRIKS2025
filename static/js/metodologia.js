/* ========== METODOLOGÍA (Versión Profesional: Protocolo de Investigación) ========== */

// ----------------- Abrir ----------------
function abrirModalMetodologia() {
    document.getElementById('modal-metodologia').classList.add('show');
    autollenarMetodologia(); // Intentar autollenar al abrir
}

// ----------------- Autollenado Inteligente ----------------- 
function autollenarMetodologia() {
    const form = document.getElementById('form-metodologia');
    const dataObjetivos = JSON.parse(localStorage.getItem('arbolObjetivos'));
    const dataEcuacion = JSON.parse(localStorage.getItem('ecuacionSuper'));
    const dataVigilancia = JSON.parse(localStorage.getItem('vigilanciaTecnologica'));

    // 1. Llenar desde Árbol de Objetivos
    if (dataObjetivos) {
        // Convertir el objetivo general en una pregunta de investigación
        const objetivoGeneral = dataObjetivos.objetivo_central || '';
        form.querySelector('[name="pregunta_investigacion"]').value = `¿Cómo se puede ${objetivoGeneral.charAt(0).toLowerCase() + objetivoGeneral.slice(1)}?`;

        const objetivosEsp = dataObjetivos.objetivos_especificos || [];
        form.querySelector('[name="objetivos_especificos_met"]').value = objetivosEsp.map(o => `- ${o}`).join('\n');
    }

    // 2. Llenar desde Ecuación de Búsqueda
    if (dataEcuacion) {
        const keywordsPart = (dataEcuacion.keywords || [])
            .map(k => `(${k.term} OR ${k.syns})`.replace(/ OR  \)/,')'))
            .join(' AND ');
        const exclusionsPart = dataEcuacion.exclusions ? ` NOT (${dataEcuacion.exclusions})` : '';
        form.querySelector('[name="ecuacion_busqueda"]').value = `${keywordsPart}${exclusionsPart}`;
    }
    
    // 3. Llenar desde Vigilancia Tecnológica
    if (dataVigilancia && dataVigilancia.fuentes) {
        form.querySelector('[name="fuentes_datos"]').value = dataVigilancia.fuentes.join(', ');
    }
    
    console.log("Protocolo de Metodología autocompletado.");
    actualizarDashboardMetodologia(); // Actualizar las tarjetas del dashboard
}

// ----------------- Dashboard de Resumen ----------------- 
function actualizarDashboardMetodologia() {
    const dataObjetivos = JSON.parse(localStorage.getItem('arbolObjetivos'));
    const dataEcuacion = JSON.parse(localStorage.getItem('ecuacionSuper'));
    const dataVigilancia = JSON.parse(localStorage.getItem('vigilanciaTecnologica'));

    if (dataObjetivos) {
        const count = (dataObjetivos.objetivos_especificos || []).length + (dataObjetivos.objetivo_central ? 1 : 0);
        document.getElementById('db-objetivos-count').textContent = count;
    }
    if (dataEcuacion) {
        const count = (dataEcuacion.keywords || []).length;
        document.getElementById('db-keywords-count').textContent = count;
    }
    if (dataVigilancia) {
        const count = (dataVigilancia.fuentes || []).length;
        document.getElementById('db-fuentes-count').textContent = count;
    }
}


// ----------------- Guardado y PDF ----------------- 
function guardarProgresoMetodologia() {
    const form = document.getElementById('form-metodologia');
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());
    // Añadir el estado de los checkboxes del checklist
    data.prismaChecklist = {};
    document.querySelectorAll('#prisma-checklist input[type="checkbox"]').forEach(cb => {
        data.prismaChecklist[cb.name] = cb.checked;
    });
    localStorage.setItem('metodologia', JSON.stringify(data));
    console.log('✅ Protocolo de Metodología guardado.');
    return data;
}

async function guardarYGenerarPDFMetodologia() {
    const data = guardarProgresoMetodologia(); // Guardar primero
    
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });

    // --- Contenido del PDF ---
    doc.setFontSize(18);
    doc.setTextColor(40, 167, 69);
    doc.text('PROTOCOLO DE INVESTIGACIÓN', 105, 22, { align: 'center' });

    let y = 35;
    const margin = 14;
    const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;

    const addSection = (title) => {
        y += 6;
        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text(title, margin, y);
        y += 8;
        doc.setFontSize(11);
        doc.setFont(undefined, 'normal');
    };
    
    const addText = (label, value) => {
        if (!value) return;
        y += 2;
        doc.setFont(undefined, 'bold');
        doc.text(label, margin, y);
        y += 5;
        doc.setFont(undefined, 'normal');
        const lines = doc.splitTextToSize(String(value), maxWidth);
        doc.text(lines, margin, y);
        y += (lines.length * 5) + 4;
    };
    
    addSection('1. Pregunta y Objetivos');
    addText('Pregunta de Investigación:', data.pregunta_investigacion);
    addText('Objetivos Específicos:', data.objetivos_especificos_met);

    addSection('2. Estrategia de Búsqueda');
    addText('Ecuación de Búsqueda:', data.ecuacion_busqueda);
    addText('Fuentes de Datos:', data.fuentes_datos);
    
    addSection('3. Criterios de Selección');
    addText('Criterios de Inclusión:', data.criterios_inclusion);
    addText('Criterios de Exclusión:', data.criterios_exclusion);

    addSection('4. Checklist de Estándares (PRISMA)');
    Object.entries(data.prismaChecklist).forEach(([key, value]) => {
        const label = key.replace('prisma_', '').replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
        addText(`${label}:`, value ? 'Completado' : 'Pendiente');
    });

    doc.save('protocolo-metodologia.pdf');
    alert('Protocolo guardado y PDF generado.');
}

function lineademadurez() {
    guardarProgresoMetodologia();
    cerrarModal();
    abrirModalPrisma();
}

window.guardarYGenerarPDFMetodologia = guardarYGenerarPDFMetodologia;
window.lineademadurez = lineademadurez;
