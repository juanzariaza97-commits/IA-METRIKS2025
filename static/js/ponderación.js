/* ========================================================================
   PONDERACIÓN DE OBJETIVOS (Versión Profesional Corregida y Optimizada)
   ======================================================================== */

document.addEventListener('modalOpened', function(e) {
    if (e.detail.modalId === 'modalPonderacion') {
        console.log("Inicializando modal de Ponderación.");
        
        const modal = document.getElementById('modalPonderacion');
        if (!modal) return;

        // Asignar eventos a los botones de acción principales
        const autofillBtn = modal.querySelector('[data-action="autollenarPonderacionDesdeObjetivos"]');
        if(autofillBtn) autofillBtn.onclick = autollenarPonderacionDesdeObjetivos;

        const resetBtn = modal.querySelector('[data-action="restablecerValores"]');
        if(resetBtn) resetBtn.onclick = restablecerValores;

        const saveBtn = modal.querySelector('[data-action="guardarPonderacion"]');
        if(saveBtn) saveBtn.onclick = guardarPonderacion;

        // Usar delegación de eventos para los botones +/- que se crean dinámicamente
        const container = modal.querySelector('#objetivos-a-ponderar-container');
        if (container) {
            container.onclick = function(event) {
                const target = event.target.closest('button[data-action]');
                if (!target) return;

                const action = target.dataset.action;
                if (action === 'incrementPonderacion') {
                    incrementPonderacion(target);
                } else if (action === 'decrementPonderacion') {
                    decrementPonderacion(target);
                }
            };
        }
    }
});

// ----------------- AUTOLLENADO INTELIGENTE -----------------
function autollenarPonderacionDesdeObjetivos() {
    console.log("Autollenando ponderación desde objetivos...");
    const dataObjetivos = localStorage.getItem('arbolObjetivos');
    if (!dataObjetivos) {
        return alert("Primero debe completar y guardar el Árbol de Objetivos.");
    }

    const objetivosData = JSON.parse(dataObjetivos);
    const objetivos = [objetivosData.objetivo_central, ...(objetivosData.objetivos_especificos || [])].filter(Boolean);

    const container = document.getElementById('objetivos-a-ponderar-container');
    container.innerHTML = '';

    if (objetivos.length === 0) {
        container.innerHTML = '<p style="text-align: center; opacity: 0.7;">No se encontraron objetivos para importar.</p>';
        return;
    }

    const pesoInicial = Math.floor(100 / objetivos.length);
    let remanente = 100 - (pesoInicial * objetivos.length);

    objetivos.forEach((objetivo, index) => {
        let pesoActual = pesoInicial;
        if (remanente > 0) {
            pesoActual++;
            remanente--;
        }
        const objetivoItem = document.createElement('div');
        objetivoItem.className = 'objetivo-item';
        objetivoItem.innerHTML = `
            <div class="objetivo-info"><span class="objetivo-nombre">${objetivo}</span></div>
            <div class="ponderacion-control">
                <button type="button" class="btn-ponderacion decremento" data-action="decrementPonderacion">−</button>
                <input type="number" class="ponderacion-input" min="0" max="100" value="${pesoActual}" oninput="actualizarTotal()">
                <button type="button" class="btn-ponderacion incremento" data-action="incrementPonderacion">+</button>
                <span class="porcentaje-simbolo">%</span>
            </div>
        `;
        container.appendChild(objetivoItem);
    });

    inicializarGraficoPonderacion();
    actualizarTotal();
}

// ----------------- LÓGICA DEL MODAL (ACCIONES) -----------------
function incrementPonderacion(button) {
    const input = button.parentElement.querySelector('.ponderacion-input');
    let valor = parseInt(input.value) || 0;
    input.value = Math.min(100, valor + 5);
    actualizarTotal();
}

function decrementPonderacion(button) {
    const input = button.parentElement.querySelector('.ponderacion-input');
    let valor = parseInt(input.value) || 0;
    input.value = Math.max(0, valor - 5);
    actualizarTotal();
}

function actualizarTotal() {
    let total = 0;
    document.querySelectorAll('.ponderacion-input').forEach(input => {
        total += parseInt(input.value) || 0;
    });

    const totalElemento = document.getElementById('totalPonderacion');
    if (!totalElemento) return;

    totalElemento.textContent = `${total}%`;

    const btnGuardar = document.getElementById('btnGuardarPonderacion');
    if(btnGuardar) {
        btnGuardar.disabled = total !== 100;
    }

    if (total === 100) {
        totalElemento.className = 'total-value success';
        if(btnGuardar) btnGuardar.classList.add('pulse');
    } else {
        totalElemento.className = total > 100 ? 'total-value error' : 'total-value warning';
        if(btnGuardar) btnGuardar.classList.remove('pulse');
    }
    
    if (graficoPonderacion) {
        actualizarGraficoPonderacion();
    }
}

function restablecerValores() {
    if (confirm('¿Restablecer los pesos iniciales?')) {
        autollenarPonderacionDesdeObjetivos();
    }
}

function guardarPonderacion() {
    const ponderaciones = [];
    document.querySelectorAll('.objetivo-item').forEach(item => {
        ponderaciones.push({
            objetivo: item.querySelector('.objetivo-nombre').textContent,
            peso: parseInt(item.querySelector('.ponderacion-input').value) || 0
        });
    });
    localStorage.setItem('ponderacionObjetivos', JSON.stringify(ponderaciones));
    alert("Ponderación guardada correctamente.");
    console.log("Ponderación guardada:", ponderaciones);
}

// ----------------- LÓGICA DEL GRÁFICO -----------------
function inicializarGraficoPonderacion() {
    const canvasElement = document.getElementById('grafico-ponderacion');
    if (!canvasElement) return;
    const ctx = canvasElement.getContext('2d');
    if (graficoPonderacion) {
        graficoPonderacion.destroy();
    }
    
    const datos = obtenerDatosGraficoPonderacion();
    graficoPonderacion = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: datos.labels,
            datasets: [{
                data: datos.valores,
                backgroundColor: ['#4e73df', '#1cc88a', '#36b9cc', '#f6c23e', '#e74a3b', '#858796', '#5a5c69', '#DAF7A6', '#FFC300', '#FF5733', '#C70039'],
                borderWidth: 2,
                borderColor: '#1a1e2e'
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: (c) => `${c.label}: ${c.raw}%` } }
            },
            cutout: '60%'
        }
    });
    actualizarLeyendaPonderacion();
}

function actualizarGraficoPonderacion() {
    if (!graficoPonderacion) return;
    const datos = obtenerDatosGraficoPonderacion();
    graficoPonderacion.data.labels = datos.labels;
    graficoPonderacion.data.datasets[0].data = datos.valores;
    graficoPonderacion.update();
    actualizarLeyendaPonderacion();
}

function obtenerDatosGraficoPonderacion() {
    const labels = [], valores = [];
    document.querySelectorAll('.objetivo-item').forEach(item => {
        const nombre = item.querySelector('.objetivo-nombre').textContent;
        const valor = parseInt(item.querySelector('.ponderacion-input').value) || 0;
        if (valor > 0) {
            labels.push(nombre.substring(0, 40) + (nombre.length > 40 ? '...' : ''));
            valores.push(valor);
        }
    });
    return { labels, valores };
}

function actualizarLeyendaPonderacion() {
    const container = document.getElementById('leyenda-ponderacion');
    if (!container) return;
    container.innerHTML = '';
    if (!graficoPonderacion) return;

    const datos = graficoPonderacion.data;
    datos.labels.forEach((label, index) => {
        const item = document.createElement('div');
        item.className = 'leyenda-item';
        item.innerHTML = `<span class="leyenda-color" style="background-color: ${datos.datasets[0].backgroundColor[index]}"></span>
                          <span class="leyenda-texto">${label} (${datos.datasets[0].data[index]}%)</span>`;
        container.appendChild(item);
    });
}

function guardarProgresoPonderacion() {
    // Tu lógica para guardar los datos de la ponderación
    console.log("Guardando progreso de la ponderación...");

    // Ejemplo de implementación:
    const formData = new FormData(document.getElementById('form-ideacion'));
    const datos = Object.fromEntries(formData.entries());
    localStorage.setItem('ponderacion', JSON.stringify(datos));

    return true;
}

console.log("✅ main.js cargado - guardarProgresoPonderacion definida:", 
            typeof guardarProgresoPonderacion === 'function');