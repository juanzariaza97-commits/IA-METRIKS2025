/* ========== TABLA DE IDEACIÓN (Versión Profesional: Dashboard de Síntesis) ========== */

let ganttTasks = [];

// ----------------- Abrir -----------------
function abrirModalIdeacion() {
    document.getElementById('modal-ideacion').classList.add('show');
    inicializarDashboardIdeacion();
    autollenarIdeacion(); // Intentar autollenar al abrir
}

// ----------------- Inicialización del Dashboard -----------------
function inicializarDashboardIdeacion() {
    // Cargar tareas guardadas si existen, o empezar con tareas por defecto
    const savedTasks = JSON.parse(localStorage.getItem('ideacion_gantt_tasks'));
    if (savedTasks && savedTasks.length > 0) {
        ganttTasks = savedTasks;
    } else {
        ganttTasks = [
            { id: 1, name: 'Fase 1: Revisión de Literatura', start: new Date(), duration: 14 },
            { id: 2, name: 'Fase 2: Desarrollo Metodológico', start: null, duration: 21 },
            { id: 3, name: 'Fase 3: Análisis de Datos', start: null, duration: 30 },
            { id: 4, name: 'Fase 4: Redacción de Informe', start: null, duration: 14 },
        ];
    }
    crearGanttChart();
    actualizarResumenEjecutivo();
}

// ----------------- Autollenado Inteligente Integral -----------------
function autollenarIdeacion() {
    const form = document.getElementById('form-ideacion');
    const dataObjetivos = JSON.parse(localStorage.getItem('arbolObjetivos'));
    const dataMetodologia = JSON.parse(localStorage.getItem('metodologia'));
    const dataVigilancia = JSON.parse(localStorage.getItem('vigilanciaTecnologica'));

    if (dataObjetivos) {
        form.querySelector('[name="titulo"]').value = dataObjetivos.titulo_obj || '';
        form.querySelector('[name="objetivo"]').value = dataObjetivos.objetivo_central || '';
        const objetivosEsp = dataObjetivos.objetivos_especificos || [];
        form.querySelector('[name="objetivos_especificos"]').value = objetivosEsp.map(o => `- ${o}`).join('\n');
    }
    
    if (dataVigilancia) {
        form.querySelector('[name="linea"]').value = dataVigilancia.foco || '';
    }

    if (dataMetodologia) {
        form.querySelector('[name="fuentes_datos"]').value = dataMetodologia.fuentes_datos || '';
        // Combinamos enfoque y tipo
        const enfoque = form.querySelector('[name="enfoque_vt"]')?.value || '';
        const tipo = form.querySelector('[name="tipo_investigacion"]')?.value || '';
        form.querySelector('[name="enfoque_tipo"]').value = `${enfoque}, ${tipo}`;
    }
    
    console.log("Tabla de Ideación autocompletada.");
    actualizarResumenEjecutivo();
}

// ----------------- Cronograma (Gráfico de Gantt con Chart.js) -----------------
function crearGanttChart() {
    const ctx = document.getElementById('gantt-container');
    ctx.innerHTML = '<canvas id="ganttChartCanvas"></canvas>'; // Limpiar y añadir canvas
    const canvasCtx = document.getElementById('ganttChartCanvas').getContext('2d');

    if (ganttChart) {
        ganttChart.destroy();
    }
    
    // Calcular fechas de inicio secuenciales
    let lastEndDate = new Date();
    ganttTasks.forEach(task => {
        if (!task.start) {
            task.start = new Date(lastEndDate);
        }
        const endDate = new Date(task.start);
        endDate.setDate(endDate.getDate() + task.duration);
        lastEndDate = endDate;
        task.end = endDate;
    });

    ganttChart = new Chart(canvasCtx, {
        type: 'bar',
        data: {
            labels: ganttTasks.map(t => t.name),
            datasets: [{
                label: 'Duración (días)',
                data: ganttTasks.map(t => [new Date(t.start).getTime(), t.end.getTime()]),
                backgroundColor: 'rgba(78, 115, 223, 0.7)',
                borderColor: 'rgba(78, 115, 223, 1)',
                borderWidth: 1,
                borderRadius: 4,
                borderSkipped: false,
            }]
        },
        options: {
            indexAxis: 'y', // Gráfico de barras horizontales
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: {
                    type: 'time',
                    time: { unit: 'day', tooltipFormat: 'DD MMM YYYY' },
                    min: ganttTasks.length > 0 ? new Date(ganttTasks[0].start).getTime() : new Date().getTime(),
                    position: 'top'
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (context) => {
                            const start = new Date(context.raw[0]).toLocaleDateString();
                            const end = new Date(context.raw[1]).toLocaleDateString();
                            return `De ${start} a ${end}`;
                        }
                    }
                }
            }
        }
    });
}

function addGanttTask() {
    const nameInput = document.getElementById('gantt-new-task');
    const durationInput = document.getElementById('gantt-new-duration');
    if (!nameInput.value) return alert("El nombre de la actividad no puede estar vacío.");

    ganttTasks.push({
        id: ganttTasks.length + 1,
        name: nameInput.value,
        start: null, // Se calculará secuencialmente
        duration: parseInt(durationInput.value) || 7
    });
    
    crearGanttChart();
    actualizarResumenEjecutivo();
    nameInput.value = '';
}


// ----------------- Dashboard de Resumen Ejecutivo -----------------
function actualizarResumenEjecutivo() {
    const container = document.getElementById('resumen-ejecutivo-ideacion');
    const form = document.getElementById('form-ideacion');

    const titulo = form.querySelector('[name="titulo"]').value || "Proyecto sin título";
    const objetivo = form.querySelector('[name="objetivo"]').value || "Sin objetivo general definido.";

    let duracionTotal = 0;
    if (ganttTasks.length > 0) {
        const primeraFecha = new Date(ganttTasks[0].start);
        const ultimaFecha = new Date(ganttTasks[ganttTasks.length - 1].end);
        duracionTotal = Math.ceil((ultimaFecha - primeraFecha) / (1000 * 60 * 60 * 24));
    }

    container.innerHTML = `
        <div class="dashboard-item">
            <span class="dashboard-value-text">${titulo.substring(0, 50)}...</span>
            <span class="dashboard-label">Título del Proyecto</span>
        </div>
        <div class="dashboard-item">
            <span class="dashboard-value">${duracionTotal}</span>
            <span class="dashboard-label">Duración Total (días)</span>
        </div>
        <div class="dashboard-item full-width">
            <span class="dashboard-value-text-small">${objetivo.substring(0, 150)}...</span>
            <span class="dashboard-label">Objetivo General</span>
        </div>
    `;
}

// ----------------- Guardado y PDF -----------------
function guardarIdeacion() {
    const form = document.getElementById('form-ideacion');
    if (!form.checkValidity()) return form.reportValidity();
    
    const data = Object.fromEntries(new FormData(form));
    localStorage.setItem('ideacion_final', JSON.stringify(data));
    localStorage.setItem('ideacion_gantt_tasks', JSON.stringify(ganttTasks));

    // Lógica para generar PDF (puedes mantener la tuya o usar esta versión mejorada)
    generarIdeacionPDF(data);
}

async function generarIdeacionPDF(data) {
    alert("Generando PDF del proyecto...");
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });

    // Aquí iría una lógica de maquetación del PDF más detallada, similar a la del Protocolo.
    // Por brevedad, este es un ejemplo simple:
    doc.setFontSize(18);
    doc.text('Propuesta de Proyecto de Investigación', 105, 20, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`Título: ${data.titulo}`, 14, 35);
    doc.text(`Objetivo General: ${data.objetivo}`, 14, 45, { maxWidth: 180 });

    // Añadir el gráfico de Gantt
    if (ganttChart) {
        const ganttCanvas = document.getElementById('ganttChartCanvas');
        const imgData = ganttCanvas.toDataURL('image/png', 1.0);
        doc.addPage();
        doc.text('Cronograma del Proyecto', 105, 20, { align: 'center' });
        doc.addImage(imgData, 'PNG', 14, 30, 180, 100);
    }

    doc.save(`propuesta-${data.titulo.replace(/\s/g, '_')}.pdf`);
}

function guardarProgresoIdeacion() {
    // Tu lógica para guardar los datos de la ecuación de búsqueda
    console.log("Guardando progreso de ideación...");
    
    // Ejemplo de implementación:
    const formData = new FormData(document.getElementById('form-ideacion'));
    const datos = Object.fromEntries(formData.entries());
    localStorage.setItem('ideacion', JSON.stringify(datos));
    
    return true;
}

console.log("✅ main.js cargado - guardarProgresoIdeacion definida:", 
            typeof guardarProgresoIdeacion === 'function');