// ========================================================================
// 1. VARIABLES GLOBALES
// ========================================================================

let activeAutoSaveInterval = null;
let publicacionesSeleccionadas = [];
let resultadosBusquedaPrincipal = [];
let seleccionPrincipal = {};
let bgNetworkInitialized = false;

// PROGRESO GLOBAL
let ACTIVIDADES = [];
let progresoActividades = {};
// Carga el estado de avance de actividades desde localStorage con tolerancia a errores.
function cargarProgreso() {
    try {
        const saved = localStorage.getItem('progresoActividades');
        progresoActividades = saved ? JSON.parse(saved) : {};
    } catch { progresoActividades = {}; }
}
// Persiste el progreso de actividades en localStorage.
function guardarProgreso() {
    localStorage.setItem('progresoActividades', JSON.stringify(progresoActividades));
}
function actividadesTotales() { return ACTIVIDADES.length; }
// Retorna la cantidad de actividades marcadas como completadas.
function actividadesCompletadas() {
    return ACTIVIDADES.reduce((acc, id) => acc + (progresoActividades[id] ? 1 : 0), 0);
}
// Refresca la barra de progreso global según el estado actual y persistido.
function actualizarBarraProgreso() {
    const fill = document.querySelector('#global-progress .progress-fill');
    const countEl = document.getElementById('progress-count');
    const totalEl = document.getElementById('progress-total');
    const total = actividadesTotales();
    const done = actividadesCompletadas();
    if (totalEl) totalEl.textContent = String(total);
    if (countEl) countEl.textContent = String(done);
    if (fill) fill.style.width = `${total ? Math.round((done/total)*100) : 0}%`;
}
// Marca una actividad (identificada por ID de modal) como completada y actualiza el estado.
function marcarCompletada(modalId) {
    if (!ACTIVIDADES.includes(modalId)) return;
    progresoActividades[modalId] = true;
    guardarProgreso();
    actualizarBarraProgreso();
}
// Marca una actividad (identificada por ID de modal) como pendiente y actualiza el estado.
function marcarPendiente(modalId) {
    if (!ACTIVIDADES.includes(modalId)) return;
    progresoActividades[modalId] = false;
    guardarProgreso();
    actualizarBarraProgreso();
}

//Variables para los gráficos
let arbolProblemasNetwork, arbolObjetivosNetwork, tosNetwork, mapaTrayectoriaNetwork, 
    vesterBubbleChart, graficoPonderacion, graficoDispersion, chartAporte, 
    chartMadurez, mapaProduccionChart, redColaboracionNetwork, graficoInstituciones, 
    graficoAutores, graficoJournals, graficoPaisesJournal, graficoProgresoBitacora, 
    ganttChart, graficoAporteRanking, graficoMadurezAporte, prismaNetwork;
    
// Variables para el fondo animado
let canvas, ctx;
let nodes = [];

// ========================================================================
// 2. INICIALIZACIÓN PRINCIPAL Y MANEJADOR DE EVENTOS GLOBAL
// ========================================================================

document.addEventListener('DOMContentLoaded', () => {
    console.log("✅ main.js inicializado — Listeners unificados cargados.");

    initBgNetwork();
    cargarProgreso();
    // Detecta automáticamente todas las actividades (modales) presentes en el DOM
    ACTIVIDADES = Array.from(document.querySelectorAll('.modal-bg[id]')).map(el => el.id);
    actualizarBarraProgreso();
    
    const savedSelection = localStorage.getItem('publicacionesSeleccionadas');
    if (savedSelection) {
        try {
            publicacionesSeleccionadas = JSON.parse(savedSelection);
        } catch (e) {
            console.error("Error al cargar publicaciones seleccionadas:", e);
        }
    }

    const yearSpan = document.getElementById('y');
    if (yearSpan) yearSpan.textContent = new Date().getFullYear();

    document.getElementById('buscarBtn')?.addEventListener('click', buscar);

    // Al abrir un modal, si no está completado, mantenerlo pendiente explícitamente
    document.addEventListener('modalOpened', (ev) => {
        const { modalId } = ev.detail || {};
        if (modalId && ACTIVIDADES.includes(modalId) && !progresoActividades[modalId]) {
            marcarPendiente(modalId);
        }
    });

    // MANEJADOR DE EVENTOS GLOBAL
 document.body.addEventListener('click', function(e) {
        const targetButton = e.target.closest('button');
        if (!targetButton) return;

        // Lógica para ABRIR modales
        const modalTarget = targetButton.dataset.modalTarget;
        if (modalTarget) {
            e.preventDefault();
            const modalId = modalTarget.replace(/^#/, '');
            abrirModal(modalId);
            return;
        }

        // Lógica para CERRAR modales
        if (targetButton.hasAttribute('data-modal-close')) {
            e.preventDefault();
            cerrarModal();
            return;
        }

        // Hook de acciones que marcan actividades como completadas
        const parentModal = targetButton.closest('.modal-bg');
        const modalId = parentModal?.id;
        const accion = targetButton.dataset.action || '';
        const texto = (targetButton.textContent || '').toLowerCase();
        const esAccionClave = /guardar|exportar|generar pdf|siguiente|continuar|iniciar análisis/i.test(accion) ||
                               /guardar|exportar|pdf|siguiente|continuar/.test(texto);
        if (modalId && esAccionClave) {
            marcarCompletada(modalId);
        }

  // Lógica para ACCIONES INTERNAS (data-action)
        const actionName = targetButton.dataset.action;
        if (actionName) {
            e.preventDefault();
            if (typeof window[actionName] === 'function') {
                try {
                    window[actionName]();
                } catch (error) {
                    console.error(`Error al ejecutar la acción "${actionName}":`, error);
                }
            } else {
                console.warn(`Advertencia: La función "${actionName}" no está definida.`);
            }
        }
    });

    // MANEJADOR ESPECIAL PARA ACORDEÓN DE FUENTES
    document.body.addEventListener('click', function(e) {
        // Usamos .closest() para encontrar el header del acordeón, sin importar qué elemento interno se clickeó
        const accordionHeader = e.target.closest('.acc-header[data-action="toggleAccordion"]');
        
        if (accordionHeader) {
            e.preventDefault(); // Prevenir cualquier acción por defecto
            
            const item = accordionHeader.closest('.acc-item');
            if (!item) return; // Salir si no se encuentra el contenedor del item

            // Alternar la clase 'open' que controla la visibilidad
            item.classList.toggle('open');

            const body = item.querySelector('.acc-body');
            if (!body) return;

            // Animar la altura para una apertura y cierre suave
            if (item.classList.contains('open')) {
                // Al abrir, la altura máxima se ajusta al contenido real
                body.style.maxHeight = body.scrollHeight + 'px';
            } else {
                // Al cerrar, se vuelve a la altura máxima de 0 definida en el CSS
                body.style.maxHeight = null;
            }
        }
    });
});

// 3. LÓGICA DE BÚSQUEDA CIENTÍFICA
// Ejecuta la búsqueda contra el backend con filtros seleccionados y gestiona la UI de carga/errores.
async function buscar() {
    seleccionPrincipal = {};
    actualizarVisibilidadPanel();

    const query = document.getElementById('query').value;
    const maxResults = document.getElementById('maxResults').value;
    const fuentesSeleccionadas = Array.from(document.querySelectorAll('input[name="fuentes[]"]:checked')).map(cb => cb.value);

    if (!query.trim() || fuentesSeleccionadas.length === 0) {
        alert("Debes ingresar una consulta y seleccionar al menos una fuente.");
        return;
    }

    const resultadosContainer = document.getElementById('resultados-container');
    const tbody = document.getElementById('tabla-resultados').querySelector('tbody');
    const loadingSpinner = document.getElementById('loading-spinner');

    resultadosContainer.style.display = 'none';
    tbody.innerHTML = '';
    loadingSpinner.style.display = 'block';

    try {
        const params = new URLSearchParams({ query: query, maxResults: maxResults });
        fuentesSeleccionadas.forEach(f => params.append('fuentes[]', f));
        const response = await fetch(`/buscar?${params.toString()}`);

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({ error: `Error del servidor: ${response.status}` }));
            throw new Error(errorData.error || `Error del servidor: ${response.status}`);
        }
        resultadosBusquedaPrincipal = await response.json();
        mostrarResultados(resultadosBusquedaPrincipal);
    } catch (error) {
        console.error("Error en la búsqueda: ", error);
        tbody.innerHTML = `<tr><td colspan="13">Error al realizar la búsqueda: ${error.message}</td></tr>`;
    } finally {
        loadingSpinner.style.display = 'none';
        resultadosContainer.style.display = 'block';
    }
}


// Renderiza la tabla de resultados y vincula checkboxes con la selección en memoria.
function mostrarResultados(resultados) {
    const tbody = document.getElementById('tabla-resultados').querySelector('tbody');
    const totalResultadosSpan = document.getElementById('total-resultados');
    tbody.innerHTML = '';

    if (!resultados || resultados.length === 0) {
        tbody.innerHTML = '<tr><td colspan="13">No se encontraron resultados.</td></tr>';
        totalResultadosSpan.textContent = '0';
    } else {
        totalResultadosSpan.textContent = resultados.length;
        resultados.forEach((item, idx) => {
            const tr = document.createElement('tr');
            const articleId = item.doi || item.id_openalex || `index-${idx}`;
            const escapedTitle = item.titulo ? String(item.titulo).replace(/'/g, "\\'") : '';

            tr.innerHTML = `
                <td><input type="checkbox" data-index="${idx}"></td>
                <td>${idx + 1}</td>
                <td title="${item.titulo || ''}">${item.titulo || 'Sin título'}</td>
                <td>${item.autores || 'Autor desconocido'}</td>
                <td>${item.fecha_publicacion || 'N/A'}</td>
                <td>${item.revista || 'N/A'}</td>
                <td>${item.citas !== 'N/A' ? item.citas : 'N/A'}</td>
                <td>${item.doi ? `<a href="https://doi.org/${item.doi}" target="_blank">${item.doi}</a>` : 'N/A'}</td>
                <td>${item.sjr || 'N/A'}</td>
                <td>${item.hindex || 'N/A'}</td>
                <td>${item.quartil || 'N/A'}</td>
                <td>${item.url ? `<a href="${item.url}" target="_blank">Ver</a>` : 'N/A'}</td>
                <td>
                    <button class="btn-icon" data-action="extraerBibliografia" data-article-id="${articleId}" data-title="${escapedTitle}" title="Extraer bibliografía">
                        <i class="fas fa-stream"></i>
                    </button>
                </td>
            `;
            tbody.appendChild(tr);

            // Listener para el checkbox (se maneja en actualizarSeleccionPrincipal)
            tr.querySelector('input[type="checkbox"]').addEventListener('change', (e) => actualizarSeleccionPrincipal(e.target, idx));
        });
    }
}

// Alterna la visibilidad del panel flotante según el número de artículos seleccionados.
function actualizarVisibilidadPanel() {
    const panel = document.getElementById('floating-action-panel');
    const contador = document.getElementById('floating-counter');
    if (!panel || !contador) return;

    const count = Object.keys(seleccionPrincipal).length;
    contador.textContent = count;
    panel.classList.toggle('visible', count > 0);
}

// Reinicia la investigación y limpia también la barra de progreso global
// Limpia progreso, selección y UI para reiniciar el flujo de investigación desde cero.
function reiniciarInvestigacion() {
    try {
        // Limpia progreso de actividades y actualiza la barra
        localStorage.removeItem('progresoActividades');
        progresoActividades = {};
        actualizarBarraProgreso();

        // Limpia selección y datos de búsqueda almacenados
        localStorage.removeItem('publicacionesSeleccionadas');
        seleccionPrincipal = {};
        resultadosBusquedaPrincipal = [];
        actualizarVisibilidadPanel();

        // Limpia UI de resultados si están presentes
        const resultadosContainer = document.getElementById('resultados-container');
        const tbody = document.querySelector('#tabla-resultados tbody');
        const totalResultadosSpan = document.getElementById('total-resultados');
        if (tbody) tbody.innerHTML = '';
        if (totalResultadosSpan) totalResultadosSpan.textContent = '0';
        if (resultadosContainer) resultadosContainer.style.display = 'none';

        // Opcional: limpiar campos de entrada de la búsqueda
        const query = document.getElementById('query');
        const maxResults = document.getElementById('maxResults');
        if (query) query.value = '';
        if (maxResults) maxResults.value = '10';

        console.log('Investigación reiniciada. Progreso y datos temporales limpiados.');
    } catch (e) {
        console.error('Error al reiniciar investigación:', e);
    }
}

// ========================================================================
// 4. GESTIÓN DE MODALES
// ========================================================================

// Abre un modal por ID y emite el evento 'modalOpened' para lógica asociada.
function abrirModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('show');
        document.dispatchEvent(new CustomEvent('modalOpened', { detail: { modalId } }));
    } else {
        console.error(`Error: No se encontró el modal con ID "${modalId}"`);
    }
}

// Cierra todos los modales actualmente visibles.
function cerrarModal() {
    document.querySelectorAll('.modal-bg.show').forEach(modal => {
        modal.classList.remove('show');
    });
}

// Mapea ID de modal a su función de guardado correspondiente, si aplica.
function getSaveFunctionForModal(modalId) {
    const map = {
        'modal-arbol-problemas': guardarProgresoArbol,
        'modal-arbol-objetivos': guardarProgresoArbolObjetivos,
        'modal-ecuacion-EcuacionBusqueda': guardarProgresoEcuacionBusqueda,
    };
    return map[modalId];
}

// 5. LÓGICA DE SELECCIÓN DE ARTÍCULOS
// Añade o elimina artículos de la selección principal, limitada a 5 elementos.
function actualizarSeleccionPrincipal(checkbox, index) {
    const articulo = resultadosBusquedaPrincipal[index];
    if (!articulo) return;

    const key = articulo.id || articulo.doi || `index-${index}`;
    if (checkbox.checked) {
        if (Object.keys(seleccionPrincipal).length < 5) {
            seleccionPrincipal[key] = articulo;
        } else {
            alert("Solo puede seleccionar un máximo de 5 artículos para el análisis inicial.");
            checkbox.checked = false;
        }
    } else {
        delete seleccionPrincipal[key];
    }
    actualizarVisibilidadPanel();
}


// Persiste la selección actual y abre el Árbol de Problemas para iniciar el análisis guiado.
function iniciarAutollenadoDesdeSeleccion() {
    const seleccionArray = Object.values(seleccionPrincipal);
    if (seleccionArray.length === 0) {
        alert("No ha seleccionado ningún artículo.");
        return;
    }

    localStorage.setItem('publicacionesSeleccionadas', JSON.stringify(seleccionArray));
    window.publicacionesSeleccionadas = seleccionArray;

    console.log(`${seleccionArray.length} artículos guardados. Se abrirá el Árbol de Problemas para iniciar el análisis.`);
    document.getElementById('floating-action-panel')?.classList.remove('visible');
    abrirModal('modal-arbol-problemas');
}

// 6. FONDO ANIMADO
// Inicializa una única vez el fondo animado de red y observa redimensionamientos.
function initBgNetwork() {
    if (bgNetworkInitialized) return;
    canvas = document.getElementById('bg-network');
    if (!canvas) return;
    ctx = canvas.getContext('2d');

    let resizeTimeout;
    const resizeObserver = new ResizeObserver(() => {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => setupNetwork(), 200);
    });
    resizeObserver.observe(document.body);

    setupNetwork();
    animateBgNetwork();
    bgNetworkInitialized = true;
}

// Configura el canvas y genera nodos con posiciones/velocidades aleatorias en función del tamaño.
function setupNetwork() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = document.body.scrollHeight;
    nodes.length = 0; // Esta línea ahora funcionará correctamente

    const count = Math.min(80, Math.floor((canvas.width * canvas.height) / 20000));
    for (let i = 0; i < count; i++) {
        nodes.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            vx: Math.random() * 0.3 - 0.15,
            vy: Math.random() * 0.3 - 0.15
        });
    }
}

// Obtiene el color de línea desde variables CSS para respetar el tema actual.
function getLineColor() {
    return getComputedStyle(document.documentElement).getPropertyValue('--line') || 'rgba(127, 127, 127, 0.25)';
}

// Dibuja conexiones atenuadas entre nodos cercanos y los puntos en el canvas.
function drawBgNetwork() {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const lineColor = getLineColor();

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = lineColor;
    
    for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
            const dist = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
            if (dist < 250) {
                ctx.globalAlpha = 1 - (dist / 250);
                ctx.beginPath();
                ctx.moveTo(nodes[i].x, nodes[i].y);
                ctx.lineTo(nodes[j].x, nodes[j].y);
                ctx.stroke();
            }
        }
    }
    ctx.globalAlpha = 1.0;
    
    ctx.fillStyle = lineColor;
    nodes.forEach(node => {
        ctx.beginPath();
        ctx.arc(node.x, node.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
    });
}

// Actualiza la posición de cada nodo con rebote en bordes y re-renderiza en bucle.
function animateBgNetwork() {
    if (!nodes || !canvas) return;
    nodes.forEach(node => {
        node.x += node.vx;
        node.y += node.vy;
        if (node.x < 0 || node.x > canvas.width) node.vx *= -1;
        if (node.y < 0 || node.y > canvas.height) node.vy *= -1;
    });
    drawBgNetwork();
    requestAnimationFrame(animateBgNetwork);
}

// 7. FUNCIONES DE APERTURA (POR COMPATIBILIDAD)
function abrirModalArbolProblemas() { abrirModal('modal-arbol-problemas'); }
function abrirModalArbolObjetivos() { abrirModal('modal-arbol-objetivos'); }
function abrirModalPonderacionObjetivos() { abrirModal('modal-ponderacion'); }
function abrirModalEcuacionBusqueda() { abrirModal('modal-ecuacion-busqueda'); }
function abrirModalTendencias() { abrirModal('modal-tendencias'); }
function abrirModalVigilanciaTecnologica() { abrirModal('modal-vigilancia-tecnologica'); }
function abrirModalProduccionCientifica() { abrirModal('modal-produccion-cientifica'); }
function abrirModalToS() { abrirModal('modal-ToS'); }
function abrirModalTabulada() { abrirModal('modal-tabulada'); }
function abrirModalMetodologia() { abrirModal('modal-metodologia'); } 
function abrirModalPrisma() { abrirModal('modal-prisma');}
function abrirModalIdeacion() { abrirModal('modal-ideacion'); }
function abrirModalVester() { abrirModal('modal-vester'); }
function abrirModalMapaEstrategico() { abrirModal('modal-mapa-estrategico'); }
function abrirModalAporte() { abrirModal('modal-aporte'); }
function abrirModalMadurez() { abrirModal('modal-madurez'); }
function abrirModalCalificacionFinal() { abrirModal('modal-calificacion-final'); }
function abrirModalBitacora() { abrirModal('modal-bitacora'); }
function abrirModalColaboracion() { abrirModal('modal-colaboracion'); }
function abrirModalPatentes() { abrirModal('modal-patentes'); }
function abrirModalEntidades() { abrirModal('modal-entidades'); }
function abrirModalJournal() { abrirModal('modal-journal'); }


// --- Funciones para el panel flotante ---
// Placeholder: exportar selección a CSV (pendiente de implementación).
function exportarComparacionCSV() {
    const seleccionArray = Object.values(seleccionPrincipal);
    if (seleccionArray.length === 0) {
        alert("No hay artículos seleccionados para exportar.");
        return;
    }
    alert(`Funcionalidad para exportar ${seleccionArray.length} artículos a CSV (no implementada).`);
    console.log("Artículos para exportar:", seleccionArray);
}

// Placeholder: exportar selección como imagen (pendiente de implementación).
function exportarComparacionImagen() {
    const seleccionArray = Object.values(seleccionPrincipal);
    if (seleccionArray.length === 0) {
        alert("No hay artículos seleccionados para exportar.");
        return;
    }
    alert(`Funcionalidad para exportar ${seleccionArray.length} artículos como imagen (no implementada).`);
    console.log("Artículos para exportar:", seleccionArray);
}


