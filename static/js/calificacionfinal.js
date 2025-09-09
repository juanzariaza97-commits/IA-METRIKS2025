
// ========= VARIABLES GLOBALES =========
let procesosSeleccionados = [];
let datosProcesos = {};
// La variable 'graficoDispersion' es global, no se declara aquí.
if (typeof graficoDispersion === 'undefined') {
  graficoDispersion = null;
}

// ========= FUNCIONES DE MODAL =========
// ... (resto del código sin cambios)

// ----------------- Abrir -----------------
function abrirModalCalificacion() {
    document.getElementById('modalCalificacion').style.display = 'flex';
    autollenarCalificacionFinal();
}



// ----------------- Autollenado Inteligente Integral -----------------
function autollenarCalificacionFinal() {
    const dataPonderacion = JSON.parse(localStorage.getItem('ponderacionObjetivos'));
    const dataVester = JSON.parse(localStorage.getItem('vester_analysis')); // Asumiendo que Vester guarda aquí
    const dataMapa = JSON.parse(localStorage.getItem('mapaEstrategico'));

    if (!dataPonderacion || !dataVester || !dataMapa) {
        alert("Se requiere completar Ponderación, Vester y Mapa Estratégico para el análisis final.");
        return;
    }

    datosProcesosFinal = {}; // Limpiar datos anteriores
    
    // Usar las acciones del Mapa Estratégico como los "procesos" a evaluar
    const procesos = dataMapa.acciones || [];
    
    // Asignar Aporte Estratégico basado en la Ponderación
    // Asignar Madurez inicial basada en si es una "palanca" de Vester
    procesos.forEach((proceso, index) => {
        const codigo = `ACC-${index + 1}`;
        const nombre = proceso.nombre;
        
        // Simular aporte basado en la ponderación de objetivos relacionados (lógica simplificada)
        const aporte = (dataPonderacion.objetivos.find(p => nombre.includes(p.nombre))?.peso) || 50;
        
        // Simular madurez basada en si es una variable activa/crítica de Vester
        const esPalanca = dataVester.activas.some(v => nombre.includes(v)) || dataVester.criticas.some(v => nombre.includes(v));
        const madurez = esPalanca ? 3 : 1; // Le damos más madurez si es una palanca
        
        datosProcesosFinal[codigo] = { nombre, madurez, aporte };
    });

    renderizarTablaEvaluacion();
    actualizarAnalisisCompleto();
    console.log("Dashboard de Decisión Estratégica autocompletado.");
}


// ----------------- Renderizado y UI -----------------
function renderizarTablaEvaluacion() {
    const container = document.getElementById('procesos-a-evaluar-container');
    container.innerHTML = '';
    
    Object.keys(datosProcesosFinal).forEach(codigo => {
        const proceso = datosProcesosFinal[codigo];
        const item = document.createElement('div');
        item.className = 'proceso-item';
        item.innerHTML = `
            <div class="proceso-info">
                <strong>${codigo}:</strong> ${proceso.nombre}
            </div>
            <div class="proceso-inputs">
                <label>Madurez (0-5) <input type="number" min="0" max="5" value="${proceso.madurez}" onchange="actualizarDatoFinal('${codigo}', 'madurez', this.value)"></label>
                <label>Aporte (0-100) <input type="number" min="0" max="100" value="${proceso.aporte}" onchange="actualizarDatoFinal('${codigo}', 'aporte', this.value)"></label>
            </div>
        `;
        container.appendChild(item);
    });
}

function actualizarDatoFinal(codigo, tipo, valor) {
    valor = parseFloat(valor);
    if (tipo === 'madurez' && valor >= 0 && valor <= 5) {
        datosProcesosFinal[codigo].madurez = valor;
    }
    if (tipo === 'aporte' && valor >= 0 && valor <= 100) {
        datosProcesosFinal[codigo].aporte = valor;
    }
    actualizarAnalisisCompleto();
}

// ----------------- Análisis y Visualización -----------------
function actualizarAnalisisCompleto() {
    if (Object.keys(datosProcesosFinal).length === 0) return;

    // Calcular y mostrar métricas
    const calificaciones = Object.values(datosProcesosFinal).map(p => (p.madurez * 10) + (p.aporte * 0.5)); // Fórmula de ejemplo
    const promedio = calificaciones.reduce((a, b) => a + b, 0) / calificaciones.length;
    document.getElementById('calificacion-promedio').textContent = promedio.toFixed(1);
    
    const madureces = Object.values(datosProcesosFinal).map(p => p.madurez);
    const aportes = Object.values(datosProcesosFinal).map(p => p.aporte);
    const correlacion = calcularCorrelacionFinal(madureces, aportes);
    document.getElementById('correlacion-value').textContent = correlacion.toFixed(2);
    
    // Actualizar visualizaciones
    actualizarGraficoDispersionFinal(madureces, aportes);
    actualizarMatrizPriorizacionFinal(madureces, aportes);
    generarRecomendacionesFinales(correlacion);
}

function calcularCorrelacionFinal(arrX, arrY) {
    // Lógica para calcular correlación de Pearson (robusta)
    if(arrX.length < 2) return 0;
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
    const n = arrX.length;
    for (let i = 0; i < n; i++) {
        sumX += arrX[i]; sumY += arrY[i];
        sumXY += arrX[i] * arrY[i];
        sumX2 += arrX[i] * arrX[i]; sumY2 += arrY[i] * arrY[i];
    }
    const numerator = n * sumXY - sumX * sumY;
    const denominator = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
    return denominator === 0 ? 0 : numerator / denominator;
}

function actualizarGraficoDispersionFinal(madureces, aportes) {
    const ctx = document.getElementById('grafico-dispersion').getContext('2d');
    if (graficoDispersion) graficoDispersion.destroy();

    const datos = Object.keys(datosProcesosFinal).map((codigo, i) => ({
        x: madureces[i], y: aportes[i], label: codigo
    }));
    
    graficoDispersion = new Chart(ctx, {
        type: 'scatter',
        data: {
            datasets: [{
                label: 'Procesos / Iniciativas',
                data: datos,
                backgroundColor: 'rgba(255, 99, 132, 0.7)'
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            scales: {
                x: { title: { display: true, text: 'Nivel de Madurez (0-5)' }, min: 0, max: 5 },
                y: { title: { display: true, text: 'Aporte Estratégico (0-100)' }, min: 0, max: 100 }
            },
            plugins: { tooltip: { callbacks: { label: (ctx) => `${ctx.raw.label}: (M: ${ctx.raw.x}, A: ${ctx.raw.y})` } } }
        }
    });
}

function actualizarMatrizPriorizacionFinal(madureces, aportes) {
    const umbralMadurez = madureces.reduce((a, b) => a + b, 0) / madureces.length;
    const umbralAporte = aportes.reduce((a, b) => a + b, 0) / aportes.length;
    const grid = document.getElementById('matriz-priorizacion-grid');
    grid.innerHTML = ''; // Limpiar

    const cuadrantes = {
        'alta-prioridad': { title: '🟢 Alta Prioridad', items: [] },
        'potencial': { title: '🟡 Potencial Estratégico', items: [] },
        'mantenimiento': { title: '🟠 Mantenimiento', items: [] },
        'revision': { title: '🔴 Revisión', items: [] }
    };
    
    Object.keys(datosProcesosFinal).forEach((codigo, i) => {
        if (madureces[i] >= umbralMadurez && aportes[i] >= umbralAporte) cuadrantes['alta-prioridad'].items.push(codigo);
        else if (madureces[i] < umbralMadurez && aportes[i] >= umbralAporte) cuadrantes['potencial'].items.push(codigo);
        else if (madureces[i] >= umbralMadurez && aportes[i] < umbralAporte) cuadrantes['mantenimiento'].items.push(codigo);
        else cuadrantes['revision'].items.push(codigo);
    });

    for (const [key, value] of Object.entries(cuadrantes)) {
        const div = document.createElement('div');
        div.className = `matriz-cuadrante ${key}`;
        div.innerHTML = `<h4>${value.title}</h4><ul>${value.items.map(item => `<li>${item}</li>`).join('') || '<li>Ninguno</li>'}</ul>`;
        grid.appendChild(div);
    }
}

// ----------------- Motor de Sugerencias Estratégicas -----------------
function generarRecomendacionesFinales(correlacion) {
    const container = document.getElementById('contenido-recomendaciones');
    let html = '<h4>Acciones Recomendadas:</h4><ul>';
    
    const altaPrioridad = document.querySelectorAll('.matriz-cuadrante.alta-prioridad li');
    if (altaPrioridad.length > 0 && altaPrioridad[0].textContent !== 'Ninguno') {
        html += `<li><strong>Inversión Prioritaria:</strong> Focalizar recursos en los procesos de 'Alta Prioridad' (${Array.from(altaPrioridad).map(li => li.textContent).join(', ')}), ya que ofrecen el mayor retorno sobre la inversión.</li>`;
    }

    const potencial = document.querySelectorAll('.matriz-cuadrante.potencial li');
    if (potencial.length > 0 && potencial[0].textContent !== 'Ninguno') {
        html += `<li><strong>Desarrollo de Capacidades:</strong> Invertir en aumentar la madurez de los procesos con 'Potencial Estratégico' (${Array.from(potencial).map(li => li.textContent).join(', ')}). Son las oportunidades de crecimiento del futuro.</li>`;
    }
    
    if (correlacion < 0.5) {
        html += `<li><strong>Revisión Estratégica:</strong> La baja correlación (${correlacion.toFixed(2)}) sugiere que los esfuerzos en madurez no se están traduciendo directamente en aporte. Es crucial re-evaluar si las iniciativas están alineadas con los objetivos estratégicos ponderados.</li>`;
    } else {
        html += `<li><strong>Aceleración:</strong> La alta correlación (${correlacion.toFixed(2)}) confirma que la madurez de los procesos impulsa el valor. Continuar y acelerar las iniciativas de mejora.</li>`;
    }
    
    html += '</ul>';
    container.innerHTML = html;
}

// ----------------- Exportación -----------------
async function generarReporteCompleto() {
    alert("Función de reporte final en desarrollo.");
    // Aquí iría la lógica avanzada para crear un PDF que consolide
    // los gráficos y análisis de este dashboard.
}

function guardarProgresoCalificacionFinal() {
    // Tu lógica para guardar los datos de la calificación final
    console.log("Guardando progreso de calificación final...");

    // Ejemplo de implementación:
    const formData = new FormData(document.getElementById('form-ideacion'));
    const datos = Object.fromEntries(formData.entries());
    localStorage.setItem('calificacionFinal', JSON.stringify(datos));

    return true;
}

console.log("✅ main.js cargado - guardarProgresoCalificacionFinal definida:", 
            typeof guardarProgresoCalificacionFinal === 'function');