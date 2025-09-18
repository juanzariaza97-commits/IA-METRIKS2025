// =======================================================================
// 1. EVENT LISTENERS Y CONFIGURACIÓN INICIAL
// =======================================================================

document.addEventListener('DOMContentLoaded', () => {
    // Cargar y aplicar el estado guardado cuando el modal de la ecuación de búsqueda se abre
    document.addEventListener('modalOpened', (e) => {
        if (e.detail.modalId === 'modal-ecuacion-busqueda') {
            cargarProgresoEcuacionBusqueda();
        }
    });
});

// =======================================================================
// 2. CARGA Y GUARDADO DE PROGRESO
// =======================================================================

/**
 * Carga el progreso guardado en localStorage y lo aplica a los campos del formulario de ecuación de búsqueda.
 * Esto incluye los términos, operadores y el estado de los checkboxes de las fuentes.
 */
function cargarProgresoEcuacionBusqueda() {
    const savedState = localStorage.getItem('ecuacionBusquedaState');
    if (!savedState) {
        console.log("No hay estado guardado para la ecuación de búsqueda.");
        return;
    }

    try {
        const state = JSON.parse(savedState);
        const container = document.getElementById('ecuacion-busqueda-container');
        if (!container) return;

        // Limpiar el contenedor antes de cargar
        container.innerHTML = '';

        // Restaurar filas de términos
        state.rows.forEach(rowData => {
            const newRow = agregarFilaEcuacion(false); // No animar al cargar
            const inputs = newRow.querySelectorAll('input[type="text"], select');
            if (inputs.length === 2) {
                inputs[0].value = rowData.term;
                inputs[1].value = rowData.operator;
            }
        });

        // Restaurar fuentes seleccionadas
        const sourcesContainer = document.querySelector('.fuentes-checkboxes');
        if (sourcesContainer && state.sources) {
            state.sources.forEach(sourceValue => {
                const checkbox = sourcesContainer.querySelector(`input[value="${sourceValue}"]`);
                if (checkbox) {
                    checkbox.checked = true;
                }
            });
        }

        console.log("Progreso de la ecuación de búsqueda cargado correctamente.");
    } catch (error) {
        console.error("Error al cargar el estado de la ecuación de búsqueda:", error);
    }
}

/**
 * Guarda el estado actual del formulario de la ecuación de búsqueda en localStorage.
 * Esto incluye los términos, operadores y las fuentes seleccionadas.
 */
function guardarProgresoEcuacionBusqueda() {
    const container = document.getElementById('ecuacion-busqueda-container');
    if (!container) {
        console.warn("Contenedor de ecuación de búsqueda no encontrado para guardar.");
        return;
    }

    const rows = Array.from(container.querySelectorAll('.ecuacion-row')).map(row => {
        const inputs = row.querySelectorAll('input[type="text"], select');
        return {
            term: inputs[0] ? inputs[0].value : '',
            operator: inputs[1] ? inputs[1].value : 'AND'
        };
    });

    const sourcesContainer = document.querySelector('.fuentes-checkboxes');
    const selectedSources = sourcesContainer 
        ? Array.from(sourcesContainer.querySelectorAll('input[type="checkbox"]:checked')).map(cb => cb.value)
        : [];

    const state = {
        rows: rows,
        sources: selectedSources
    };

    try {
        localStorage.setItem('ecuacionBusquedaState', JSON.stringify(state));
        console.log("Progreso de la ecuación de búsqueda guardado.");
        // Marcar la actividad como completada al guardar
        marcarCompletada('modal-ecuacion-busqueda');
        // Opcional: mostrar una notificación al usuario
        // alert("Ecuación de búsqueda guardada.");
    } catch (error) {
        console.error("Error al guardar el estado de la ecuación de búsqueda:", error);
    }
}

// =======================================================================
// 3. MANIPULACIÓN DINÁMICA DE FILAS (TÉRMINOS)
// =======================================================================

/**
 * Agrega una nueva fila al formulario de la ecuación de búsqueda.
 * @param {boolean} [animate=true] - Si la nueva fila debe aparecer con una animación.
 * @returns {HTMLElement} El elemento de la fila recién creada.
 */
function agregarFilaEcuacion(animate = true) {
    const container = document.getElementById('ecuacion-busqueda-container');
    if (!container) {
        console.error("El contenedor para la ecuación de búsqueda no se encuentra.");
        return null;
    }

    const newRow = document.createElement('div');
    newRow.className = 'ecuacion-row';
    if (animate) {
        newRow.classList.add('new-row-animation');
    }

    newRow.innerHTML = `
        <div class="input-group">
            <input type="text" class="form-control" placeholder="Ingrese término de búsqueda">
            <select class="form-control">
                <option value="AND">AND</option>
                <option value="OR">OR</option>
                <option value="NOT">NOT</option>
            </select>
        </div>
        <button type="button" class="btn-icon" data-action="eliminarFilaEcuacion" title="Eliminar término">
            <i class="fas fa-trash"></i>
        </button>
    `;

    container.appendChild(newRow);

    // Listener para el botón de eliminar de esta fila específica
    const deleteButton = newRow.querySelector('[data-action="eliminarFilaEcuacion"]');
    deleteButton.addEventListener('click', () => eliminarFilaEcuacion(deleteButton));

    return newRow;
}

/**
 * Elimina una fila del formulario de la ecuación de búsqueda, activado por el botón de eliminar.
 * @param {HTMLElement} button - El botón de eliminar que fue presionado.
 */
function eliminarFilaEcuacion(button) {
    const row = button.closest('.ecuacion-row');
    if (row) {
        row.classList.add('row-remove-animation');
        // Esperar a que la animación de salida termine antes de eliminar el elemento
        row.addEventListener('animationend', () => {
            row.remove();
        });
    }
}

// =======================================================================
// 4. LÓGICA DE CONSTRUCCIÓN Y EJECUCIÓN DE LA BÚSQUEDA
// =======================================================================

/**
 * Construye la cadena de consulta final a partir de los términos y operadores del formulario.
 * @returns {string} La consulta booleana formateada.
 */
function construirConsulta() {
    const container = document.getElementById('ecuacion-busqueda-container');
    if (!container) return '';

    const rows = container.querySelectorAll('.ecuacion-row');
    let queryParts = [];

    rows.forEach((row, index) => {
        const termInput = row.querySelector('input[type="text"]');
        const operatorSelect = row.querySelector('select');
        const term = termInput.value.trim();

        if (term) {
            // Si no es el primer término, añadir el operador del término ANTERIOR.
            if (index > 0) {
                const prevRow = rows[index - 1];
                const prevOperator = prevRow.querySelector('select').value;
                queryParts.push(prevOperator);
            }
            // Añadir el término actual (entre paréntesis si contiene espacios)
            queryParts.push(term.includes(' ') ? `(${term})` : term);
        }
    });

    return queryParts.join(' ');
}

/**
 * Orquesta la ejecución de la búsqueda: construye la consulta, la valida y la envía al backend.
 * Actualiza la UI principal con los resultados.
 */
async function ejecutarBusquedaDesdeEcuacion() {
    const finalQuery = construirConsulta();
    const queryInput = document.getElementById('query');
    
    if (!finalQuery) {
        alert("La ecuación de búsqueda está vacía. Por favor, añada al menos un término.");
        return;
    }

    // Asignar la consulta construida al campo de búsqueda principal
    if (queryInput) {
        queryInput.value = finalQuery;
    }

    // Obtener las fuentes seleccionadas dentro del modal
    const sourcesContainer = document.querySelector('#modal-ecuacion-busqueda .fuentes-checkboxes');
    const selectedSources = sourcesContainer 
        ? Array.from(sourcesContainer.querySelectorAll('input[type="checkbox"]:checked'))
        : [];

    if (selectedSources.length === 0) {
        alert("Por favor, seleccione al menos una fuente de datos.");
        return;
    }

    // Marcar los checkboxes correspondientes en la página principal
    const mainSources = document.querySelectorAll('input[name="fuentes[]"]');
    mainSources.forEach(cb => {
        cb.checked = selectedSources.some(s => s.value === cb.value);
    });

    // Cerrar el modal y ejecutar la búsqueda principal
    cerrarModal();
    
    // Pequeña demora para asegurar que el modal se cierre visualmente antes de la búsqueda
    setTimeout(() => {
        const buscarBtn = document.getElementById('buscarBtn');
        if (buscarBtn) {
            buscarBtn.click(); // Simula el clic en el botón de búsqueda principal
        } else {
            console.error("No se encontró el botón de búsqueda principal ('buscarBtn').");
        }
    }, 200);
    
    // Guardar el estado antes de salir
    guardarProgresoEcuacionBusqueda();
}

function continuarEcuacionBusqueda() {
    // Cierra el modal actual y abre el de la ecuación de búsqueda.
    cerrarModal();
    abrirModal('modal-ecuacion-busqueda');
}

/**
 * Autellena la ecuación de búsqueda con datos del Árbol de Objetivos.
 */
function autollenarEcuacionDesdeObjetivos() {
    const arbolDataJSON = localStorage.getItem('arbolObjetivos');
    if (!arbolDataJSON) {
        alert("No se encontraron datos del Árbol de Objetivos. Por favor, guarde su progreso en esa sección primero.");
        return;
    }

    try {
        const arbolData = JSON.parse(arbolDataJSON);
        const terminos = [];

        if (arbolData.objetivo_central) {
            terminos.push(arbolData.objetivo_central);
        }

        if (arbolData['obj_esp[]'] && Array.isArray(arbolData['obj_esp[]'])) {
            terminos.push(...arbolData['obj_esp[]']);
        }

        if (terminos.length === 0) {
            alert("El Árbol de Objetivos no contiene un objetivo central o específicos para importar.");
            return;
        }

        const container = document.getElementById('ecuacion-busqueda-container');
        if (!container) {
            console.error("El contenedor de la ecuación de búsqueda no se encontró.");
            return;
        }

        // Limpiar el contenedor
        container.innerHTML = '';

        // Añadir los términos al formulario
        terminos.forEach((termino, index) => {
            if (termino.trim()) {
                const newRow = agregarFilaEcuacion(true);
                const inputs = newRow.querySelectorAll('input[type="text"], select');
                inputs[0].value = termino.trim();
                if (index < terminos.length - 1) {
                    inputs[1].value = 'OR';
                }
            }
        });

        alert("La ecuación de búsqueda ha sido actualizada con los objetivos del árbol.");

    } catch (error) {
        console.error("Error al procesar los datos del Árbol de Objetivos:", error);
        alert("Ocurrió un error al importar los datos del Árbol de Objetivos.");
    }
}

// Exponer la función al scope global para que data-action funcione
window.autollenarEcuacionDesdeObjetivos = autollenarEcuacionDesdeObjetivos;

// --- IMPLEMENTACIÓN DE BOTONES DEL FOOTER ---

/**
 * Guarda el progreso del formulario de la ecuación de búsqueda.
 */
function guardarProgresoSuper() {
    guardarProgresoEcuacionBusqueda();
    alert("Progreso guardado con éxito.");
}

/**
 * Genera un PDF del contenido del modal de la ecuación de búsqueda.
 */
async function imprimirEcuacionPDF() {
    if (typeof window.jspdf === 'undefined' || typeof html2canvas === 'undefined') {
        alert('No se pueden generar PDFs. Faltan las librerías jsPDF o html2canvas.');
        return;
    }

    const { jsPDF } = window.jspdf;
    const modalBody = document.querySelector('#modal-ecuacion-busqueda .modal-body-super');
    if (!modalBody) {
        alert("Error: No se encontró el contenido del modal para exportar.");
        return;
    }

    const spinner = document.createElement('div');
    spinner.className = 'arbol-notification info';
    spinner.textContent = 'Generando PDF, por favor espere...';
    document.body.appendChild(spinner);

    try {
        const canvas = await html2canvas(modalBody, { scale: 2, useCORS: true, backgroundColor: '#FFFFFF' });
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF({ orientation: 'p', unit: 'px', format: 'a4' });
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const ratio = pdfWidth / canvas.width;
        const scaledImgHeight = canvas.height * ratio;
        pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, scaledImgHeight);
        pdf.save('ecuacion-de-busqueda.pdf');
    } catch (error) {
        console.error("Error al generar el PDF:", error);
        alert("Ocurrió un error al generar el PDF.");
    } finally {
        spinner.remove();
    }
}

/**
 * Guarda el progreso y navega al siguiente modal de tendencias y prospectiva.
 */
function tendenciasyprospectiva() {
    guardarProgresoEcuacionBusqueda();
    cerrarModal();
    abrirModal('modal-tendencias');
}

// Exponer las nuevas funciones al scope global
window.guardarProgresoSuper = guardarProgresoSuper;
window.imprimirEcuacionPDF = imprimirEcuacionPDF;
window.tendenciasyprospectiva = tendenciasyprospectiva;