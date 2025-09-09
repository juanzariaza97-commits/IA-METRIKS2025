/* ========== ENTIDADES (Versión Profesional: Inteligencia Competitiva) ========== */

// --- Variables Globales del Módulo ---
let datosEntidades = {
    instituciones: [],
    autores: []
};
graficoInstituciones = null; // Asignamos un valor inicial en lugar de redeclarar
graficoAutores = null;     // Asignamos un valor inicial en lugar de redeclarar


// ----------------- Abrir /  -----------------
function abrirModalEntidades() {
    document.getElementById('modal-entidades').classList.add('show');
    autollenarEntidades();
}



// ----------------- Autollenado Inteligente -----------------
function autollenarEntidades() {
    const dataEcuacion = localStorage.getItem('ecuacionSuper');
    if (dataEcuacion) {
        const ecuacion = JSON.parse(dataEcuacion);
        const keywordsPart = (ecuacion.keywords || [])
            .map(k => `(${k.term} OR ${k.syns})`.replace(/ OR  \)/,')'))
            .join(' AND ');
        const exclusionsPart = ecuacion.exclusions ? ` NOT (${ecuacion.exclusions})` : '';
        document.getElementById('entidad-query').value = `${keywordsPart}${exclusionsPart}`;
    }
}


// ----------------- Lógica Principal de Análisis -----------------
async function ejecutarAnalisisEntidades() {
    const query = document.getElementById('entidad-query').value.trim();
    if (!query) {
        alert("Por favor, ingrese una consulta.");
        return;
    }

    document.getElementById('entidades-loading').style.display = 'block';
    
    // Usaremos OpenAlex, que agrupa por institución y por autor en una sola llamada
    const url = `https://api.openalex.org/works?filter=default.search:${encodeURIComponent(query)}&group_by=authorships.institutions.lineage&group_by=author.id`;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Error en la API: ${response.statusText}`);
        const data = await response.json();
        
        procesarResultadosEntidades(data.group_by);
        
        renderizarGraficoInstituciones();
        renderizarGraficoAutores();
        renderizarTablaEntidades();

    } catch (error) {
        console.error("Error al analizar entidades:", error);
        alert("Ocurrió un error al consultar la API de OpenAlex.");
    } finally {
        document.getElementById('entidades-loading').style.display = 'none';
    }
}

function procesarResultadosEntidades(grupos) {
    const grupoInstituciones = grupos.find(g => g.key === "authorships.institutions.lineage");
    const grupoAutores = grupos.find(g => g.key === "author.id");
    
    // Procesar Instituciones (Top 10)
    datosEntidades.instituciones = (grupoInstituciones?.results || [])
        .slice(0, 10)
        .map(item => ({
            nombre: item.key_display_name,
            trabajos: item.count
        }));
        
    // Procesar Autores (Top 10)
    datosEntidades.autores = (grupoAutores?.results || [])
        .slice(0, 10)
        .map(item => ({
            nombre: item.key_display_name,
            trabajos: item.count
        }));
}


// ----------------- Renderizado de Componentes -----------------
function renderizarGraficoInstituciones() {
    const ctx = document.getElementById('grafico-instituciones').getContext('2d');
    if (graficoInstituciones) graficoInstituciones.destroy();
    
    const datos = datosEntidades.instituciones.sort((a,b) => a.trabajos - b.trabajos);

    graficoInstituciones = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: datos.map(i => i.nombre),
            datasets: [{
                label: 'Trabajos Publicados',
                data: datos.map(i => i.trabajos),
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

function renderizarGraficoAutores() {
    const ctx = document.getElementById('grafico-autores').getContext('2d');
    if (graficoAutores) graficoAutores.destroy();
    
    const datos = datosEntidades.autores.sort((a,b) => a.trabajos - b.trabajos);

    graficoAutores = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: datos.map(a => a.nombre),
            datasets: [{
                label: 'Trabajos Publicados',
                data: datos.map(a => a.trabajos),
                backgroundColor: 'rgba(28, 200, 138, 0.8)'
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

function renderizarTablaEntidades() {
    const container = document.getElementById('entidades-table-container');
    const { instituciones } = datosEntidades;

    if (instituciones.length === 0) {
        container.innerHTML = '<p>No se encontraron datos institucionales.</p>';
        return;
    }

    let tableHTML = '<table class="tabla-entidades"><thead><tr><th>Institución</th><th>Trabajos</th></tr></thead><tbody>';
    instituciones.sort((a, b) => b.trabajos - a.trabajos).forEach(inst => {
        tableHTML += `<tr><td>${inst.nombre}</td><td>${inst.trabajos}</td></tr>`;
    });
    tableHTML += '</tbody></table>';
    container.innerHTML = tableHTML;
}


// ----------------- Exportación a CSV -----------------
function exportarEntidadesCSV() {
    const { instituciones, autores } = datosEntidades;
    if (instituciones.length === 0 && autores.length === 0) {
        alert("No hay datos para exportar.");
        return;
    }
    
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Tipo,Nombre,Trabajos\n";
    
    instituciones.forEach(i => {
        csvContent += `Institución,"${i.nombre}",${i.trabajos}\n`;
    });
    autores.forEach(a => {
        csvContent += `Autor,"${a.nombre}",${a.trabajos}\n`;
    });
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "analisis_entidades.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function guardarProgresoEntidades() {
    // Tu lógica para guardar los datos de las entidades
    console.log("Guardando progreso de las entidades...");

    // Ejemplo de implementación:
    const formData = new FormData(document.getElementById('form-ideacion'));
    const datos = Object.fromEntries(formData.entries());
    localStorage.setItem('entidades', JSON.stringify(datos));

    return true;
}

console.log("✅ main.js cargado - guardarProgresoEntidades definida:", 
            typeof guardarProgresoEntidades === 'function');