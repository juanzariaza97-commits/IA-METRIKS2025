/* ========== ANÁLISIS DE PATENTES (Versión Profesional) ========== */

let patentesData = []; // Almacena los resultados de la búsqueda
let graficoTendenciaPatentes = null;

// Abrir 
function abrirModalPatentes() {
    document.getElementById('modal-patentes').classList.add('show');
    // Intenta autollenar al abrir
    autollenarPatentes();
}


// ----------------- AUTOLLENADO INTELIGENTE -----------------
function autollenarPatentes() {
    // Usamos las palabras clave en inglés de la Vigilancia Tecnológica
    const formVigilancia = JSON.parse(localStorage.getItem('vigilanciaTecnologica'));
    if (formVigilancia && formVigilancia.clave1_en) {
        // Formatear para búsqueda de patentes (usando AND)
        const keywords = formVigilancia.clave1_en.split(',')
            .map(kw => kw.trim())
            .filter(Boolean)
            .join(' AND ');
        document.getElementById('patentKeywords').value = keywords;
    }
}

// ----------------- BÚSQUEDA GLOBAL CON GOOGLE PATENTS -----------------
async function buscarPatentes() {
    const keywords = document.getElementById('patentKeywords').value.trim();
    const inventor = document.getElementById('patentInventor').value.trim();
    const ipc = document.getElementById('patentIPC').value.trim();
    const yearFrom = document.getElementById('patentYearFrom').value;
    const yearTo = document.getElementById('patentYearTo').value;

    if (!keywords && !inventor && !ipc) {
        alert('Por favor, ingrese al menos un criterio de búsqueda.');
        return;
    }

    const loadingDiv = document.getElementById('patentesLoading');
    const listaDiv = document.getElementById('listaPatentes');
    
    loadingDiv.style.display = 'block';
    listaDiv.innerHTML = '';
    document.getElementById('contadorPatentes').textContent = '(0)';
    document.getElementById('ficha-patente-container').innerHTML = '<p class="patentes-placeholder">Seleccione una patente para ver detalles.</p>';


    // Construir la URL de Google Patents (simple y potente)
    let url = `https://patents.google.com/xhr/query?url=q%3D${encodeURIComponent(keywords)}`;
    if(inventor) url += `%26inventor%3D${encodeURIComponent(inventor)}`;
    if(ipc) url += `%26ipc%3D${encodeURIComponent(ipc)}`;
    url += `%26before%3Dpublication-date%3A${yearTo}1231%26after%3Dpublication-date%3A${yearFrom}0101&exp=`;

    try {
        // Google Patents no tiene una API JSON pública, así que usamos un proxy CORS si es necesario, o mostramos un enlace directo.
        // Por simplicidad y robustez, generaremos un enlace directo para que el usuario vea los resultados.
        
        // Simulación de búsqueda y resultados (ya que no podemos hacer scraping directo)
        // En una app real, se necesitaría un backend con un scraper (ej. Puppeteer).
        // Aquí, abrimos la búsqueda en una nueva pestaña y mostramos un mensaje.
        
        const googleSearchUrl = `https://patents.google.com/?q=${encodeURIComponent(keywords)}&inventor=${encodeURIComponent(inventor)}&ipc=${encodeURIComponent(ipc)}&after=publication:${yearFrom}0101&before=publication:${yearTo}1231`;
        
        window.open(googleSearchUrl, '_blank');
        
        listaDiv.innerHTML = `
            <div class="patentes-redirect-message">
                <p>La búsqueda de patentes se ha abierto en una nueva pestaña de Google Patents.</p>
                <p>Debido a las limitaciones de las APIs públicas, la importación directa no es posible. Por favor, analice los resultados en la nueva pestaña.</p>
                <a href="${googleSearchUrl}" target="_blank" class="btn secondary">Abrir de nuevo</a>
            </div>
        `;
        // Como no podemos obtener datos, limpiamos el gráfico
        patentesData = [];
        actualizarGraficoTendencia();

    } catch (error) {
        console.error('Error en búsqueda de patentes:', error);
        listaDiv.innerHTML = `<p class="patentes-placeholder" style="color:red;">Error al intentar construir la búsqueda.</p>`;
    } finally {
        loadingDiv.style.display = 'none';
    }
}

// Nota: Las siguientes funciones (mostrarResultados, seleccionarPatente, etc.)
// no se pueden implementar completamente sin un backend que haga scraping.
// Se dejan como estructura para un futuro desarrollo.

function mostrarResultadosPatentes(patentes) {
    // Esta función se activaría si tuvieramos datos reales.
}
function seleccionarPatente(index) {
    // Esta función se activaría si tuvieramos datos reales.
}

// ----------------- ANÁLISIS Y VISUALIZACIÓN -----------------
function actualizarGraficoTendencia() {
    const ctx = document.getElementById('grafico-patentes-tendencia').getContext('2d');
    if (graficoTendenciaPatentes) {
        graficoTendenciaPatentes.destroy();
    }
    
    // Agrupar patentes por año
    const conteoPorAnio = patentesData.reduce((acc, patente) => {
        const anio = new Date(patente.fecha_publicacion).getFullYear();
        if (anio) {
            acc[anio] = (acc[anio] || 0) + 1;
        }
        return acc;
    }, {});

    const labels = Object.keys(conteoPorAnio).sort();
    const data = labels.map(anio => conteoPorAnio[anio]);

    if (labels.length === 0) {
        // Mostrar un gráfico vacío o un mensaje
        return;
    }

    graficoTendenciaPatentes = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Número de Patentes Publicadas',
                data: data,
                borderColor: '#4e73df',
                backgroundColor: 'rgba(78, 115, 223, 0.1)',
                fill: true,
                tension: 0.3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, ticks: { precision: 0 } }
            },
            plugins: { legend: { display: false } }
        }
    });
}

// ----------------- EXPORTACIÓN -----------------
function exportarPatentesCSV() {
    if (patentesData.length === 0) {
        alert("No hay datos de patentes para exportar.");
        return;
    }
    // Lógica de exportación CSV (se mantiene la tuya)
}

function exportarPatentesJSON() {
    if (patentesData.length === 0) {
        alert("No hay datos de patentes para exportar.");
        return;
    }

    const json = JSON.stringify(patentesData, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "patentes.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
function guardarProgresoPatentes() {
    // Tu lógica para guardar los datos de las patentes
    console.log("Guardando progreso de las patentes...");

    // Ejemplo de implementación:
    const formData = new FormData(document.getElementById('form-ideacion'));
    const datos = Object.fromEntries(formData.entries());
    localStorage.setItem('patentes', JSON.stringify(datos));

    return true;
}

console.log("✅ main.js cargado - guardarProgresoPatentes definida:", 
            typeof guardarProgresoPatentes === 'function');
            