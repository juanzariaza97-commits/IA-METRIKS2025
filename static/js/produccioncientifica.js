/* ========== PRODUCCIÓN CIENTÍFICA (Versión Profesional: Radar de Campo) ========== */

let graficoProduccion = null;

// ----------------- Abrir -----------------
function abrirModalProduccion() {
    document.getElementById('modal-produccion').classList.add('show');
    autollenarProduccion();
}


// ----------------- Autollenado Inteligente -----------------
function autollenarProduccion() {
    const dataEcuacion = localStorage.getItem('ecuacionSuper');
    if (dataEcuacion) {
        const ecuacion = JSON.parse(dataEcuacion);
        // Reconstruir la ecuación para el campo de texto
        const keywordsPart = (ecuacion.keywords || [])
            .map(k => `(${k.term} OR ${k.syns})`.replace(/ OR  \)/,')'))
            .join(' AND ');
        const exclusionsPart = ecuacion.exclusions ? ` NOT (${ecuacion.exclusions})` : '';
        document.getElementById('produccion-query').value = `${keywordsPart}${exclusionsPart}`;
    }
}

// ----------------- Lógica Principal de Análisis -----------------
async function analizarProduccion() {
    const query = document.getElementById('produccion-query').value.trim();
    const yearFrom = parseInt(document.getElementById('produccion-year-from').value);
    const yearTo = parseInt(document.getElementById('produccion-year-to').value);

    if (!query || !yearFrom || !yearTo || yearFrom > yearTo) {
        alert("Por favor, ingrese una consulta y un rango de años válido.");
        return;
    }

    document.getElementById('produccion-loading').style.display = 'block';
    
    // Fuentes a consultar. OpenAlex es excelente para esto por su capacidad de agrupar.
    const fuentes = {
        'OpenAlex': `https://api.openalex.org/works?filter=publication_year:${yearFrom}-${yearTo},default.search:${encodeURIComponent(query)}&group_by=publication_year`,
        'Crossref': `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(query)}&filter=from-pub-date:${yearFrom},until-pub-date:${yearTo}&facet=published:*`
    };

    try {
        const promesas = Object.entries(fuentes).map(([nombre, url]) => 
            fetch(url).then(res => res.json()).then(data => ({ nombre, data }))
        );

        const resultados = await Promise.all(promesas);
        const datosProcesados = procesarResultadosProduccion(resultados, yearFrom, yearTo);

        renderizarTablaProduccion(datosProcesados);
        renderizarGraficoProduccion(datosProcesados);
        renderizarMetricasProduccion(datosProcesados);

    } catch (error) {
        console.error("Error al analizar producción:", error);
        alert("Ocurrió un error al consultar las APIs.");
    } finally {
        document.getElementById('produccion-loading').style.display = 'none';
    }
}

function procesarResultadosProduccion(resultados, yearFrom, yearTo) {
    const datosFinales = {
        labels: [],
        datasets: []
    };
    
    for (let i = yearFrom; i <= yearTo; i++) {
        datosFinales.labels.push(i.toString());
    }

    resultados.forEach(res => {
        const dataset = {
            label: res.nombre,
            data: Array(datosFinales.labels.length).fill(0)
        };
        if (res.nombre === 'OpenAlex' && res.data.group_by) {
            res.data.group_by.forEach(group => {
                const yearIndex = datosFinales.labels.indexOf(group.key);
                if (yearIndex > -1) {
                    dataset.data[yearIndex] = group.count;
                }
            });
        } else if (res.nombre === 'Crossref' && res.data.message.facets.published.values) {
             Object.entries(res.data.message.facets.published.values).forEach(([year, count]) => {
                const yearIndex = datosFinales.labels.indexOf(year);
                 if (yearIndex > -1) {
                    dataset.data[yearIndex] = count;
                }
            });
        }
        datosFinales.datasets.push(dataset);
    });

    // Añadir un dataset de "Total"
    const totalData = Array(datosFinales.labels.length).fill(0);
    datosFinales.datasets.forEach(ds => {
        ds.data.forEach((val, i) => totalData[i] += val);
    });
    datosFinales.datasets.push({ label: 'Total', data: totalData, type: 'line', borderColor: '#e74a3b', borderWidth: 3 });

    return datosFinales;
}


// ----------------- Renderizado de Componentes -----------------
function renderizarTablaProduccion(datos) {
    const container = document.getElementById('produccion-table-container');
    let tableHTML = '<table class="tabla-produccion"><thead><tr><th>Año</th>';
    datos.datasets.forEach(ds => tableHTML += `<th>${ds.label}</th>`);
    tableHTML += '</tr></thead><tbody>';

    datos.labels.forEach((label, i) => {
        tableHTML += `<tr><td>${label}</td>`;
        datos.datasets.forEach(ds => tableHTML += `<td>${ds.data[i]}</td>`);
        tableHTML += '</tr>';
    });
    tableHTML += '</tbody></table>';
    container.innerHTML = tableHTML;
}

function renderizarGraficoProduccion(datos) {
    const ctx = document.getElementById('grafico-produccion-tendencia').getContext('2d');
    if (graficoProduccion) graficoProduccion.destroy();

    const colores = ['#4e73df', '#1cc88a', '#36b9cc'];
    const datasetsParaGrafico = datos.datasets.map((ds, i) => ({
        ...ds,
        borderColor: ds.label === 'Total' ? ds.borderColor : colores[i % colores.length],
        backgroundColor: ds.label === 'Total' ? 'transparent' : `${colores[i % colores.length]}33`,
        type: ds.type || 'bar',
        tension: 0.1
    }));
    
    graficoProduccion = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: datos.labels,
            datasets: datasetsParaGrafico
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: { y: { beginAtZero: true } }
        }
    });
}

function renderizarMetricasProduccion(datos) {
    const container = document.getElementById('produccion-metricas-container');
    const totalDataset = datos.datasets.find(ds => ds.label === 'Total').data;
    const totalGeneral = totalDataset.reduce((a, b) => a + b, 0);
    const primerAnio = totalDataset[0];
    const ultimoAnio = totalDataset[totalDataset.length - 1];
    const crecimiento = primerAnio > 0 ? ((ultimoAnio - primerAnio) / primerAnio) * 100 : 0;
    
    container.innerHTML = `
        <div class="metrica-item">
            <span class="metrica-valor">${totalGeneral.toLocaleString()}</span>
            <span class="metrica-label">Total de Publicaciones</span>
        </div>
        <div class="metrica-item">
            <span class="metrica-valor" style="color: ${crecimiento >= 0 ? '#1cc88a' : '#e74a3b'};">
                ${crecimiento.toFixed(1)}%
            </span>
            <span class="metrica-label">Crecimiento en el Periodo</span>
        </div>
    `;
}

// ----------------- FUNCIONES DE BOTONES -----------------

function guardarProduccion() {
    const data = {
        query: document.getElementById('produccion-query').value,
        yearFrom: document.getElementById('produccion-year-from').value,
        yearTo: document.getElementById('produccion-year-to').value,
        results: graficoProduccion ? graficoProduccion.data : null
    };
    localStorage.setItem('produccionCientifica', JSON.stringify(data));
    alert('Progreso de Producción Científica guardado con éxito.');
    console.log("Guardando progreso de producción científica...");
}

async function exportarProduccionPDF() {
    const modalBody = document.querySelector('#modal-produccion .modal-body');
    if (!modalBody) {
        alert("Error: No se encontró el contenido del modal para exportar.");
        return;
    }
    if (typeof window.jspdf === 'undefined' || typeof html2canvas === 'undefined') {
        alert('No se pueden generar PDFs. Faltan las librerías jsPDF o html2canvas.');
        return;
    }

    const spinner = document.createElement('div');
    spinner.className = 'arbol-notification info';
    spinner.textContent = 'Generando PDF, por favor espere...';
    document.body.appendChild(spinner);

    try {
        const { jsPDF } = window.jspdf;
        const canvas = await html2canvas(modalBody, { scale: 2, useCORS: true, backgroundColor: '#FFFFFF' });
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF({ orientation: 'l', unit: 'px', format: 'a4' });
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        const canvasWidth = canvas.width;
        const canvasHeight = canvas.height;
        const ratio = Math.min(pdfWidth / canvasWidth, pdfHeight / canvasHeight);
        const scaledWidth = canvasWidth * ratio;
        const scaledHeight = canvasHeight * ratio;
        
        pdf.addImage(imgData, 'PNG', 0, 0, scaledWidth, scaledHeight);
        pdf.save('produccion-cientifica.pdf');
    } catch (error) {
        console.error("Error al generar el PDF de producción científica:", error);
        alert("Ocurrió un error al generar el PDF.");
    } finally {
        spinner.remove();
    }
}

function ToS() {
    guardarProduccion();
    cerrarModal();
    abrirModalToS();
}

window.exportarProduccionPDF = exportarProduccionPDF;
window.guardarProduccion = guardarProduccion;
window.ToS = ToS;