/* ========== VIGILANCIA TECNOLÓGICA (Versión Profesional) ========== */

let graficoFuentes = null;

// Abrir 
function abrirModalVigilancia() {
    document.getElementById('modal-vigilancia-tecnologica').classList.add('show');
    inicializarDashboardVigilancia();
    autollenarVigilancia(); // Intentar autollenar al abrir
}


// ----------------- INICIALIZACIÓN DEL DASHBOARD -----------------
function inicializarDashboardVigilancia() {
    // Listeners para los checkboxes de fuentes para actualizar el gráfico
    document.querySelectorAll('#fuentes-vigilancia-grid input[type="checkbox"]').forEach(cb => {
        cb.addEventListener('change', actualizarGraficoFuentes);
    });
    // Crear el gráfico
    crearGraficoFuentes();
}

// ----------------- AUTOLLENADO INTELIGENTE -----------------
function autollenarVigilancia() {
    const form = document.getElementById('form-vigilancia');

    // --- Recuperar datos guardados ---
    const dataObjetivos   = JSON.parse(localStorage.getItem('arbolObjetivos'));
    const dataEcuacion    = JSON.parse(localStorage.getItem('ecuacionSuper'));
    const dataTendencias  = JSON.parse(localStorage.getItem('tendencias'));

    // --- Rellenar desde Árbol de Objetivos ---
    if (dataObjetivos) {
        if (!form.querySelector('[name="objetivo"]').value) {
            form.querySelector('[name="objetivo"]').value = dataObjetivos.objetivo_central || '';
        }
        if (!form.querySelector('[name="foco"]').value) {
            form.querySelector('[name="foco"]').value = dataObjetivos.titulo_obj || '';
        }
    }

    // --- Rellenar desde Ecuaciones de Búsqueda ---
    if (dataEcuacion && dataEcuacion.keywords && dataEcuacion.keywords.length > 0) {
        const primerGrupo = dataEcuacion.keywords[0];
        const terminos = [primerGrupo.term, ...primerGrupo.syns.split(', suitors')]
            .map(s => s.trim())
            .filter(Boolean);

        if (!form.querySelector('[name="clave1_es"]').value) {
            form.querySelector('[name="clave1_es"]').value =
                terminos.slice(0, Math.ceil(terminos.length / 2)).join(', ');
        }
        if (!form.querySelector('[name="clave1_en"]').value) {
            form.querySelector('[name="clave1_en"]').value =
                terminos.slice(Math.ceil(terminos.length / 2)).join(', ');
        }
    }

    // --- Rellenar desde Tendencias y Prospectivas ---
    if (dataTendencias) {
        if (!form.querySelector('[name="objetivo"]').value) {
            form.querySelector('[name="objetivo"]').value = dataTendencias.objetivo || '';
        }
        if (!form.querySelector('[name="foco"]').value) {
            form.querySelector('[name="foco"]').value = dataTendencias.foco || '';
        }
        if (!form.querySelector('[name="clave1_es"]').value && dataTendencias.keywords_es) {
            form.querySelector('[name="clave1_es"]').value = dataTendencias.keywords_es.join(', ');
        }
        if (!form.querySelector('[name="clave1_en"]').value && dataTendencias.keywords_en) {
            form.querySelector('[name="clave1_en"]').value = dataTendencias.keywords_en.join(', ');
        }
    }

    console.log("✅ Vigilancia Tecnológica autocompletada desde objetivos, ecuaciones y tendencias.");
}


// ----------------- BÚSQUEDA EN VIVO -----------------
async function ejecutarLiveSearch() {
    const input = document.getElementById('live-search-input');
    const resultsContainer = document.getElementById('live-search-results');
    const query = input.value.trim();

    if (!query) {
        alert("Por favor, ingrese un término para probar.");
        return;
    }

    resultsContainer.innerHTML = '<div class="spinner"></div><p>Buscando...</p>';
    const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=3&select=title,doi`;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const data = await response.json();

        if (data.results && data.results.length > 0) {
            let html = '<ul>';
            data.results.forEach(item => {
                html += `<li><a href="${item.doi}" target="_blank">${item.title}</a></li>`;
            });
            html += '</ul>';
            resultsContainer.innerHTML = html;
        } else {
            resultsContainer.innerHTML = '<p>No se encontraron resultados para este término.</p>';
        }
    } catch (error) {
        console.error("Error en Live Search:", error);
        resultsContainer.innerHTML = '<p style="color: red;">Ocurrió un error al buscar.</p>';
    }
}


// ----------------- GRÁFICO DE FUENTES (Chart.js) -----------------
function crearGraficoFuentes() {
    const ctx = document.getElementById('grafico-fuentes-vigilancia').getContext('2d');
    if (graficoFuentes) {
        graficoFuentes.destroy();
    }
    
    const { labels, data } = obtenerDatosGraficoFuentes();
    
    graficoFuentes = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: ['#4e73df', '#1cc88a', '#36b9cc', '#f6c23e', '#e74a3b', '#858796', '#5a5c69', '#fd7e14'],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                }
            }
        }
    });
}

function actualizarGraficoFuentes() {
    if (!graficoFuentes) return;
    const { labels, data } = obtenerDatosGraficoFuentes();
    graficoFuentes.data.labels = labels;
    graficoFuentes.data.datasets[0].data = data;
    graficoFuentes.update();
}

function obtenerDatosGraficoFuentes() {
    const checked = document.querySelectorAll('#fuentes-vigilancia-grid input:checked');
    if (checked.length === 0) {
        return { labels: ['Ninguna fuente seleccionada'], data: [1] };
    }
    const labels = Array.from(checked).map(cb => cb.value);
    // Asignar un valor igual a cada fuente seleccionada para el gráfico
    const data = Array(checked.length).fill(1);
    return { labels, data };
}

// ----------------- FUNCIONES DE BOTONES -----------------

function guardarVigilancia() {
    const form = document.getElementById('form-vigilancia');
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());
    data.fuentes = Array.from(document.querySelectorAll('#fuentes-vigilancia-grid input:checked')).map(cb => cb.value);
    localStorage.setItem('vigilanciaTecnologica', JSON.stringify(data));
    alert('Progreso de Vigilancia Tecnológica guardado con éxito.');
    console.log("Guardando progreso de vigilancia tecnológica...");
}

async function ExportarVigilancia() {
    const form = document.getElementById('form-vigilancia');
    if (!form.checkValidity()) {
        form.reportValidity();
        alert("Por favor, complete los campos obligatorios antes de exportar.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
    const formData = new FormData(form);
    
    const data = Object.fromEntries(formData);
    data.fuentes = Array.from(document.querySelectorAll('#fuentes-vigilancia-grid input:checked')).map(cb => cb.value);

    doc.setFontSize(18);
    doc.setTextColor(79, 27, 155);
    doc.text('FICHA DE VIGILANCIA TECNOLÓGICA', doc.internal.pageSize.getWidth() / 2, 22, { align: 'center' });

    let y = 35;
    const margin = 14;
    const maxWidth = doc.internal.pageSize.getWidth() - margin * 2;

    const addSection = (title) => {
        y += 5;
        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text(title, margin, y);
        y += 8;
        doc.setFontSize(11);
        doc.setFont(undefined, 'normal');
    };

    const addLine = (label, value) => {
        if (!value || value.length === 0) return;
        doc.setFont(undefined, 'bold');
        doc.text(`${label}:`, margin, y);
        doc.setFont(undefined, 'normal');
        const valueLines = doc.splitTextToSize(String(value), maxWidth - 25);
        doc.text(valueLines, margin + 25, y);
        y += (valueLines.length * 5) + 3;
    };

    addSection('Información General');
    addLine('Fecha', data.fecha);
    addLine('Dirigida a', data.dirigida);
    addLine('Vigía', data.vigia);

    addSection('Alcance y Foco');
    addLine('Objetivo', data.objetivo);
    addLine('Foco', data.foco);

    addSection('Estrategia de Búsqueda');
    addLine('Fuentes', data.fuentes.join(', '));
    addLine('Pal. Clave (ES)', data.clave1_es);
    addLine('Pal. Clave (EN)', data.clave1_en);

    if (graficoFuentes && graficoFuentes.canvas) {
        y += 5;
        try {
            const canvasImg = graficoFuentes.canvas.toDataURL("image/png", 1.0);
            doc.addImage(canvasImg, 'PNG', margin, y, 80, 80);
            y += 90;
        } catch(e) {
            console.error("Error adding chart to PDF", e);
        }
    }
    
    doc.save(`vigilancia-tecnologica-${new Date().toISOString().split('T')[0]}.pdf`);
}

function irProduccionCientifica() {
    guardarVigilancia();
    cerrarModal();
    abrirModal('modal-produccion-cientifica');
}

window.guardarVigilancia = guardarVigilancia;
window.ExportarVigilancia = ExportarVigilancia;
window.irProduccionCientifica = irProduccionCientifica;