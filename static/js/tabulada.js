/* ========================================================================
   TABULADA (Versión Profesional con Selección de Artículos)
   ======================================================================== */

// Variable para almacenar todos los resultados de la búsqueda actual
let todosLosResultados = []; 

// Listener que se activa cuando se abre ESTE modal específico desde main.js
document.addEventListener('modalOpened', function(e) {
    if (e.detail.modalId === 'modal-tabulada') {
        autollenarTabulada();
        actualizarVistaSeleccion(); // Asegura que el "carrito" de selección esté actualizado al abrir
    }
});

// ----------------- Autollenado Inteligente del campo de búsqueda -----------------
function autollenarTabulada() {
    const dataEcuacion = localStorage.getItem('ecuacionSuper');
    if (dataEcuacion) {
        try {
            const ecuacion = JSON.parse(dataEcuacion);
            const keywordsPart = (ecuacion.keywords || [])
                .map(k => {
                    const terms = [k.term, ...(k.syns || '').split(',')].map(s => s.trim()).filter(Boolean);
                    return terms.length > 1 ? `(${terms.join(' OR ')})` : terms[0];
                })
                .filter(Boolean)
                .join(' AND ');
            const exclusionsPart = ecuacion.exclusions ? ` NOT (${ecuacion.exclusions.replace(/,/g, ' OR ')})` : '';
            document.getElementById('tabQuery').value = `${keywordsPart}${exclusionsPart}`;
        } catch(e) {
            console.error("Error al parsear datos de ecuación:", e);
        }
    }
}

// ----------------- Búsqueda Principal -----------------
async function buscarTabulada() {
    const query = document.getElementById('tabQuery').value.trim();
    if (!query) return alert('Por favor, ingrese una consulta.');

    document.getElementById('tabLoading').style.display = 'flex';
    document.querySelector('#tablaResultados tbody').innerHTML = '';
    document.getElementById('tabCounter').textContent = '0';
    todosLosResultados = [];
    
    // Limpiar selección previa al hacer una nueva búsqueda
    publicacionesSeleccionadas = [];
    actualizarVistaSeleccion();
    
    const fuentes = [...document.querySelectorAll('#tabulada-fuentes-grid input:checked')].map(cb => cb.value);
    
    const promesas = fuentes.map(fuente => fetchSource(fuente, query).catch(e => {
        console.error(`Error en la fuente ${fuente}:`, e);
        return []; // Devolver array vacío en caso de error para no detener las demás
    }));

    const resultadosPorFuente = await Promise.all(promesas);
    // Usamos un Set para eliminar duplicados basados en el título
    const resultadosUnicos = Array.from(new Map([].concat(...resultadosPorFuente).map(item => [item.titulo, item])).values());
    
    renderTable(resultadosUnicos);
    generarNubePalabras(resultadosUnicos);
    document.getElementById('tabLoading').style.display = 'none';
}

// ----------------- Lógica de Fetching (simplificada, puedes añadir más) -----------------
async function fetchSource(src, q) {
    // ... (Esta función se mantiene como la tenías, es correcta)
    const urls = {
        openalex: `https://api.openalex.org/works?per_page=25&search=${encodeURIComponent(q)}`,
        semantic: `https://api.semanticscholar.org/graph/v1/paper/search?limit=25&query=${encodeURIComponent(q)}&fields=title,authors,year,venue,citationCount,externalIds`,
        crossref: `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(q)}&rows=25`
    };
    if (!urls[src]) return [];

    const res = await fetch(urls[src]);
    const json = await res.json();
    
    // Aquí puedes añadir los parsers para cada fuente, como en tu backend
    if (src === 'openalex') {
        return (json.results || []).map(w => ({
            id: w.id, titulo: w.title, autores: (w.authorships || []).map(a => a.author.display_name).join(', '),
            year: w.publication_year, fuente: w.host_venue?.display_name || 'OpenAlex', citas: w.cited_by_count
        }));
    } else if (src === 'semantic') {
        return (json.data || []).map(p => ({
            id: p.paperId, titulo: p.title, autores: (p.authors || []).map(a => a.name).join(', '),
            year: p.year, fuente: p.venue || 'Semantic Scholar', citas: p.citationCount
        }));
    }
     // ... Añadir más parsers aquí
    return [];
}


// ----------------- Renderizado y UI -----------------
function renderTable(rows) {
    todosLosResultados = rows; // Guardar los resultados completos para la selección
    const tbody = document.querySelector('#tablaResultados tbody');
    tbody.innerHTML = '';
    
    rows.forEach((row, index) => {
        const tr = document.createElement('tr');
        const isChecked = publicacionesSeleccionadas.some(p => p.id === row.id) ? 'checked' : '';
        tr.innerHTML = `
            <td><input type="checkbox" onchange="seleccionarArticulo(this, ${index})" ${isChecked}></td>
            <td title="${row.titulo}">${row.titulo || 'Sin Título'}</td>
            <td>${(row.autores || 'N/A').substring(0, 50)}</td>
            <td>${row.year || 'N/A'}</td>
            <td>${(row.fuente || 'N/A').substring(0, 40)}</td>
            <td>${row.citas || 0}</td>
        `;
        tbody.appendChild(tr);
    });
    document.getElementById('tabCounter').textContent = rows.length;
}

// ----------------- Carrito de Selección -----------------
function seleccionarArticulo(checkbox, index) {
    const articulo = todosLosResultados[index];
    if (checkbox.checked) {
        if (!publicacionesSeleccionadas.some(p => p.id === articulo.id)) {
            if (publicacionesSeleccionadas.length < 5) {
                publicacionesSeleccionadas.push(articulo);
            } else {
                alert("Solo puede seleccionar un máximo de 5 artículos.");
                checkbox.checked = false;
            }
        }
    } else {
        publicacionesSeleccionadas = publicacionesSeleccionadas.filter(p => p.id !== articulo.id);
    }
    actualizarVistaSeleccion();
}

function actualizarVistaSeleccion() {
    const lista = document.getElementById('listaSeleccionados');
    const contador = document.getElementById('seleccionCounter');
    const btnGuardar = document.getElementById('btnGuardarSeleccion');

    if (!lista || !contador || !btnGuardar) return;

    lista.innerHTML = '';
    
    if (publicacionesSeleccionadas.length > 0) {
        publicacionesSeleccionadas.forEach(articulo => {
            const li = document.createElement('li');
            li.textContent = articulo.titulo;
            lista.appendChild(li);
        });
    } else {
        lista.innerHTML = '<li class="placeholder">Seleccione artículos de la tabla.</li>';
    }

    contador.textContent = publicacionesSeleccionadas.length;
    btnGuardar.disabled = publicacionesSeleccionadas.length === 0;
}

function guardarSeleccionPrincipal() {
    if (publicacionesSeleccionadas.length === 0) {
        return alert("No ha seleccionado ningún artículo.");
    }
    
    // Guardamos en localStorage para persistencia
    localStorage.setItem('publicacionesSeleccionadas', JSON.stringify(publicacionesSeleccionadas));
    
    alert(`${publicacionesSeleccionadas.length} artículos guardados. Ya puede usar el autollenado en los otros modales (ej. Árbol de Problemas).`);
    cerrarModal();
}

// ----------------- Análisis Visual: Nube de Palabras -----------------
function generarNubePalabras(rows) {
    // ... (Esta función se mantiene como la tenías, es correcta)
}

// ----------------- Funciones de Ordenado y Exportación -----------------
function sortTable(col) {
    // ... (Esta función se mantiene como la tenías, es correcta)
}

function exportCSV() {
    // ... (Esta función se mantiene como la tenías, es correcta)
}

function exportExcel() {
    // ... (Esta función se mantiene como la tenías, es correcta)
}




/**
 * Exporta una captura de la tabla a un archivo PDF.
 * Requiere las librerías jsPDF y html2canvas.
 */
async function exportPDF() {
    const tbl = document.getElementById('tablaResultados');
    if (tbl.rows.length <= 1) return alert("No hay datos para exportar.");

    if (typeof jsPDF === 'undefined' || typeof html2canvas === 'undefined') {
        alert("Las librerías para exportar a PDF no están cargadas.");
        return;
    }

    const { jsPDF } = window.jspdf;
    const canvas = await html2canvas(tbl);
    const imgData = canvas.toDataURL('image/png');
    
    // Usar formato apaisado (landscape) para tablas anchas
    const pdf = new jsPDF('l', 'mm', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
    
    pdf.addImage(imgData, 'PNG', 10, 10, pdfWidth - 20, pdfHeight);
    pdf.save('tabulada.pdf'); 
    };

function guardarProgresoTabulada() {
    // Tu lógica para guardar los datos de la tabulación
    console.log("Guardando progreso de la tabulación...");

    // Ejemplo de implementación:
    const formData = new FormData(document.getElementById('form-ideacion'));
    const datos = Object.fromEntries(formData.entries());
    localStorage.setItem('tabulacion', JSON.stringify(datos));

    return true;
}

console.log("✅ main.js cargado - guardarProgresoTabulada definida:", 
            typeof guardarProgresoTabulada === 'function');