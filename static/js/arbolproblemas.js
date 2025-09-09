/* ========================================================================
   ÁRBOL DE PROBLEMAS (Refactorizado para Robustez y Mantenibilidad)
   ======================================================================== */

(function () {
    "use strict";

    // ====================================================================
    // 1. ESTADO Y UTILIDADES
    // ====================================================================

    let arbolProblemasNetwork = null;
    let eventController = null; // AbortController para limpiar listeners

    const $arbol = (sel, root = document) => root.querySelector(sel);
    const $$arbol = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    // Sistema de notificaciones no bloqueante (reemplaza alert)
    const ui = {
        notify: function (message, type = 'info') {
            console.log(`[${type.toUpperCase()}] ${message}`);
            const notification = document.createElement('div');
            notification.className = `arbol-notification ${type}`;
            notification.textContent = message;
            document.body.appendChild(notification);
            setTimeout(() => notification.remove(), 3500);
        }
    };

    const STOP_WORDS = new Set([
        'de', 'la', 'el', 'en', 'y', 'a', 'los', 'del', 'las', 'un', 'una',
        'para', 'sobre', 'desde', 'entre', 'como', 'este', 'estudio', 'análisis',
        'desarrollo', 'investigación', 'problema', 'solución', 'impacto'
    ]);

    // ====================================================================
    // 2. LÓGICA DE INICIALIZACIÓN Y EVENTOS
    // ====================================================================

    document.addEventListener('modalOpened', function (e) {
        if (e.detail.modalId === 'modal-arbol-problemas') {
            // Limpiar listeners previos para evitar duplicados
            if (eventController) {
                eventController.abort();
            }
            eventController = new AbortController();
            const signal = eventController.signal;

            // Inicializar componentes
            cargarProgresoArbol();
            inicializarArbolVis();
            configurarEventos(signal);

            const campoFecha = $arbol('input[name="fecha"]');
            if (campoFecha && !campoFecha.value) {
                campoFecha.value = new Date().toISOString().split('T')[0];
            }
        }
    });

    function configurarEventos(signal) {
        const modal = $arbol('#modal-arbol-problemas');
        if (!modal) return;

        const addClickListener = (selector, handler) => {
            const element = $arbol(selector, modal);
            element?.addEventListener('click', handler, { signal });
        };

        // Acciones principales
        addClickListener('[data-action="guardarProgresoArbol"]', guardarProgresoArbol);
        addClickListener('[data-action="autollenarArbolProblemas"]', autollenarArbolProblemas);
        addClickListener('[data-action="imprimirArbolPDF"]', imprimirArbolProblemasPDF);
        addClickListener('[data-action="guardarYContinuarAlArbolDeObjetivos"]', guardarYContinuarAlArbolDeObjetivos);

        // Añadir causas y efectos
        $$arbol('[data-action="addCausa"]', modal).forEach(btn => {
            btn.addEventListener('click', () => addCausa(btn), { signal });
        });
        $$arbol('[data-action="addEfecto"]', modal).forEach(btn => {
            btn.addEventListener('click', () => addEfecto(btn), { signal });
        });

        // Inputs que actualizan el árbol
        $$arbol('input[name^="causa_"], input[name^="efecto_"], input[name="problema_central"]', modal).forEach(input => {
            input.addEventListener('input', actualizarArbolVis, { signal });
        });
    }

    // ====================================================================
    // 3. MANEJO DINÁMICO DE ITEMS (CAUSAS/EFECTOS)
    // ====================================================================

    function addItem(containerId, itemClass, placeholder, name) {
        const container = $arbol(containerId);
        if (!container) return;

        const div = document.createElement('div');
        div.className = itemClass;

        const input = document.createElement('input');
        input.type = 'text';
        input.name = name;
        input.placeholder = placeholder;
        input.required = true;
        input.addEventListener('input', actualizarArbolVis);

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn-remove';
        button.innerHTML = '&#10005;'; // Carácter de cruz (X)
        button.setAttribute('aria-label', 'Eliminar item');
        button.addEventListener('click', () => removeItem(div));

        div.append(input, button);
        container.appendChild(div);
        input.focus();
    }

    function removeItem(element) {
        element.remove();
        actualizarArbolVis();
    }

    function addCausa(button) {
        const tipo = button.getAttribute('data-causa-type');
        addItem(`#causas-${tipo}s-container`, 'cause-item', `Nueva causa ${tipo}`, `causa_${tipo}[]`);
    }

    function addEfecto(button) {
        const tipo = button.getAttribute('data-efecto-type');
        addItem(`#efectos-${tipo}s-container`, 'effect-item', `Nuevo efecto ${tipo}`, `efecto_${tipo}[]`);
    }

    // ====================================================================
    // 4. VISUALIZACIÓN CON VIS.JS
    // ====================================================================

    function inicializarArbolVis() {
        const container = $arbol('#arbol-problemas-vis');
        if (!container) return;

        const options = {
            layout: {
                hierarchical: { direction: "DU", sortMethod: "directed", levelSeparation: 100 }
            },
            physics: false,
            nodes: {
                shape: 'box',
                font: { size: 14, color: '#fff', multi: true, align: 'center' },
                borderWidth: 2,
                widthConstraint: { minimum: 150, maximum: 250 },
                heightConstraint: { minimum: 50 }
            },
            edges: {
                arrows: 'to',
                smooth: { type: 'cubicBezier', forceDirection: 'vertical', roundness: 0.4 }
            }
        };

        const data = { nodes: new vis.DataSet(), edges: new vis.DataSet() };
        arbolProblemasNetwork = new vis.Network(container, data, options);
        actualizarArbolVis();
    }

    function actualizarArbolVis() {
        if (!arbolProblemasNetwork) return;

        const getValues = (name) => $$arbol(`[name="${name}"]`).map(i => i.value.trim()).filter(Boolean);

        const problemaCentral = $arbol('[name="problema_central"]').value.trim();
        const causasDirectas = getValues('causa_directa[]');
        const causasIndirectas = getValues('causa_indirecta[]');
        const efectosDirectos = getValues('efecto_directo[]');
        const efectosIndirectos = getValues('efecto_indirecto[]');

        const nodes = new vis.DataSet();
        const edges = new vis.DataSet();

        if (problemaCentral) {
            nodes.add({ id: 'problema', label: problemaCentral, level: 0, color: { background: '#e74c3c', border: '#c0392b' } });
        }

        causasDirectas.forEach((texto, i) => {
            const id = `cd-${i}`;
            nodes.add({ id, label: texto, level: 1, color: { background: '#2ecc71', border: '#27ae60' } });
            if (problemaCentral) edges.add({ from: id, to: 'problema' });
        });

        causasIndirectas.forEach((texto, i) => {
            const id = `ci-${i}`;
            nodes.add({ id, label: texto, level: 2, color: { background: '#16a085', border: '#1abc9c' } });
            if (causasDirectas.length > 0) {
                const parentId = `cd-${i % causasDirectas.length}`;
                edges.add({ from: id, to: parentId });
            } else if (problemaCentral) {
                edges.add({ from: id, to: 'problema' }); // Fallback al problema central
            }
        });

        efectosDirectos.forEach((texto, i) => {
            const id = `ed-${i}`;
            nodes.add({ id, label: texto, level: -1, color: { background: '#3498db', border: '#2980b9' } });
            if (problemaCentral) edges.add({ from: 'problema', to: id });
        });

        efectosIndirectos.forEach((texto, i) => {
            const id = `ei-${i}`;
            nodes.add({ id, label: texto, level: -2, color: { background: '#8e44ad', border: '#9b59b6' } });
            if (efectosDirectos.length > 0) {
                const parentId = `ed-${i % efectosDirectos.length}`;
                edges.add({ from: parentId, to: id });
            } else if (problemaCentral) {
                edges.add({ from: 'problema', to: id }); // Fallback al problema central
            }
        });

        arbolProblemasNetwork.setData({ nodes, edges });
    }

    // ====================================================================
    // 5. AUTOLLENADO CON IA (SUGERENCIAS)
    // ====================================================================

    function autollenarArbolProblemas() {
        let publicaciones;
        try {
            const seleccionGuardada = localStorage.getItem('publicacionesSeleccionadas');
            if (!seleccionGuardada) {
                return ui.notify("Primero debe seleccionar hasta 5 publicaciones.", 'warning');
            }
            publicaciones = JSON.parse(seleccionGuardada);
            if (!Array.isArray(publicaciones) || publicaciones.length === 0) {
                return ui.notify("Su selección guardada está vacía.", 'warning');
            }
        } catch (e) {
            console.error("Error al parsear publicaciones guardadas:", e);
            return ui.notify("Error al leer la selección de publicaciones.", 'error');
        }

        const titulos = publicaciones.map(p => p.titulo);
        $arbol('[name="problema_central"]').value = `Análisis de desafíos y oportunidades en: "${titulos[0].substring(0, 50)}..."`;
        $arbol('[name="evidencia"]').value = "Basado en:\n" + titulos.map(t => `- ${t}`).join('\n');

        const textoCompleto = titulos.join(' ').toLowerCase();
        const palabras = textoCompleto.match(/\b(\w{5,15})\b/g) || [];

        const frecuencia = palabras.reduce((acc, p) => {
            if (!STOP_WORDS.has(p) && !/\d/.test(p)) acc[p] = (acc[p] || 0) + 1;
            return acc;
        }, {});

        const sugerencias = Object.entries(frecuencia).sort(([, a], [, b]) => b - a).slice(0, 8).map(([palabra]) => palabra);

        mostrarSugerencias(sugerencias);
        ui.notify("Campos principales autocompletados. Se muestran sugerencias de términos.", 'success');
        actualizarArbolVis();
    }

    // Registrar la acción en el router de main.js
    if (typeof window.registerAction === 'function') {
        window.registerAction('autollenarArbolProblemas', autollenarArbolProblemas);
    }

    function mostrarSugerencias(sugerencias) {
        const container = $arbol('#sugerencias-ia-container');
        if (!container) return;

        container.innerHTML = '<h4><i class="fas fa-lightbulb"></i> Sugerencias de Términos:</h4>';
        sugerencias.forEach(s => {
            const btn = document.createElement('button');
            btn.className = 'btn-sugerencia';
            btn.textContent = s;
            btn.type = 'button';
            btn.addEventListener('click', () => {
                const causaInput = $arbol('#causas-directas-container input:last-child');
                const textoSugerido = s.charAt(0).toUpperCase() + s.slice(1);
                if (causaInput && !causaInput.value) {
                    causaInput.value = textoSugerido;
                } else {
                    addCausa($arbol('[data-causa-type="directa"]'));
                    $arbol('#causas-directas-container div:last-child input').value = textoSugerido;
                }
                actualizarArbolVis();
            });
            container.appendChild(btn);
        });
    }

    // ====================================================================
    // 6. GUARDADO, CARGA Y EXPORTACIÓN
    // ====================================================================

    function guardarProgresoArbol() {
        const form = $arbol('#form-arbol-problemas');
        if (!form) return;

        const formData = new FormData(form);
        const data = {};
        for (const [key, value] of formData.entries()) {
            if (key.endsWith('[]')) {
                if (!data[key]) data[key] = [];
                data[key].push(value);
            } else {
                data[key] = value;
            }
        }

        try {
            localStorage.setItem('arbol-problemas', JSON.stringify(data));
            ui.notify('¡Progreso guardado con éxito!', 'success');
        } catch (e) {
            console.error("Error al guardar en localStorage:", e);
            ui.notify('No se pudo guardar el progreso. El almacenamiento puede estar lleno.', 'error');
        }
    }

    function cargarProgresoArbol() {
        const savedData = localStorage.getItem('arbol-problemas');
        if (!savedData) return;

        try {
            const data = JSON.parse(savedData);
            const form = $arbol('#form-arbol-problemas');
            if (!form) return;

            // Rellenar campos de texto simples
            for (const key in data) {
                if (!key.endsWith('[]')) {
                    const input = form.querySelector(`[name="${key}"]`);
                    if (input) input.value = data[key] || '';
                }
            }

            // Rellenar contenedores de items dinámicos
            const fillContainer = (containerId, items, itemClass, placeholder, name) => {
                const container = $arbol(containerId);
                if (!container) return;
                container.innerHTML = '';
                (items || []).forEach(itemValue => {
                    if (itemValue) {
                        addItem(containerId, itemClass, placeholder, name);
                        container.lastChild.querySelector('input').value = itemValue;
                    }
                });
            };

            fillContainer('#causas-directas-container', data['causa_directa[]'], 'cause-item', 'Causa directa', 'causa_directa[]');
            fillContainer('#causas-indirectas-container', data['causa_indirecta[]'], 'cause-item', 'Causa indirecta', 'causa_indirecta[]');
            fillContainer('#efectos-directos-container', data['efecto_directo[]'], 'effect-item', 'Efecto directo', 'efecto_directo[]');
            fillContainer('#efectos-indirectos-container', data['efecto_indirecto[]'], 'effect-item', 'Efecto indirecto', 'efecto_indirecto[]');

        } catch (e) {
            console.error("Error al cargar el progreso del Árbol de Problemas:", e);
            ui.notify("No se pudo cargar un progreso guardado que parece estar corrupto.", 'error');
        }
    }

    function guardarYContinuarAlArbolDeObjetivos() {
        guardarProgresoArbol();
        if (typeof cerrarModal === 'function' && typeof abrirModal === 'function') {
            cerrarModal();
            abrirModal('modal-arbol-objetivos');
        } else {
            console.error('Las funciones de control de modales no están disponibles.');
        }
    }

    async function imprimirArbolProblemasPDF() {
        if (typeof window.jspdf === 'undefined' || typeof html2canvas === 'undefined') {
            return ui.notify('No se pueden generar PDFs. Faltan las librerías jsPDF o html2canvas.', 'error');
        }

        const { jsPDF } = window.jspdf;
        const modalBody = $arbol('#modal-arbol-problemas .modal-body');
        if (!modalBody) {
            return ui.notify("Error: No se encontró el contenido del modal para exportar.", 'error');
        }

        const spinner = document.createElement('div');
        spinner.className = 'arbol-notification info';
        spinner.textContent = 'Generando PDF, por favor espere...';
        document.body.appendChild(spinner);

        const originalTextColor = modalBody.style.color;
        modalBody.style.color = '#000'; // Forzar texto negro para el PDF

        try {
            const canvas = await html2canvas(modalBody, {
                scale: 2,
                useCORS: true,
                backgroundColor: '#FFFFFF',
                height: modalBody.scrollHeight,
                windowHeight: modalBody.scrollHeight
            });

            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF({ orientation: 'p', unit: 'px', format: 'a4' });

            const pdfWidth = pdf.internal.pageSize.getWidth();
            const pdfHeight = pdf.internal.pageSize.getHeight();
            const ratio = pdfWidth / canvas.width;
            const scaledImgHeight = canvas.height * ratio;

            let position = 0;
            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, scaledImgHeight);
            let remainingHeight = scaledImgHeight - pdfHeight;

            while (remainingHeight > 0) {
                position -= pdfHeight;
                pdf.addPage();
                pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, scaledImgHeight);
                remainingHeight -= pdfHeight;
            }

            pdf.save('informe-arbol-de-problemas.pdf');
            ui.notify('PDF generado con éxito.', 'success');

        } catch (error) {
            console.error("Error al generar el PDF:", error);
            ui.notify("Ocurrió un error al generar el PDF. Revisa la consola.", 'error');
        } finally {
            modalBody.style.color = originalTextColor;
            spinner.remove();
        }
    }

})();
