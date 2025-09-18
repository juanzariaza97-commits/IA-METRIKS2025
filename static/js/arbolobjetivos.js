/* ========================================================================
   ÁRBOL DE OBJETIVOS (Refactorizado para Robustez y Mantenibilidad)
   ======================================================================== */

(function () {
    "use strict";

    // ====================================================================
    // 1. ESTADO Y UTILIDADES
    // ====================================================================

    let arbolObjetivosNetwork = null;
    let eventController = null; // AbortController para limpiar listeners

    const $obj = (sel, root = document) => root.querySelector(sel);
    const $$obj = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    // Sistema de notificaciones no bloqueante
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

    // ====================================================================
    // 2. LÓGICA DE INICIALIZACIÓN Y EVENTOS
    // ====================================================================

    document.addEventListener('modalOpened', function (e) {
        if (e.detail.modalId === 'modal-arbol-objetivos') {
            console.log("modalOpened event triggered for modal-arbol-objetivos.");
            if (eventController) {
                eventController.abort();
            }
            eventController = new AbortController();
            
            cargarProgresoArbolObj();
            inicializarArbolObjetivosVis();
            configurarEventos(eventController.signal);
            evaluateSMART();
        }
    });

    function configurarEventos(signal) {
        const modal = $obj('#modal-arbol-objetivos');
        if (!modal) return;

        const addClickListener = (selector, handler) => {
            const element = $obj(selector, modal);
            element?.addEventListener('click', handler, { signal });
        };

        addClickListener('[data-action="guardarProgresoArbolObjetivos"]', guardarProgresoArbolObj);
        addClickListener('[data-action="autollenarArbolObjetivos"]', autollenarArbolObjetivos);
        addClickListener('[data-action="addObjEspecifico"]', addObjEspecifico);
        addClickListener('[data-action="addFin"]', addFin);

        const objCentralInput = $obj('#objCentral', modal);
        if (objCentralInput) {
            objCentralInput.addEventListener('input', evaluateSMART, { signal });
            objCentralInput.addEventListener('input', actualizarArbolObjetivosVis, { signal });
        }
    }

    // ====================================================================
    // 3. MANEJO DINÁMICO DE ITEMS (MEDIOS/FINES)
    // ====================================================================

    function addItemObj(containerId, itemClass, placeholder, name) {
        const container = $obj(containerId);
        if (!container) return;

        const div = document.createElement('div');
        div.className = itemClass;

        const input = document.createElement('input');
        input.type = 'text';
        input.name = name;
        input.placeholder = placeholder;
        input.required = true;
        input.addEventListener('input', actualizarArbolObjetivosVis);

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn-remove';
        button.innerHTML = '&#10005;';
        button.setAttribute('aria-label', 'Eliminar item');
        button.addEventListener('click', () => removeItemObj(div));

        div.append(input, button);
        container.appendChild(div);
        input.focus();
    }

    function removeItemObj(element) {
        element.remove();
        actualizarArbolObjetivosVis();
    }

    function addObjEspecifico() {
        addItemObj('#obj-especificos-container', 'obj-especifico-row', 'Nuevo objetivo específico (medio)', 'obj_esp[]');
    }

    function addFin() {
        addItemObj('#fines-container', 'fin-row', 'Nuevo fin (impacto)', 'fin[]');
    }

    // ====================================================================
    // 4. VISUALIZACIÓN CON VIS.JS
    // ====================================================================

    function inicializarArbolObjetivosVis() {
        const container = $obj('#arbol-objetivos-vis');
        if (!container) return;

        if (arbolObjetivosNetwork) {
            arbolObjetivosNetwork.destroy();
            arbolObjetivosNetwork = null;
        }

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
        arbolObjetivosNetwork = new vis.Network(container, data, options);
        actualizarArbolObjetivosVis();
    }

    function actualizarArbolObjetivosVis() {
        if (!arbolObjetivosNetwork) return;

        const getValues = (name) => $$obj(`[name="${name}"]`).map(i => i.value.trim()).filter(Boolean);

        const objetivoCentral = $obj('[name="objetivo_central"]').value.trim();
        const objetivosEsp = getValues('obj_esp[]');
        const fines = getValues('fin[]');

        const nodes = new vis.DataSet();
        const edges = new vis.DataSet();

        if (objetivoCentral) {
            nodes.add({ id: 'objetivo', label: objetivoCentral, level: 0, color: { border: '#28B463', background: '#2ECC71' } });
        }

        objetivosEsp.forEach((obj, i) => {
            const id = `medio-${i}`;
            nodes.add({ id, label: obj, level: 1, color: { border: '#2980B9', background: '#3498DB' } });
            if (objetivoCentral) edges.add({ from: id, to: 'objetivo' });
        });

        fines.forEach((fin, i) => {
            const id = `fin-${i}`;
            nodes.add({ id, label: fin, level: -1, color: { border: '#F39C12', background: '#F1C40F' } });
            if (objetivoCentral) edges.add({ from: 'objetivo', to: id });
        });

        arbolObjetivosNetwork.setData({ nodes, edges });
    }

    // ====================================================================
    // 5. AUTOLLENADO Y ANÁLISIS S.M.A.R.T.
    // ====================================================================

    function autollenarArbolObjetivos() {
        let problemas;
        try {
            const dataProblemasJSON = localStorage.getItem('arbol-problemas');
            if (!dataProblemasJSON) {
                return ui.notify("Primero debe guardar el progreso en el Árbol de Problemas.", 'warning');
            }
            problemas = JSON.parse(dataProblemasJSON);
        } catch (e) {
            return ui.notify("No se pudo leer el Árbol de Problemas guardado.", 'error');
        }

        const form = $obj('#form-arbol-objetivos');
        if (!form) return;

        form.querySelector('[name="titulo_obj"]').value = problemas.titulo || '';
        form.querySelector('[name="fecha_obj"]').value = problemas.fecha || new Date().toISOString().split('T')[0];
        form.querySelector('[name="responsable_obj"]').value = problemas.responsable || '';

        const transformarAPositivo = (texto) => {
            if (!texto) return "";
            const reglas = {
                'bajo': 'Aumentar el', 'baja': 'Aumentar la', 'falta de': 'Desarrollar',
                'carencia de': 'Generar', 'escasos': 'Incrementar los', 'escasas': 'Incrementar las',
                'poco': 'Mejorar el', 'poca': 'Mejorar la', 'desconocimiento de': 'Definir un plan de conocimiento sobre',
                'malas': 'Implementar buenas', 'malos': 'Implementar buenos', 'problema de': 'Solucionar el problema de',
                'dificultad para': 'Facilitar el/la', 'ineficiente': 'Hacer más eficiente', 'negativo': 'Volver positivo'
            };
            for (const [clave, valor] of Object.entries(reglas)) {
                if (texto.toLowerCase().startsWith(clave)) {
                    const resto = texto.slice(clave.length);
                    return `${valor}${resto}`.charAt(0).toUpperCase() + `${valor}${resto}`.slice(1);
                }
            }
            return `Lograr que: ${texto}`;
        };

        form.querySelector('[name="objetivo_central"]').value = transformarAPositivo(problemas.problema_central);

        const fillContainer = (containerId, items, itemClass, placeholder, name, transformFn) => {
            const container = $obj(containerId);
            if (!container) return;
            container.replaceChildren(); // Limpiar de forma segura
            (items || []).forEach(itemValue => {
                if (itemValue) {
                    addItemObj(containerId, itemClass, placeholder, name);
                    container.lastChild.querySelector('input').value = transformFn(itemValue);
                }
            });
        };

        fillContainer('#obj-especificos-container', problemas['causa_directa[]'], 'obj-especifico-row', '', 'obj_esp[]', transformarAPositivo);
        fillContainer('#fines-container', problemas['efecto_directo[]'], 'fin-row', '', 'fin[]', transformarAPositivo);

        actualizarArbolObjetivosVis();
        evaluateSMART();
        ui.notify("Árbol de Objetivos autocompletado.", 'success');
    }

    function evaluateSMART() {
        const form = $obj('#form-arbol-objetivos');
        if (!form) return;

        const txt = form.querySelector('#objCentral')?.value || '';
        const indicatorContainer = form.querySelector('#smart-indicator');
        if (!indicatorContainer) return;

        const criteria = {
            S: { regex: /\b(qué|definir|analizar|implementar|desarrollar|lograr|solucionar|facilitar|aumentar|reducir|mejorar)\b/i, label: "Específico" },
            M: { regex: /\b(cuánto|cantidad|número|porcentaje|%|indicador|métrica|kpi)\b/i, label: "Medible" },
            A: { regex: /\b(mediante|con|usando|a través de|recursos|equipo|presupuesto)\b/i, label: "Alcanzable" },
            R: { regex: /\b(para|con el fin de|a fin de|impactar|alineado con|objetivo estratégico)\b/i, label: "Relevante" },
            T: { regex: /\b(en|durante|plazo de|meses|semanas|días|trimestre|año|fecha límite)\b/i, label: "Temporal" }
        };

        const ul = document.createElement('ul');
        let score = 0;
        for (const key in criteria) {
            const isMet = criteria[key].regex.test(txt);
            if (isMet) score++;
            const li = document.createElement('li');
            li.className = isMet ? 'met' : 'unmet';
            li.textContent = `${key} (${criteria[key].label})`;
            ul.appendChild(li);
        }
        
        const header = document.createElement('div');
        header.innerHTML = `<strong>Análisis S.M.A.R.T. (${score}/5)</strong>`;
        indicatorContainer.replaceChildren(header, ul);
    }

    // ====================================================================
    // 6. GUARDADO Y CARGA
    // ====================================================================

    function guardarProgresoArbolObj() {
        const form = $obj('#form-arbol-objetivos');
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
            localStorage.setItem('arbolObjetivos', JSON.stringify(data));
            ui.notify('¡Progreso guardado con éxito!', 'success');
        } catch (e) {
            console.error("Error al guardar en localStorage:", e);
            ui.notify('No se pudo guardar el progreso.', 'error');
        }
    }

    function cargarProgresoArbolObj() {
        const savedData = localStorage.getItem('arbolObjetivos');
        if (!savedData) return;

        try {
            const data = JSON.parse(savedData);
            const form = $obj('#form-arbol-objetivos');
            if (!form) return;

            for (const key in data) {
                if (!key.endsWith('[]')) {
                    const input = form.querySelector(`[name="${key}"]`);
                    if (input) input.value = data[key] || '';
                }
            }

            const fillContainer = (containerId, items, itemClass, placeholder, name) => {
                const container = $obj(containerId);
                if (!container) return;
                container.replaceChildren();
                (items || []).forEach(itemValue => {
                    if (itemValue) {
                        addItemObj(containerId, itemClass, placeholder, name);
                        container.lastChild.querySelector('input').value = itemValue;
                    }
                });
            };

            fillContainer('#obj-especificos-container', data['obj_esp[]'], 'obj-especifico-row', 'Nuevo objetivo específico', 'obj_esp[]');
            fillContainer('#fines-container', data['fin[]'], 'fin-row', 'Nuevo fin', 'fin[]');

        } catch (e) {
            console.error("Error al cargar el progreso del Árbol de Objetivos:", e);
            ui.notify("No se pudo cargar el progreso guardado.", 'error');
        }
    }

    function siguientePonderacionObjetivos() {
        guardarProgresoArbolObj(); // Guardar antes de continuar
        if (typeof cerrarModal === 'function' && typeof abrirModalPonderacionObjetivos === 'function') {
            cerrarModal();
            abrirModalPonderacionObjetivos();
        } else {
            console.error('Las funciones de control de modales (cerrarModal o abrirModalPonderacionObjetivos) no están disponibles.');
            ui.notify('Error al cambiar de sección. Funciones de modal no encontradas.', 'error');
        }
    }

    async function imprimirArbolObjetivosPDF() {
        if (typeof window.jspdf === 'undefined' || typeof html2canvas === 'undefined') {
            return ui.notify('No se pueden generar PDFs. Faltan las librerías jsPDF o html2canvas.', 'error');
        }

        const { jsPDF } = window.jspdf;
        const modalBody = $obj('#modal-arbol-objetivos .modal-body-arbol'); // Selector específico para el cuerpo del modal de objetivos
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

            pdf.save('informe-arbol-de-objetivos.pdf'); // Nombre de archivo específico
            ui.notify('PDF generado con éxito.', 'success');

        } catch (error) {
            console.error("Error al generar el PDF:", error);
            ui.notify("Ocurrió un error al generar el PDF. Revisa la consola.", 'error');
        } finally {
            modalBody.style.color = originalTextColor;
            spinner.remove();
        }
    }

    // Exponer funciones al scope global para data-action
    window.imprimirArbolObjetivosPDF = imprimirArbolObjetivosPDF;
    window.ponderaciondeobjetivos = siguientePonderacionObjetivos;
    window.guardarProgresoArbolObjetivos = guardarProgresoArbolObj;

})();
