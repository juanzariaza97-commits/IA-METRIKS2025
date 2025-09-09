/* ========== JOURNAL ANALYSIS (Versión Profesional: Inteligencia Editorial) ========== */

let datosJournal = {
    revistas: [],
    paises: []
};
graficoJournals= null; // Asignamos un valor inicial en lugar de redeclarar
graficoPaisesJournal=null;
journalData = [];

// ----------------- Abrir  -----------------
function abrirModalJournal() {
    document.getElementById('modal-journal').classList.add('show');
    autollenarJournal();
}



// ----------------- Autollenado Inteligente -----------------
function autollenarJournal() {
    const dataEcuacion = localStorage.getItem('ecuacionSuper');
    if (dataEcuacion) {
        const ecuacion = JSON.parse(dataEcuacion);
        const keywordsPart = (ecuacion.keywords || [])
            .map(k => `(${k.term} OR ${k.syns})`.replace(/ OR  \)/,')'))
            .join(' AND ');
        const exclusionsPart = ecuacion.exclusions ? ` NOT (${ecuacion.exclusions})` : '';
        document.getElementById('journal-query').value = `${keywordsPart}${exclusionsPart}`;
    }
}


// ----------------- Lógica Principal de Análisis -----------------
async function analizarJournals() {
    const query = document.getElementById('journal-query').value.trim();
    if (!query) {
        alert("Por favor, ingrese una consulta.");
        return;
    }

    document.getElementById('journal-loading').style.display = 'block';
    
    // Usaremos OpenAlex por su capacidad de agrupar por fuente y país.
    const url = `https://api.openalex.org/works?filter=default.search:${encodeURIComponent(query)}&group_by=primary_location.source.id&group_by=authorships.countries`;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Error en la API: ${response.statusText}`);
        const data = await response.json();
        
        // Ahora, el paso clave: procesar y enriquecer los datos.
        await procesarResultadosJournal(data.group_by);
        
        renderizarTablaJournal();
        renderizarGraficoJournals();
        renderizarGraficoPaises();

    } catch (error) {
        console.error("Error al analizar Journals:", error);
        alert("Ocurrió un error al consultar la API de OpenAlex.");
    } finally {
        document.getElementById('journal-loading').style.display = 'none';
    }
}

async function procesarResultadosJournal(grupos) {
    const grupoRevistas = grupos.find(g => g.key === "primary_location.source.id");
    const grupoPaises = grupos.find(g => g.key === "authorships.countries");

    // Procesar Revistas y enriquecerlas
    const revistasPromesas = (grupoRevistas?.results || []).map(async (item) => {
        const nombre = item.key_display_name;
        const metricas = await obtenerMetricasJournal(nombre); // Función que busca en Scimago
        return {
            nombre: nombre,
            trabajos: item.count,
            sjr: metricas.sjr || 'N/A',
            h_index: metricas.h_index || 'N/A',
            quartil: metricas.quartil || 'N/A'
        };
    });
    
    datosJournal.revistas = await Promise.all(revistasPromesas);
    
    // Procesar Países
    datosJournal.paises = (grupoPaises?.results || []).map(item => ({
        nombre: item.key_display_name,
        trabajos: item.count
    }));
}

// Función de apoyo para buscar en la base de datos de Scimago (requiere que esté cargada)
async function obtenerMetricasJournal(nombreRevista) {
    // Esta función asume que ya tienes una variable global `scimago_df`
    // cargada por tu backend (o podrías cargar un JSON en el frontend).
    // Por ahora, simularemos la búsqueda.
    // En la integración final, esto llamaría a la función que ya creamos en el backend.
    
    // Simulación:
    const simulaciones = {
        "sustainability": { sjr: 1.2, h_index: 150, quartil: 'Q1' },
        "journal of cleaner production": { sjr: 2.5, h_index: 250, quartil: 'Q1' }
    };
    return simulaciones[nombreRevista.toLowerCase()] || {};
}


// ----------------- Renderizado de Componentes -----------------
function renderizarTablaJournal() {
    const container = document.getElementById('journal-table-container');
    const { revistas } = datosJournal;
    
    if (revistas.length === 0) {
        container.innerHTML = '<p>No se encontraron resultados.</p>';
        return;
    }

    // Ordenar por Quartil (Q1 primero) y luego por SJR
    revistas.sort((a, b) => {
        const qA = a.quartil || 'Q5';
        const qB = b.quartil || 'Q5';
        if (qA < qB) return -1;
        if (qA > qB) return 1;
        return (b.sjr || 0) - (a.sjr || 0);
    });

    let tableHTML = '<table class="tabla-journal"><thead><tr><th>Revista</th><th>Artículos</th><th>Quartil</th><th>SJR</th></tr></thead><tbody>';
    revistas.slice(0, 15).forEach(r => {
        tableHTML += `<tr>
            <td title="${r.nombre}">${r.nombre}</td>
            <td>${r.trabajos}</td>
            <td class="quartil-${(r.quartil || 'na').toLowerCase()}">${r.quartil}</td>
            <td>${r.sjr}</td>
        </tr>`;
    });
    tableHTML += '</tbody></table>';
    container.innerHTML = tableHTML;
}

function renderizarGraficoJournals() {
    const ctx = document.getElementById('grafico-journals').getContext('2d');
    if (graficoJournals) graficoJournals.destroy();
    
    const datos = datosJournal.revistas.slice(0, 10).reverse(); // Invertir para que el mejor quede arriba

    graficoJournals = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: datos.map(r => r.nombre),
            datasets: [{
                label: 'Número de Artículos',
                data: datos.map(r => r.trabajos),
                backgroundColor: 'rgba(78, 115, 223, 0.8)'
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } }
        }
    });
}

function renderizarGraficoPaises() {
    const ctx = document.getElementById('grafico-paises-journal').getContext('2d');
    if (graficoPaisesJournal) graficoPaisesJournal.destroy();
    
    const datos = datosJournal.paises.sort((a,b) => b.trabajos - a.trabajos).slice(0, 10);
    
    graficoPaisesJournal = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: datos.map(p => p.nombre),
            datasets: [{
                data: datos.map(p => p.trabajos),
                backgroundColor: ['#4e73df', '#1cc88a', '#36b9cc', '#f6c23e', '#e74a3b', '#858796', '#fd7e14', '#6610f2', '#e83e8c', '#20c997']
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false
        }
    });
}


// ----------------- Exportación a CSV -----------------
function exportarJournalCSV() {
    const { revistas } = datosJournal;
    if (revistas.length === 0) {
        alert("No hay datos para exportar.");
        return;
    }
    
    let csvContent = "Revista,Articulos,Quartil,SJR,H-Index\n";
    revistas.forEach(r => {
        csvContent += `"${r.nombre}",${r.trabajos},${r.quartil || ''},${r.sjr || ''},${r.h_index || ''}\n`;
    });
    
    const encodedUri = encodeURI("data:text/csv;charset=utf-8," + csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "analisis_journals.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function guardarProgresoJournal() {
    // Tu lógica para guardar los datos de la tabulación
    console.log("Guardando progreso de la Journal...");

    // Ejemplo de implementación:
    const formData = new FormData(document.getElementById('form-acciones'));
    const datos = Object.fromEntries(formData.entries());
    localStorage.setItem('journal', JSON.stringify(datos));

    return true;
}

console.log("✅ main.js cargado - guardarProgresoJournal definida:", 
            typeof guardarProgresoJournal === 'function');