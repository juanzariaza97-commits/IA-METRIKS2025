/* ========== LÍNEA DE MADUREZ (Versión Profesional: Diagnóstico de Capacidades) ========== */

// --- Variables Globales del Módulo ---
datosMadurez = {
    procesos: [], // { nombre: 'Proceso 1', madurez: 0, aporte: 0 }
};


graficoMadurezAporte = null;
const descripcionesNiveles = [
    "No se ejecuta el proceso.",
    "Ejecución esporádica y reactiva.",
    "Se experimenta con un método definido.",
    "Método definido y aceptado formalmente.",
    "Método formalizado y gestionado.",
    "Método validado y en mejora continua."
];

// ----------------- Abrir  -----------------
function abrirModalMadurez() {
    document.getElementById('modal-madurez').classList.add('show');
    renderizarEscalaMadurez();
    autollenarLineaMadurez();
}

// ----------------- Autollenado Inteligente -----------------
function autollenarLineaMadurez() {
    const dataMapa = JSON.parse(localStorage.getItem('mapaEstrategico'));
    const dataAporte = JSON.parse(localStorage.getItem('aporteEstrategico')); // Asumiendo que Aporte Estratégico guarda aquí

    if (!dataMapa || !dataAporte) {
        alert("Se requiere completar el Mapa Estratégico y el Aporte Estratégico.");
        return;
    }

    datosMadurez.procesos = (dataMapa.acciones || []).map((proceso, index) => {
        const aporteInfo = dataAporte.procesos.find(p => p.nombre === proceso.nombre);
        return {
            nombre: proceso.nombre,
            madurez: 0, // Nivel inicial por defecto
            aporte: aporteInfo ? aporteInfo.puntaje : 0
        };
    });

    renderizarTablaMadurez();
    actualizarAnalisisMadurez();
}

// ----------------- Renderizado de la Interfaz -----------------
function renderizarTablaMadurez() {
    const container = document.getElementById('tabla-madurez-container');
    let tableHTML = '<table class="tabla-madurez"><thead><tr><th>Proceso / Iniciativa</th><th>Nivel de Madurez (0-5)</th></tr></thead><tbody>';
    
    datosMadurez.procesos.forEach((proc, index) => {
        tableHTML += `<tr><td>${proc.nombre}</td><td><select onchange="actualizarNivelMadurez(${index}, this.value)">`;
        for (let i = 0; i <= 5; i++) {
            tableHTML += `<option value="${i}" ${proc.madurez === i ? 'selected' : ''}>${i}</option>`;
        }
        tableHTML += `</select></td></tr>`;
    });

    tableHTML += '</tbody></table>';
    container.innerHTML = tableHTML;
}

function renderizarEscalaMadurez() {
    const container = document.getElementById('escala-madurez-legend');
    container.innerHTML = '<ul>' + descripcionesNiveles.map((desc, i) => `<li><strong>Nivel ${i}:</strong> ${desc}</li>`).join('') + '</ul>';
}

function actualizarNivelMadurez(index, valor) {
    datosMadurez.procesos[index].madurez = parseInt(valor);
    actualizarAnalisisMadurez();
}

// ----------------- Análisis y Visualización -----------------
function actualizarAnalisisMadurez() {
    // 1. Actualizar el gráfico combinado
    actualizarGraficoCombinado();
    // 2. Generar el plan de mejora
    generarPlanMejora();
}

function actualizarGraficoCombinado() {
    const ctx = document.getElementById('grafico-madurez-aporte').getContext('2d');
    if (graficoMadurezAporte) graficoMadurezAporte.destroy();
    
    const datosParaGrafico = datosMadurez.procesos.map(p => ({
        x: p.madurez, // Eje X: Madurez
        y: p.aporte,  // Eje Y: Aporte Estratégico
        r: 10,        // Radio de la burbuja
        label: p.nombre
    }));

    graficoMadurezAporte = new Chart(ctx, {
        type: 'bubble',
        data: {
            datasets: [{
                label: 'Procesos',
                data: datosParaGrafico,
                backgroundColor: 'rgba(236, 64, 122, 0.7)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: { title: { display: true, text: 'Nivel de Madurez' }, min: 0, max: 5 },
                y: { title: { display: true, text: 'Puntaje de Aporte Estratégico' } }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (ctx) => `${ctx.raw.label}: (Madurez: ${ctx.raw.x}, Aporte: ${ctx.raw.y})`
                    }
                }
            }
        }
    });
}

function generarPlanMejora() {
    const container = document.getElementById('plan-mejora-container');
    let html = '<ul>';
    
    const procesosPrioritarios = datosMadurez.procesos
        .filter(p => p.madurez < 3 && p.aporte > (Math.max(...datosMadurez.procesos.map(pr => pr.aporte)) / 2))
        .sort((a, b) => b.aporte - a.aporte);
        
    if (procesosPrioritarios.length > 0) {
        html += `<li><strong>Foco Principal:</strong> Los siguientes procesos tienen un alto aporte estratégico pero una baja madurez. Son candidatos ideales para programas de mejora y capacitación:</li>\r\n                 <ul class="sub-lista">${procesosPrioritarios.map(p => `<li>${p.nombre}</li>`).join('')}</ul>`;
    } else {
         html += `<li><strong>Diagnóstico Positivo:</strong> Los procesos con mayor aporte estratégico ya presentan un nivel de madurez adecuado. Se recomienda mantener los esfuerzos.</li>`;
    }

    const procesosOptimos = datosMadurez.procesos.filter(p => p.madurez >= 4);
    if (procesosOptimos.length > 0) {
        html += `<li><strong>Fortalezas a Replicar:</strong> Los procesos ${procesosOptimos.map(p => `"${p.nombre}"`).join(', ')} son fortalezas. Analizar sus buenas prácticas para replicarlas en otras áreas.</li>`;
    }

    html += '</ul>';
    container.innerHTML = html;
}

// ----------------- Exportación a PDF -----------------
async function exportarMadurezPDF() {
    alert("Generando PDF... por favor espere.");
    // Lógica para capturar el modal completo
    const { jsPDF } = window.jspdf;
    const modalBody = document.querySelector('#modal-madurez .modal-body-columns');
    const canvas = await html2canvas(modalBody, { scale: 1.5 });
    const imgData = canvas.toDataURL('image/png');
    
    const pdf = new jsPDF('l', 'mm', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
    
    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
    pdf.save('diagnostico-de-capacidades.pdf');
}

function guardarProgresoMadurez() {
    console.log("Guardando progreso de madurez...");
    // Los datos de este modal se guardan en la variable `datosMadurez`
    localStorage.setItem('datosMadurez', JSON.stringify(datosMadurez));
    console.log("Datos de Línea de Madurez guardados.");
    return true;
}

function CalificacionFinal() {
    guardarProgresoMadurez();
    cerrarModal();
    abrirModal('modal-calificacion-final');
}

// Exponer funciones al scope global para que data-action funcione
window.autollenarLineaMadurez = autollenarLineaMadurez;
window.exportarMadurezPDF = exportarMadurezPDF;
window.CalificacionFinal = CalificacionFinal;

console.log("✅ madurez.js cargado y funciones expuestas.");