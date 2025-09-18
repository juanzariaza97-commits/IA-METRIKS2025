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
    // Usamos un Map para eliminar duplicados basados en el título
    const resultadosUnicos = Array.from(new Map([].concat(...resultadosPorFuente).map(item => [item.titulo, item])).values());
    
    renderTable(resultadosUnicos);
    generarNubePalabras(resultadosUnicos);
    document.getElementById('tabLoading').style.display = 'none';
}

// ----------------- Lógica de Fetching (simplificada, puedes añadir más) -----------------
async function fetchSource(src, q) {
    const urls = {
        openalex: `https://api.openalex.org/works?per_page=25&search=${encodeURIComponent(q)}`,
        semantic: `https://api.semanticscholar.org/graph/v1/paper/search?limit=25&query=${encodeURIComponent(q)}&fields=title,authors,year,venue,citationCount,externalIds`,
        crossref: `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(q)}&rows=25`
    };
    if (!urls[src]) return [];

    const res = await fetch(urls[src]);
    const json = await res.json();
    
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

// ----------------- Análisis Visual: Nube de Palabras -----------------
function generarNubePalabras(rows) {
    // Implementation was missing, so it's left empty
}

// ----------------- Funciones de Ordenado y Exportación -----------------
function sortTable(col) {
    // Implementation was missing, so it's left empty
}

function exportarTabuladaCSV() {
    if (todosLosResultados.length === 0) return alert("No hay datos para exportar.");
    
    const headers = Object.keys(todosLosResultados[0]);
    const csvRows = [
        headers.join(','),
        ...todosLosResultados.map(row => 
            headers.map(fieldName => JSON.stringify(row[fieldName])).join(',')
        )
    ];
    
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'resultados_tabulados.csv';
    a.click();
    URL.revokeObjectURL(url);
}

function guardarTabulada() {
    if (publicacionesSeleccionadas.length === 0) {
        return alert("No ha seleccionado ningún artículo para guardar.");
    }
    localStorage.setItem('publicacionesSeleccionadas', JSON.stringify(publicacionesSeleccionadas));
    alert(`${publicacionesSeleccionadas.length} artículos guardados con éxito.`);
}

async function imprimirTabuladaPDF() {
    const tbl = document.getElementById('tablaResultados');
    if (tbl.rows.length <= 1) return alert("No hay datos para exportar.");

    if (typeof window.jspdf === 'undefined' || typeof html2canvas === 'undefined') {
        alert("Las librerías para exportar a PDF no están cargadas.");
        return;
    }

    const spinner = document.createElement('div');
    spinner.className = 'arbol-notification info';
    spinner.textContent = 'Generando PDF, por favor espere...';
    document.body.appendChild(spinner);

    try {
        const { jsPDF } = window.jspdf;
        const canvas = await html2canvas(tbl);
        const imgData = canvas.toDataURL('image/png');
        
        const pdf = new jsPDF('l', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
        
        pdf.addImage(imgData, 'PNG', 10, 10, pdfWidth - 20, pdfHeight);
        pdf.save('tabulada.pdf'); 
    } catch(e) {
        console.error("Error al generar PDF:", e);
        alert("Ocurrió un error al generar el PDF.");
    } finally {
        spinner.remove();
    }
}

function ContinuarMetodologia() {
    guardarTabulada();
    cerrarModal();
    abrirModalMetodologia();
}

window.exportarTabuladaCSV = exportarTabuladaCSV;
window.guardarTabulada = guardarTabulada;
window.imprimirTabuladaPDF = imprimirTabuladaPDF;
window.ContinuarMetodologia = ContinuarMetodologia;
