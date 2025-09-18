/* ========== MATRIZ DE VESTER (Versión Profesional) ========== */

// --- Variables Globales del Módulo ---
let vesterVariables = [];


// ----------------- Abrir  -----------------
function abrirModalVester() {
    document.getElementById('modal-vester').classList.add('show');
    // Cargar variables guardadas o intentar autollenar
    const savedData = JSON.parse(localStorage.getItem('vester_data'));
    if (savedData && savedData.variables && savedData.variables.length > 0) {
        vesterVariables = savedData.variables;
        renderVesterVariables();
        // Restore matrix values
        setTimeout(() => {
            if (savedData.matrix) {
                document.querySelectorAll('#matrix-container select').forEach(sel => {
                    const row = parseInt(sel.dataset.row);
                    const col = parseInt(sel.dataset.col);
                    if (savedData.matrix[row] && savedData.matrix[row][col] !== undefined) {
                        sel.value = savedData.matrix[row][col];
                    }
                });
                updateVesterCharts();
            }
        }, 100);
    } else {
        autollenarVester();
    }
}

// ----------------- Autollenado Inteligente -----------------
function autollenarVester() {
    const dataObjetivos = JSON.parse(localStorage.getItem('arbolObjetivos'));
    if (!dataObjetivos || !dataObjetivos.objetivos_especificos) {
        alert("Primero debe completar el Árbol de Objetivos para poder importar las variables.");
        // Si no hay datos, inicializar con ejemplos
        if (vesterVariables.length === 0) {
            vesterVariables = ['Variable A: Tecnología', 'Variable B: Mercado', 'Variable C: Regulación'];
        }
    } else {
        // Importar objetivos específicos como variables
        vesterVariables = [...dataObjetivos.objetivos_especificos];
        if (vesterVariables.length < 2) {
             vesterVariables.push('Factor Externo 1', 'Factor Externo 2');
        }
        alert(`${vesterVariables.length} objetivos han sido importados como variables para el análisis.`);
    }
    renderVesterVariables();
}

// ----------------- Gestión de Variables (UI) -----------------
function renderVesterVariables() {
    const list = document.getElementById('variables-list');
    list.innerHTML = '';
    vesterVariables.forEach((v, i) => {
        const div = document.createElement('div');
        div.className = 'variable-input';
        div.innerHTML = `
            <input type="text" value="${v}" onchange="updateVesterVariable(${i}, this.value)" required>
            <button type="button" onclick="removeVesterVariable(${i})">❌</button>
        `;
        list.appendChild(div);
    });
    renderVesterMatrix();
}

function updateVesterVariable(index, value) {
    vesterVariables[index] = value;
    renderVesterVariables();
}

function addVariableVester() {
    if (vesterVariables.length < 12) {
        vesterVariables.push(`Nueva Variable ${vesterVariables.length + 1}`);
        renderVesterVariables();
    } else {
        alert("Se recomienda un máximo de 12 variables para un análisis manejable.");
    }
}

function removeVesterVariable(index) {
    vesterVariables.splice(index, 1);
    renderVesterVariables();
}

// ----------------- Matriz y Gráficos -----------------
function renderVesterMatrix() {
    const container = document.getElementById('matrix-container');
    container.innerHTML = '';
    if (vesterVariables.length < 2) {
        container.innerHTML = '<p class="vester-placeholder">Define al menos 2 variables para generar la matriz.</p>';
        updateVesterCharts(); // Limpiar gráficos
        return;
    }

    let tableHTML = '<table class="vester-matrix"><thead><tr><th>↓ Causa / Afecta a →</th>';
    vesterVariables.forEach(v => tableHTML += `<th>${v}</th>`);
    tableHTML += '</tr></thead><tbody>';

    vesterVariables.forEach((rowVar, i) => {
        tableHTML += `<tr><th>${rowVar}</th>`;
        vesterVariables.forEach((colVar, j) => {
            if (i === j) {
                tableHTML += '<td class="diagonal">-</td>';
            } else {
                tableHTML += `<td><select data-row="${i}" data-col="${j}" onchange="updateVesterCharts()">
                    <option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option>
                </select></td>`;
            }
        });
        tableHTML += '</tr>';
    });
    tableHTML += '</tbody></table>';
    container.innerHTML = tableHTML;
    updateVesterCharts();
}

function updateVesterCharts() {
    const n = vesterVariables.length;
    if (n < 2) {
        if (vesterBubbleChart) vesterBubbleChart.destroy();
        document.getElementById('vester-interpretation').innerHTML = '<p class="vester-placeholder">Los resultados del análisis aparecerán aquí.</p>';
        return;
    }
    
    // Calcular influencia y dependencia
    const matrix = Array.from({ length: n }, () => Array(n).fill(0));
    document.querySelectorAll('#matrix-container select').forEach(sel => {
        matrix[sel.dataset.row][sel.dataset.col] = parseInt(sel.value);
    });

    const influencia = matrix.map(row => row.reduce((a, b) => a + b, 0));
    const dependencia = matrix[0].map((_, colIndex) => matrix.reduce((sum, row) => sum + row[colIndex], 0));
    
    // Generar datos para el gráfico
    const dataPoints = vesterVariables.map((v, i) => ({
        x: influencia[i],
        y: dependencia[i],
        label: v
    }));

    // Renderizar gráfico de burbujas (plano cartesiano)
    const ctx = document.getElementById('vester-bubble').getContext('2d');
    if (vesterBubbleChart) vesterBubbleChart.destroy();
    
    const maxInfluence = Math.max(...influencia, 1);
    const maxDependence = Math.max(...dependencia, 1);
    const midInfluence = maxInfluence / 2;
    const midDependence = maxDependence / 2;

    vesterBubbleChart = new Chart(ctx, {
        type: 'scatter',
        data: {
            datasets: [{
                label: 'Variables',
                data: dataPoints,
                backgroundColor: 'rgba(78, 115, 223, 0.7)',
                pointRadius: 8,
                pointHoverRadius: 12
            }]
        },
        options: {
            maintainAspectRatio: false,
            scales: {
                x: { title: { display: true, text: 'Influencia (Causa)' } },
                y: { title: { display: true, text: 'Dependencia (Efecto)' } }
            },
            plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: (ctx) => ctx.raw.label } },
                annotation: {
                    annotations: {
                        lineX: { type: 'line', xMin: midInfluence, xMax: midInfluence, borderColor: 'rgba(0,0,0,0.3)', borderWidth: 1, borderDash: [5, 5] },
                        lineY: { type: 'line', yMin: midDependence, yMax: midDependence, borderColor: 'rgba(0,0,0,0.3)', borderWidth: 1, borderDash: [5, 5] },
                        // Etiquetas de los cuadrantes
                        labelCriticos: { type: 'label', xValue: midInfluence*1.5, yValue: midDependence*1.5, content: 'CRÍTICAS', color: 'rgba(220, 53, 69, 0.7)' },
                        labelActivas: { type: 'label', xValue: midInfluence*1.5, yValue: midDependence*0.5, content: 'ACTIVAS', color: 'rgba(23, 162, 184, 0.7)' },
                        labelPasivas: { type: 'label', xValue: midInfluence*0.5, yValue: midDependence*1.5, content: 'PASIVAS', color: 'rgba(255, 193, 7, 0.7)' },
                        labelInertes: { type: 'label', xValue: midInfluence*0.5, yValue: midDependence*0.5, content: 'INERTES', color: 'rgba(108, 117, 125, 0.7)' }
                    }
                }
            }
        }
    });

    // Actualizar interpretación
    interpretarResultadosVester(dataPoints, midInfluence, midDependence);
}


// ----------------- Interpretación Automática -----------------
function interpretarResultadosVester(dataPoints, midInfluence, midDependence) {
    const clasificacion = {
        criticas: [], activas: [], pasivas: [], inertes: []
    };
    dataPoints.forEach(p => {
        if (p.x >= midInfluence && p.y >= midDependence) clasificacion.criticas.push(p.label);
        else if (p.x >= midInfluence && p.y < midDependence) clasificacion.activas.push(p.label);
        else if (p.x < midInfluence && p.y >= midDependence) clasificacion.pasivas.push(p.label);
        else clasificacion.inertes.push(p.label);
    });
    
    const container = document.getElementById('vester-interpretation');
    container.innerHTML = `
        <div class="interpretation-item criticas">
            <strong>Variables Críticas:</strong>
            <p>${clasificacion.criticas.length > 0 ? clasificacion.criticas.join(', ') : 'Ninguna'}. Son el corazón del sistema, muy inestables. Requieren máxima atención.</p>
        </div>
        <div class="interpretation-item activas">
            <strong>Variables Activas (Palancas):</strong>
            <p>${clasificacion.activas.length > 0 ? clasificacion.activas.join(', ') : 'Ninguna'}. Son las causas principales. Intervenir aquí genera los mayores cambios.</p>
        </div>
        <div class="interpretation-item pasivas">
            <strong>Variables Pasivas (Resultados):</strong>
            <p>${clasificacion.pasivas.length > 0 ? clasificacion.pasivas.join(', ') : 'Ninguna'}. Son los indicadores o efectos. No deben ser el foco de la intervención directa.</p>
        </div>
        <div class="interpretation-item inertes">
            <strong>Variables Inertes (Autónomas):</strong>
            <p>${clasificacion.inertes.length > 0 ? clasificacion.inertes.join(', ') : 'Ninguna'}. Tienen poca conexión con el resto del sistema. Pueden ser ignoradas o tratadas de forma independiente.</p>
        </div>
    `;
}

async function exportarVesterPDF() {
    const modalBody = document.querySelector('#modal-vester .modal-body-vester');
    if (!modalBody) {
        alert("No se pudo encontrar el contenido del modal para exportar.");
        return;
    }

    alert("Generando PDF del análisis... Por favor, espere.");

    try {
        const { jsPDF } = window.jspdf;
        const canvas = await html2canvas(modalBody, { 
            scale: 1.5, 
            backgroundColor: '#f0f6ff'
        });
        
        const imgData = canvas.toDataURL('image/png');
        
        const pdf = new jsPDF('p', 'mm', 'a4'); 
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        
        const imgProps = pdf.getImageProperties(imgData);
        const imgHeight = (imgProps.height * pdfWidth) / imgProps.width;

        let heightLeft = imgHeight;
        let position = 0;

        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, imgHeight);
        heightLeft -= pdfHeight;

        while (heightLeft > 0) {
            position = heightLeft - imgHeight;
            pdf.addPage();
            pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, imgHeight);
            heightLeft -= pdfHeight;
        }
        
        pdf.save(`analisis-vester-${new Date().toISOString().split('T')[0]}.pdf`);

    } catch (error) {
        console.error("Error al generar el PDF de Vester:", error);
        alert("Ocurrió un error al generar el PDF.");
    }
}

function guardarVester() {
    const matrix = [];
    document.querySelectorAll('#matrix-container select').forEach(sel => {
        const row = parseInt(sel.dataset.row);
        const col = parseInt(sel.dataset.col);
        if (!matrix[row]) {
            matrix[row] = [];
        }
        matrix[row][col] = parseInt(sel.value);
    });

    const data = {
        variables: vesterVariables,
        matrix: matrix
    };
    localStorage.setItem('vester_data', JSON.stringify(data));
    alert('Progreso de la Matriz de Vester guardado con éxito.');
}

function mapaEstrategico() {
    guardarVester();
    cerrarModal();
    abrirModalMapaEstrategico();
}

window.mapaEstrategico = mapaEstrategico;
window.guardarVester = guardarVester;
window.exportarVesterPDF = exportarVesterPDF;