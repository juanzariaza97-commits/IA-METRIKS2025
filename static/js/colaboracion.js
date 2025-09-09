/* ========== COLABORACIÓN (Versión Profesional: Redes de Conocimiento) ========== */

// --- Variables Globales del Módulo ---

let datosColaboracion = {
    produccion: [],
    colaboraciones: {}
};

// ----------------- Abrir  -----------------
function abrirModalColaboracion() {
    document.getElementById('modal-colaboracion').classList.add('show');
    inicializarVisualizacionesColaboracion();
    autollenarColaboracion();
}

// ----------------- Autollenado Inteligente -----------------
function autollenarColaboracion() {
    const dataEcuacion = localStorage.getItem('ecuacionSuper');
    if (dataEcuacion) {
        const ecuacion = JSON.parse(dataEcuacion);
        const keywordsPart = (ecuacion.keywords || [])
            .map(k => `(${k.term} OR ${k.syns})`.replace(/ OR  \)/,')'))
            .join(' AND ');
        const exclusionsPart = ecuacion.exclusions ? ` NOT (${ecuacion.exclusions})` : '';
        document.getElementById('colaboracion-query').value = `${keywordsPart}${exclusionsPart}`;
    }
}

// ----------------- Inicialización de Gráficos -----------------
function inicializarVisualizacionesColaboracion() {
    // Mapa de ECharts
    const mapaContainer = document.getElementById('mapa-produccion-container');
    mapaProduccionChart = echarts.init(mapaContainer);
    // Red de vis.js
    const redContainer = document.getElementById('red-colaboracion-container');
    const options = { physics: { stabilization: true }, edges: { smooth: true } };
    redColaboracionNetwork = new vis.Network(redContainer, { nodes: [], edges: [] }, options);
}

// ----------------- Lógica Principal de Análisis -----------------
async function analizarColaboracion() {
    const query = document.getElementById('colaboracion-query').value.trim();
    if (!query) return alert("Por favor, ingrese una consulta.");

    document.getElementById('colaboracion-loading').style.display = 'block';
    
    // Usaremos OpenAlex por su excelente información de afiliaciones y países.
    const url = `https://api.openalex.org/works?filter=default.search:${encodeURIComponent(query)}&per_page=100`;

    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Error en la API: ${response.statusText}`);
        const data = await response.json();
        
        procesarResultadosColaboracion(data.results || []);
        
        renderizarMapaProduccion();
        renderizarRedColaboracion();
        renderizarStatsColaboracion();

    } catch (error) {
        console.error("Error al analizar colaboración:", error);
        alert("Ocurrió un error al consultar la API.");
    } finally {
        document.getElementById('colaboracion-loading').style.display = 'none';
    }
}

function procesarResultadosColaboracion(works) {
    const produccionPorPais = {};
    const colaboraciones = {};

    works.forEach(work => {
        const paises = [...new Set((work.authorships || []).flatMap(a => a.countries))];
        
        // Contar producción por país
        paises.forEach(pais => {
            produccionPorPais[pais] = (produccionPorPais[pais] || 0) + 1;
        });
        
        // Contar colaboraciones (pares de países)
        if (paises.length > 1) {
            for (let i = 0; i < paises.length; i++) {
                for (let j = i + 1; j < paises.length; j++) {
                    const par = [paises[i], paises[j]].sort().join('-');
                    colaboraciones[par] = (colaboraciones[par] || 0) + 1;
                }
            }
        }
    });

    datosColaboracion.produccion = Object.entries(produccionPorPais).map(([nombre, trabajos]) => ({ nombre, trabajos }));
    datosColaboracion.colaboraciones = colaboraciones;
}


// ----------------- Renderizado de Componentes -----------------
function renderizarMapaProduccion() {
    fetch('https://cdn.jsdelivr.net/npm/echarts/map/json/world.json')
        .then(res => res.json())
        .then(worldJson => {
            echarts.registerMap('world', worldJson);
            const mapData = datosColaboracion.produccion.map(p => ({ name: p.nombre, value: p.trabajos }));
            const maxProduccion = Math.max(...mapData.map(p => p.value), 1);

            mapaProduccionChart.setOption({
                tooltip: { trigger: 'item', formatter: '{b}: {c} publicaciones' },
                visualMap: { min: 0, max: maxProduccion, inRange: { color: ['#e0f3f8', '#08519c'] }, text: ['Alto', 'Bajo'], calculable: true },
                series: [{ type: 'map', map: 'world', data: mapData, roam: true }]
            });
        });
}

function renderizarRedColaboracion() {
    const nodes = new vis.DataSet(datosColaboracion.produccion.map(p => ({
        id: p.nombre,
        label: p.nombre,
        value: p.trabajos, // El tamaño del nodo representa la producción
        title: `${p.trabajos} publicaciones`
    })));

    const edges = new vis.DataSet(Object.entries(datosColaboracion.colaboraciones).map(([par, count]) => {
        const [from, to] = par.split('-');
        return {
            from, to,
            value: count, // El grosor de la línea representa la intensidad de la colaboración
            title: `${count} colaboraciones`
        };
    }));

    redColaboracionNetwork.setData({ nodes, edges });
}

function renderizarStatsColaboracion() {
    const container = document.getElementById('colaboracion-stats');
    const totalPaises = datosColaboracion.produccion.length;
    const totalColaboraciones = Object.keys(datosColaboracion.colaboraciones).length;
    const colaboracionMasFuerte = Object.entries(datosColaboracion.colaboraciones).sort(([,a],[,b]) => b-a)[0];
    
    container.innerHTML = `
        <div class="stat-item"><span>${totalPaises}</span> Países Activos</div>
        <div class="stat-item"><span>${totalColaboraciones}</span> Vínculos de Colaboración</div>
        ${colaboracionMasFuerte ? `<div class="stat-item"><span>${colaboracionMasFuerte[0]}</span> Vínculo Principal</div>` : ''}
    `;
}


// ----------------- Exportación a CSV -----------------
function exportarColaboracionCSV() {
    // ... (la lógica de exportación puede mantenerse, pero ahora podría exportar los vínculos de colaboración también)
    alert("Función de exportación en desarrollo.");
}


function guardarProgresoColaboracion() {
    // Tu lógica para guardar los datos de la colaboración
    console.log("Guardando progreso de la colaboración...");

    // Ejemplo de implementación:
    const formData = new FormData(document.getElementById('form-ideacion'));
    const datos = Object.fromEntries(formData.entries());
    localStorage.setItem('colaboracion', JSON.stringify(datos));

    return true;
}

console.log("✅ main.js cargado - guardarProgresoColaboracion definida:", 
            typeof guardarProgresoColaboracion === 'function');