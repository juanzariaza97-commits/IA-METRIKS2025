/* ========== APORTE (Versión Profesional: Matriz de Decisión) ========== */

// --- Variables Globales del Módulo ---
let datosMatrizAporte = {
    procesos: [], // { nombre: 'Proceso 1', puntaje: 0 }
    objetivos: [], // 'Objetivo A'
    calificaciones: {} // 'proceso_0-objetivo_1': 1
};
graficoAporteRanking = null;
chartAporte = null;

// ----------------- Abrir -----------------
function abrirModalAporte() {
    document.getElementById('modal-aporte').classList.add('show');
    const savedData = JSON.parse(localStorage.getItem('aporte_data'));
    if (savedData) {
        datosMatrizAporte = savedData;
        renderizarMatrizAporte();
        actualizarAnalisisAporte();
    } else {
        autollenarMatrizAporte();
    }
}

// ----------------- Autollenado Inteligente -----------------
function autollenarMatrizAporte() {
    const dataPonderacion = JSON.parse(localStorage.getItem('ponderacionObjetivos'));
    const dataMapa = JSON.parse(localStorage.getItem('mapaEstrategico'));

    if (!dataPonderacion || !dataMapa) {
        alert("Se requiere completar la Ponderación de Objetivos y el Mapa Estratégico.");
        return;
    }

    datosMatrizAporte.procesos = (dataMapa.acciones || []).map(p => ({ nombre: p.nombre, puntaje: 0 }));
    datosMatrizAporte.objetivos = (dataPonderacion.objetivos || []).map(o => o.nombre);
    datosMatrizAporte.calificaciones = {}; // Resetear calificaciones
    
    renderizarMatrizAporte();
    actualizarAnalisisAporte();
}


// ----------------- Renderizado de la Matriz y UI -----------------
function renderizarMatrizAporte() {
    const container = document.getElementById('matriz-aporte-container');
    const { procesos, objetivos } = datosMatrizAporte;

    if (procesos.length === 0 || objetivos.length === 0) {
        container.innerHTML = '<p class="aporte-placeholder">No hay suficientes datos para generar la matriz.</p>';
        return;
    }
    
    // Construir la tabla
    let tableHTML = '<table class="matriz-aporte"><thead><tr><th>Proceso / Objetivo</th>';
    objetivos.forEach((obj, j) => tableHTML += `<th title="${obj}">Obj ${j+1}</th>`);
    tableHTML += '<th>PUNTAJE</th></tr></thead><tbody>';

    procesos.forEach((proc, i) => {
        tableHTML += `<tr><td>${proc.nombre}</td>`;
        objetivos.forEach((obj, j) => {
            const key = `p${i}-o${j}`;
            const valor = datosMatrizAporte.calificaciones[key] || 0;
            tableHTML += `<td><input type="number" min="0" max="2" value="${valor}" onchange="actualizarCalificacionAporte(${i}, ${j}, this.value)"></td>`;
        });
        tableHTML += `<td id="puntaje-proceso-${i}" class="puntaje-final">${proc.puntaje}</td></tr>`;
    });

    tableHTML += '</tbody></table>';
    container.innerHTML = tableHTML;
}

function actualizarCalificacionAporte(procIndex, objIndex, valor) {
    const valorNum = parseInt(valor);
    if (isNaN(valorNum) || valorNum < 0 || valorNum > 2) {
        alert("Por favor ingrese un valor válido (0, 1, o 2).");
        // Revertir al valor anterior
        const key = `p${procIndex}-o${objIndex}`;
        event.target.value = datosMatrizAporte.calificaciones[key] || 0;
        return;
    }
    const key = `p${procIndex}-o${objIndex}`;
    datosMatrizAporte.calificaciones[key] = valorNum;
    actualizarAnalisisAporte();
}


// ----------------- Análisis y Visualización de Resultados -----------------
function actualizarAnalisisAporte() {
    // 1. Calcular puntajes
    datosMatrizAporte.procesos.forEach((proc, i) => {
        let puntaje = 0;
        datosMatrizAporte.objetivos.forEach((obj, j) => {
            const key = `p${i}-o${j}`;
            puntaje += datosMatrizAporte.calificaciones[key] || 0;
        });
        proc.puntaje = puntaje;
        // Actualizar puntaje en la tabla
        const puntajeCell = document.getElementById(`puntaje-proceso-${i}`);
        if (puntajeCell) puntajeCell.textContent = puntaje;
    });

    // 2. Actualizar el gráfico de ranking
    actualizarGraficoRanking();

    // 3. Generar conclusiones automáticas
    generarConclusionesAporte();
}

function actualizarGraficoRanking() {
    const ctx = document.getElementById('grafico-aporte-ranking').getContext('2d');
    if (graficoAporteRanking) graficoAporteRanking.destroy();

    const procesosOrdenados = [...datosMatrizAporte.procesos].sort((a, b) => b.puntaje - a.puntaje);
    
    graficoAporteRanking = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: procesosOrdenados.map(p => p.nombre),
            datasets: [{
                label: 'Puntaje de Aporte Estratégico',
                data: procesosOrdenados.map(p => p.puntaje),
                backgroundColor: 'rgba(79, 27, 155, 0.7)',
                borderColor: 'rgba(79, 27, 155, 1)',
                borderWidth: 1
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            scales: { x: { beginAtZero: true } },
            plugins: { legend: { display: false } }
        }
    });
}

function generarConclusionesAporte() {
    const container = document.getElementById('conclusion-aporte-container');
    const procesosOrdenados = [...datosMatrizAporte.procesos].sort((a, b) => b.puntaje - a.puntaje);
    
    if (procesosOrdenados.length === 0 || procesosOrdenados[0].puntaje === 0) {
        container.innerHTML = '<p class="aporte-placeholder">Complete la matriz para ver las conclusiones.</p>';
        return;
    }

    const procesoClave = procesosOrdenados[0];
    const procesoMenosRelevante = procesosOrdenados[procesosOrdenados.length - 1];

    container.innerHTML = `
        <ul>
            <li>El proceso con mayor aporte estratégico es <strong>"${procesoClave.nombre}"</strong> con un puntaje de <strong>${procesoClave.puntaje}</strong>. Este debe ser priorizado.</li>
            <li>El proceso con menor aporte es <strong>"${procesoMenosRelevante.nombre}"</strong> (${procesoMenosRelevante.puntaje} pts). Se podría considerar su reevaluación o despriorización.</li>
            <li>Se recomienda enfocar los recursos en los 2-3 procesos con mayor puntaje para maximizar el impacto en los objetivos estratégicos.</li>
        </ul>
    `;
}


// ----------------- Exportación a PDF -----------------
async function exportarAportePDF() {
    alert("Generando PDF... por favor espere.");
    // Lógica para capturar el modal completo y exportarlo
    const { jsPDF } = window.jspdf;
    const modalBody = document.querySelector('#modal-aporte .modal-body-columns');
    const canvas = await html2canvas(modalBody, { scale: 1.5 });
    const imgData = canvas.toDataURL('image/png');
    
    const pdf = new jsPDF('l', 'mm', 'a4'); // Apaisado para la matriz
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
    
    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
    pdf.save('analisis-aporte-estrategico.pdf');
}

function guardarAporte() {
    localStorage.setItem('aporte_data', JSON.stringify(datosMatrizAporte));
    alert('Progreso de Aporte Estratégico guardado con éxito.');
}

function LineaMadurez() {
    guardarAporte();
    cerrarModal();
    abrirModalMadurez();
}

window.LineaMadurez = LineaMadurez;
window.guardarAporte = guardarAporte;
window.exportarAportePDF = exportarAportePDF;