/* ========== TREE OF SCIENCE (Versión Profesional) ========== */

let physicsEnabled = true;
let allNodes = new vis.DataSet();
let allEdges = new vis.DataSet();

// Abrir 
function abrirModalToS() {
    document.getElementById('modal-tos').classList.add('show');
    if (!tosNetwork) {
        initToSNetwork();
    }
    autollenarToS();
}



// ----------------- INICIALIZACIÓN DEL GRÁFICO -----------------
function initToSNetwork() {
    const container = document.getElementById('tosNetwork');
    const data = { nodes: allNodes, edges: allEdges };
    const options = {
        physics: {
            enabled: physicsEnabled,
            solver: 'forceAtlas2Based',
            forceAtlas2Based: { gravitationalConstant: -50, centralGravity: 0.01, springLength: 100, springConstant: 0.08 }
        },
        nodes: {
            shape: 'dot',
            font: { color: '#ffffff', strokeWidth: 2, strokeColor: '#1a1a1a' },
            scaling: { label: { min: 12, max: 30 } }
        },
        edges: {
            width: 0.5,
            color: { inherit: 'from' },
            smooth: { type: 'continuous' }
        },
        interaction: {
            hover: true,
            navigationButtons: true,
            tooltipDelay: 200
        }
    };

    tosNetwork = new vis.Network(container, data, options);
    setupToSEvents();
}

function setupToSEvents() {
    tosNetwork.on('selectNode', event => {
        const { nodes } = event;
        if (nodes.length > 0) {
            const nodeId = nodes[0];
            const nodeData = allNodes.get(nodeId);
            const inspector = document.getElementById('tosInspector');
            inspector.innerHTML = `
                <h4>${nodeData.label}</h4>
                <p><strong>Tipo:</strong> ${nodeData.group || 'N/A'}</p>
                ${nodeData.year ? `<p><strong>Año:</strong> ${nodeData.year}</p>` : ''}
                ${nodeData.citations ? `<p><strong>Citas:</strong> ${nodeData.citations}</p>` : ''}
                ${nodeData.url ? `<a href="${nodeData.url}" target="_blank">Ver Fuente</a>` : ''}
            `;
        }
    });
}

// ----------------- AUTOLLENADO INTELIGENTE -----------------
function autollenarToS() {
    const dataVigilancia = JSON.parse(localStorage.getItem('vigilanciaTecnologica'));
    if (dataVigilancia && dataVigilancia.foco) {
        document.getElementById('tosQuery').value = dataVigilancia.foco;
    }
}

// ----------------- GENERACIÓN DEL MAPA DE CONOCIMIENTO -----------------
async function generarToS() {
    const query = document.getElementById('tosQuery').value.trim();
    if (!query) return alert('Por favor, ingrese un tema de investigación.');

    document.getElementById('tosSpinner').style.display = 'block';
    allNodes.clear();
    allEdges.clear();

    try {
        // Usaremos OpenAlex por su riqueza de datos
        const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per_page=50&sort=cited_by_count:desc`;
        const response = await fetch(url);
        const data = await response.json();
        const works = data.results || [];

        if (works.length === 0) {
            alert("No se encontraron resultados para este tema.");
            throw new Error("No results");
        }

        // --- Lógica de Estructura Jerárquica (Raíz, Tronco, Hojas) ---
        const years = works.map(w => w.publication_year).filter(Boolean);
        const minYear = Math.min(...years);
        const maxYear = Math.max(...years);
        const yearRange = maxYear - minYear;
        const trunkStartYear = minYear + yearRange * 0.3; // El 30% más antiguo es raíz
        const leafStartYear = minYear + yearRange * 0.8; // El 20% más nuevo es hoja

        const nodeMap = new Map();

        works.forEach(work => {
            let group, color;
            if (work.publication_year < trunkStartYear) {
                group = 'Raíces (Pasado)';
                color = '#c0392b'; // Rojo
            } else if (work.publication_year >= leafStartYear) {
                group = 'Hojas (Futuro)';
                color = '#27ae60'; // Verde
            } else {
                group = 'Tronco (Presente)';
                color = '#2980b9'; // Azul
            }

            nodeMap.set(work.id, {
                id: work.id,
                label: (work.title || 'Sin título').substring(0, 30) + '...',
                title: work.title, // Tooltip
                value: Math.log(work.cited_by_count + 1) * 5 + 5, // Tamaño basado en citas
                group: group,
                color: color,
                year: work.publication_year,
                citations: work.cited_by_count,
                url: work.doi || `https://openalex.org/${work.id}`
            });

            // Conectar artículos si comparten conceptos
            work.concepts.slice(0, 2).forEach(concept => {
                if (!nodeMap.has(concept.id)) {
                    nodeMap.set(concept.id, {
                        id: concept.id,
                        label: concept.display_name,
                        title: `Concepto: ${concept.display_name}`,
                        group: 'Conceptos',
                        color: '#f39c12', // Naranja
                        value: 5,
                    });
                }
                allEdges.add({ from: work.id, to: concept.id, length: 150 });
            });
        });

        allNodes.add(Array.from(nodeMap.values()));
        
        document.getElementById('tosStats').textContent = `${allNodes.length} nodos | ${allEdges.length} conexiones`;

    } catch (error) {
        console.error("Error al generar el ToS:", error);
    } finally {
        document.getElementById('tosSpinner').style.display = 'none';
        resetCamera();
    }
}


// ----------------- CONTROLES Y ANÁLISIS -----------------
function resetCamera() {
    if (tosNetwork) {
        tosNetwork.fit({ animation: true });
    }
}

function togglePhysics() {
    physicsEnabled = !physicsEnabled;
    tosNetwork.setOptions({ physics: { enabled: physicsEnabled } });
}

function analizarClustersToS() {
    if (tosNetwork && allNodes.length > 0) {
        tosNetwork.clusterByHubsize();
    }
}

function exportarToSJson() {
    if (allNodes.length === 0) return alert("No hay datos para exportar.");
    const dataToExport = {
        nodes: allNodes.get({ returnType: "Array" }),
        edges: allEdges.get({ returnType: "Array" })
    };
    const blob = new Blob([JSON.stringify(dataToExport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tree_of_science.json';
    a.click();
    URL.revokeObjectURL(url);
}

// ----------------- FUNCIONES DE BOTONES -----------------

function guardarProgresoToS() {
    if (allNodes.length === 0) {
        console.log("No hay datos del grafo para guardar.");
        alert("No se ha generado ningún grafo para guardar.");
        return;
    }
    const data = {
        query: document.getElementById('tosQuery').value,
        nodes: allNodes.get({ returnType: "Array" }),
        edges: allEdges.get({ returnType: "Array" })
    };
    localStorage.setItem('tosData', JSON.stringify(data));
    alert('Progreso del Árbol de la Ciencia (ToS) guardado con éxito.');
    console.log("Guardando progreso de ToS...");
}

async function imprimirToS() {
    const modalBody = document.querySelector('#modal-tos .modal-body');
    if (!modalBody) {
        alert("Error: No se encontró el contenido del modal para exportar.");
        return;
    }
     if (typeof window.jspdf === 'undefined' || typeof html2canvas === 'undefined') {
        alert('No se pueden generar PDFs. Faltan las librerías jsPDF o html2canvas.');
        return;
    }

    const spinner = document.createElement('div');
    spinner.className = 'arbol-notification info';
    spinner.textContent = 'Generando PDF, por favor espere...';
    document.body.appendChild(spinner);

    try {
        const { jsPDF } = window.jspdf;
        const canvas = await html2canvas(modalBody, { scale: 2, useCORS: true, backgroundColor: '#FFFFFF' });
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF({ orientation: 'l', unit: 'px', format: 'a4' });
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        const canvasWidth = canvas.width;
        const canvasHeight = canvas.height;
        const ratio = Math.min(pdfWidth / canvasWidth, pdfHeight / canvasHeight);
        const scaledWidth = canvasWidth * ratio;
        const scaledHeight = canvasHeight * ratio;
        
        pdf.addImage(imgData, 'PNG', 0, 0, scaledWidth, scaledHeight);
        pdf.save('tree-of-science.pdf');
    } catch (error) {
        console.error("Error al generar el PDF de ToS:", error);
        alert("Ocurrió un error al generar el PDF.");
    } finally {
        spinner.remove();
    }
}

function Tabulada() {
    guardarProgresoToS();
    cerrarModal();
    abrirModalTabulada();
}

window.guardarProgresoToS = guardarProgresoToS;
window.imprimirToS = imprimirToS;
window.Tabulada = Tabulada;
window.exportarToSJson = exportarToSJson;