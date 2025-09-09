/* ========== BITÁCORA (Versión Profesional: Revisión Sistemática) ========== */

// --- Variables Globales del Módulo ---
datosBitacora = []; // Array de objetos, uno por cada artículo
graficoProgresoBitacora=null;



// ----------------- Abrir  -----------------
function abrirModalBitacora() {
    document.getElementById('modal-bitacora').classList.add('show');
    cargarYRenderizarBitacora();
}

// ----------------- Carga y Autollenado Inteligente -----------------
function cargarYRenderizarBitacora() {
    // 1. Cargar contexto de la investigación
    const dataMetodologia = JSON.parse(localStorage.getItem('metodologia'));
    if (dataMetodologia) {
        document.getElementById('bitacora-pregunta').textContent = dataMetodologia.pregunta_investigacion || 'N/A';
        document.getElementById('bitacora-ecuacion').textContent = dataMetodologia.ecuacion_busqueda || 'N/A';
    }

    // 2. Cargar los artículos seleccionados
    const articulos = JSON.parse(localStorage.getItem('publicacionesSeleccionadas'));
    if (!articulos || articulos.length === 0) {
        document.getElementById('bitacora-tbody').innerHTML = '<tr><td colspan="6" style="text-align:center;">No hay artículos seleccionados. Por favor, complete la "Tabulada" primero.</td></tr>';
        return;
    }
    
    // 3. Cargar datos guardados de la bitácora o inicializarlos
    const savedData = JSON.parse(localStorage.getItem('datosBitacora'));
    datosBitacora = articulos.map(articulo => {
        const dataGuardada = savedData ? savedData.find(d => d.id === articulo.id) : null;
        return {
            id: articulo.id,
            titulo: articulo.titulo,
            metodologia: dataGuardada ? dataGuardada.metodologia : '',
            aportes: dataGuardada ? dataGuardada.aportes : '',
            estrategias: dataGuardada ? dataGuardada.estrategias : '',
            conclusiones: dataGuardada ? dataGuardada.conclusiones : '',
            estado: dataGuardada ? dataGuardada.estado : 'Pendiente'
        };
    });

    renderizarTablaBitacora();
    actualizarDashboardProgreso();
}


// ----------------- Renderizado de la Interfaz -----------------
function renderizarTablaBitacora() {
    const tbody = document.getElementById('bitacora-tbody');
    tbody.innerHTML = '';
    datosBitacora.forEach((item, index) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td data-label="Fuente">${item.titulo}</td>
            <td data-label="Metodología"><textarea onchange="actualizarDatoBitacora(${index}, 'metodologia', this.value)">${item.metodologia}</textarea></td>
            <td data-label="Aportes"><textarea onchange="actualizarDatoBitacora(${index}, 'aportes', this.value)">${item.aportes}</textarea></td>
            <td data-label="Estrategias"><textarea onchange="actualizarDatoBitacora(${index}, 'estrategias', this.value)">${item.estrategias}</textarea></td>
            <td data-label="Conclusiones"><textarea onchange="actualizarDatoBitacora(${index}, 'conclusiones', this.value)">${item.conclusiones}</textarea></td>
            <td data-label="Estado">
                <select onchange="actualizarDatoBitacora(${index}, 'estado', this.value)">
                    <option value="Pendiente" ${item.estado === 'Pendiente' ? 'selected' : ''}>Pendiente</option>
                    <option value="En Progreso" ${item.estado === 'En Progreso' ? 'selected' : ''}>En Progreso</option>
                    <option value="Completado" ${item.estado === 'Completado' ? 'selected' : ''}>Completado</option>
                </select>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function actualizarDashboardProgreso() {
    const total = datosBitacora.length;
    const completados = datosBitacora.filter(d => d.estado === 'Completado').length;
    const enProgreso = datosBitacora.filter(d => d.estado === 'En Progreso').length;
    const pendientes = total - completados - enProgreso;

    const ctx = document.getElementById('bitacora-progreso-chart').getContext('2d');
    if (graficoProgresoBitacora) graficoProgresoBitacora.destroy();

    graficoProgresoBitacora = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Completado', 'En Progreso', 'Pendiente'],
            datasets: [{
                data: [completados, enProgreso, pendientes],
                backgroundColor: ['#28a745', '#ffc107', '#6c757d']
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'right' },
                title: { display: true, text: `Progreso: ${completados} de ${total}` }
            }
        }
    });
}

// ----------------- Gestión de Datos y Exportación -----------------
function actualizarDatoBitacora(index, campo, valor) {
    if (datosBitacora[index]) {
        datosBitacora[index][campo] = valor;
    }
    // Actualizar el dashboard cada vez que se cambia el estado
    if (campo === 'estado') {
        actualizarDashboardProgreso();
    }
}

function guardarYExportarBitacora() {
    // Guardar el estado final
    localStorage.setItem('datosBitacora', JSON.stringify(datosBitacora));
    
    // Lógica para generar PDF
    generarBitacoraPDF();
}

async function generarBitacoraPDF() {
    alert("Generando PDF de la Bitácora de Revisión...");
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('l', 'mm', 'a4'); // 'l' for landscape (apaisado)

    const contexto = document.getElementById('bitacora-contexto-contenido').innerText;
    
    doc.setFontSize(18);
    doc.text('Bitácora de Revisión Sistemática', doc.internal.pageSize.getWidth() / 2, 20, { align: 'center' });
    doc.setFontSize(10);
    doc.text(contexto, 14, 35);
    
    const tableData = datosBitacora.map(item => [
        item.titulo.substring(0, 40) + '...',
        item.metodologia,
        item.aportes,
        item.conclusiones,
        item.estado
    ]);
    
    // autoTable es un plugin de jsPDF que facilita la creación de tablas
    // Asegúrate de tenerlo incluido en tu HTML si quieres usar esta función
    if (doc.autoTable) {
        doc.autoTable({
            head: [['Fuente', 'Metodología', 'Aportes', 'Conclusiones', 'Estado']],
            body: tableData,
            startY: 50,
            theme: 'grid'
        });
    } else {
        doc.text("La librería jsPDF-AutoTable no está cargada. Se omitió la tabla.", 14, 50);
    }

    doc.save('bitacora-de-revision.pdf');
}


function guardarProgresoBitacora() {
    // Tu lógica para guardar los datos de la bitácora
    console.log("Guardando progreso de la bitácora...");

    // Ejemplo de implementación:
    const formData = new FormData(document.getElementById('form-ideacion'));
    const datos = Object.fromEntries(formData.entries());
    localStorage.setItem('bitacora', JSON.stringify(datos));

    return true;
}

console.log("✅ main.js cargado - guardarProgresoBitacora definida:", 
            typeof guardarProgresoBitacora === 'function');