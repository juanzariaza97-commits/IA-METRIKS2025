/* ========================================================================
   ECUACIÓN DE BÚSQUEDA (Refactorizado para Eficiencia y Robustez)
   ======================================================================== */

(function () {
    "use strict";

    // ====================================================================
    // 1. ESTADO Y UTILIDADES
    // ====================================================================

    let eventController = null;

    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    const ui = {
        notify: (message, type = 'info') => {
            console.log(`[${type.toUpperCase()}] ${message}`);
            const notification = document.createElement('div');
            notification.className = `arbol-notification ${type}`;
            notification.textContent = message;
            document.body.appendChild(notification);
            setTimeout(() => notification.remove(), 3500);
        }
    };

    const STOP_WORDS = new Set([
        'de', 'la', 'el', 'en', 'y', 'a', 'los', 'del', 'las', 'un', 'una', 'para', 'sobre', 'desde',
        'entre', 'como', 'este', 'estudio', 'análisis', 'desarrollo', 'investigación', 'problema',
        'solución', 'impacto', 'lograr', 'que', 'aumentar', 'mejorar', 'facilitar', 'generar'
    ]);

    // ====================================================================
    // 2. LÓGICA DE INICIALIZACIÓN Y EVENTOS
    // ====================================================================

    document.addEventListener('modalOpened', function (e) {
        if (e.detail.modalId === 'modal-ecuacion-busqueda') {
            if (eventController) eventController.abort();
            eventController = new AbortController();

            configurarEventos(eventController.signal);
            cargarProgreso();
            if ($$('#keywords-container .keyword-row').length === 0) {
                addKeywordRow();
            }
            buildEquation();
        }
    });

    function configurarEventos(signal) {
        const modal = $('#modal-ecuacion-busqueda');
        if (!modal) return;

        const addClickListener = (selector, handler) => {
            const element = $(selector, modal);
            element?.addEventListener('click', handler, { signal });
        };

        addClickListener('[data-action="autollenarEcuacion"]', autollenarEcuacionDesdeObjetivos);
        addClickListener('[data-action="addKeyword"]', () => addKeywordRow());
        addClickListener('[data-action="copyEquation"]', copyEquation);
        addClickListener('[data-action="previewEquation"]', previewEquation);
        addClickListener('[data-action="saveEquation"]', guardarProgreso);
        addClickListener('[data-action="runEquation"]', ejecutarEcuacionEnBusquedaPrincipal);

        const container = $('#keywords-container', modal);
        container?.addEventListener('click', handleContainerClick, { signal });
        container?.addEventListener('input', buildEquation, { signal });

        $('#exclusions-container', modal)?.addEventListener('input', buildEquation, { signal });
    }

    function handleContainerClick(event) {
        const button = event.target.closest('button[data-action]');
        if (!button) return;

        const action = button.dataset.action;
        const row = button.closest('.keyword-row');

        if (action === 'removeKeyword') removeRowEq(row);
        if (action === 'suggestSynonyms') suggestSynonyms(row);
    }

    // ====================================================================
    // 3. MANEJO DINÁMICO DE FILAS DE KEYWORDS
    // ====================================================================

    function addKeywordRow(termValue = '', synonyms = '') {
        const container = $('#keywords-container');
        if (!container) return;

        const div = document.createElement('div');
        div.className = 'keyword-row';

        const keywordInput = document.createElement('input');
        keywordInput.type = 'text';
        keywordInput.className = 'keyword';
        keywordInput.placeholder = 'Término principal';
        keywordInput.value = termValue;

        const synonymsInput = document.createElement('input');
        synonymsInput.type = 'text';
        synonymsInput.className = 'synonyms';
        synonymsInput.placeholder = 'sinónimo 1, sinónimo 2...';
        synonymsInput.value = synonyms;

        const suggestButton = document.createElement('button');
        suggestButton.type = 'button';
        suggestButton.className = 'btn-suggest';
        suggestButton.dataset.action = 'suggestSynonyms';
        suggestButton.innerHTML = '<i class="fas fa-lightbulb"></i>';
        suggestButton.title = 'Sugerir sinónimos';

        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.className = 'btn-remove';
        removeButton.dataset.action = 'removeKeyword';
        removeButton.innerHTML = '&#10005;';

        div.append(keywordInput, suggestButton, synonymsInput, removeButton);
        container.appendChild(div);
    }

    function removeRowEq(row) {
        if (row) {
            row.remove();
            buildEquation();
        }
    }

    // ====================================================================
    // 4. CONSTRUCCIÓN DE ECUACIÓN Y SUGERENCIAS
    // ====================================================================

    function buildEquation() {
        const buildPart = (containerSelector) =>
            $$(containerSelector)
                .map(row => {
                    const keyword = row.querySelector('.keyword').value.trim();
                    const synonyms = row.querySelector('.synonyms').value.split(',').map(s => s.trim()).filter(Boolean);
                    const allTerms = [keyword, ...synonyms]
                        .filter(Boolean)
                        .map(term => term.includes(' ') ? `"${term}"` : term); // Frase exacta si contiene espacios

                    if (allTerms.length === 0) return null;
                    return allTerms.length > 1 ? `(${allTerms.join(' OR ')})` : allTerms[0];
                })
                .filter(Boolean)
                .join(' AND ');

        const keywordsPart = buildPart('#keywords-container .keyword-row');
        const exclusionsPart = buildPart('#exclusions-container .keyword-row');

        let finalEquation = keywordsPart;
        if (exclusionsPart) {
            finalEquation += ` NOT (${exclusionsPart.replace(/ AND /g, ' OR ')})`;
        }

        $('#ecuacionLive').value = finalEquation.replace(/\s+/g, ' ').trim();
    }

    async function suggestSynonyms(row) {
        const keywordInput = row.querySelector('.keyword');
        const synonymsInput = row.querySelector('.synonyms');
        const term = keywordInput.value.trim();

        if (!term) {
            return ui.notify('Escriba un término principal para buscar sinónimos.', 'warning');
        }

        ui.notify(`Buscando sinónimos para "${term}"...`);
        try {
            const response = await fetch(`https://api.datamuse.com/words?rel_syn=${term.replace(/ /g, '+')}`);
            if (!response.ok) throw new Error('La API de sinónimos no respondió correctamente.');
            
            const data = await response.json();
            const suggestions = data.slice(0, 5).map(item => item.word);

            if (suggestions.length > 0) {
                const existingSynonyms = synonymsInput.value.split(',').map(s => s.trim()).filter(Boolean);
                const newSynonyms = [...new Set([...existingSynonyms, ...suggestions])]; // Unir y eliminar duplicados
                synonymsInput.value = newSynonyms.join(', ');
                buildEquation();
                ui.notify('Sinónimos añadidos.', 'success');
            } else {
                ui.notify('No se encontraron sinónimos.', 'info');
            }
        } catch (error) {
            console.error("Error al buscar sinónimos:", error);
            ui.notify('No se pudo contactar al servicio de sinónimos.', 'error');
        }
    }

    // ====================================================================
    // 5. ACCIONES DEL MODAL
    // ====================================================================

    function autollenarEcuacionDesdeObjetivos() {
        let objetivosData;
        try {
            const dataObjetivosJSON = localStorage.getItem('arbolObjetivos');
            if (!dataObjetivosJSON) {
                return ui.notify("Primero debe completar y guardar el Árbol de Objetivos.", 'warning');
            }
            objetivosData = JSON.parse(dataObjetivosJSON);
        } catch (e) {
            return ui.notify("No se pudo leer el Árbol de Objetivos guardado.", 'error');
        }

        const container = $('#keywords-container');
        container.replaceChildren(); // Limpiar de forma segura

        const textos = [
            objetivosData.objetivo_central,
            ...(objetivosData['obj_esp[]'] || [])
        ].filter(Boolean);

        const extraerTerminosClave = (texto) => {
            const palabras = texto.toLowerCase().match(/[a-z\u00C0-\u017F]+/g) || [];
            return palabras.filter(p => p.length > 3 && !STOP_WORDS.has(p)).join(' ');
        };

        textos.map(extraerTerminosClave).filter(Boolean).forEach(term => addKeywordRow(term));
        
        if ($$('#keywords-container .keyword-row').length === 0) {
            addKeywordRow(); // Añadir una fila vacía si no se extrajo nada
        }

        buildEquation();
        ui.notify("Términos clave extraídos del Árbol de Objetivos.", 'success');
    }

    function ejecutarEcuacionEnBusquedaPrincipal() {
        const ecuacion = $('#ecuacionLive').value;
        if (!ecuacion || ecuacion === "()") {
            return ui.notify("Primero debe construir una ecuación.", 'warning');
        }
        $('#query').value = ecuacion;
        $('#buscarBtn')?.click();
        if (typeof cerrarModal === 'function') cerrarModal();
    }

    function copyEquation() {
        const eqText = $('#ecuacionLive');
        if (!eqText.value) return;
        navigator.clipboard.writeText(eqText.value).then(() => {
            ui.notify('Ecuación copiada al portapapeles', 'success');
        });
    }

    async function previewEquation() {
        const eq = $('#ecuacionLive').value;
        if (!eq || eq === "()") {
            return ui.notify('Genere una ecuación válida primero', 'warning');
        }
        const previewContainer = $('#apiPreview');
        previewContainer.innerHTML = '<div class="spinner"></div><p>Consultando APIs...</p>';

        const urls = {
            Crossref: `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(eq)}&rows=3`,
            OpenAlex: `https://api.openalex.org/works?search=${encodeURIComponent(eq)}&per-page=3`,
        };

        const results = await Promise.allSettled(
            Object.entries(urls).map(async ([name, url]) => {
                const response = await fetch(url);
                if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
                const data = await response.json();
                const items = data.results || data.message?.items || [];
                return { name, items };
            })
        );

        let finalHtml = '';
        results.forEach(result => {
            if (result.status === 'fulfilled') {
                const { name, items } = result.value;
                finalHtml += `<h5>${name} (${items.length} resultados)</h5>`;
                if (items.length > 0) {
                    items.forEach(it => {
                        const title = it.title || (Array.isArray(it.title) ? it.title[0] : 'Sin título');
                        const link = it.doi ? `https://doi.org/${it.doi}` : it.id;
                        const a = document.createElement('a');
                        a.href = link;
                        a.target = '_blank';
                        a.rel = 'noopener noreferrer';
                        a.textContent = title;
                        finalHtml += a.outerHTML;
                    });
                } else {
                    finalHtml += `<p>No se encontraron resultados.</p>`;
                }
            } else {
                finalHtml += `<h5>Error</h5><p style="color:red">La consulta falló.</p>`;
            }
        });
        previewContainer.innerHTML = finalHtml;
    }

    // ====================================================================
    // 6. GUARDADO Y CARGA
    // ====================================================================

    function guardarProgreso() {
        const form = $('#form-ecuacion-busqueda');
        if (!form) return;

        const data = {
            keywords: $$('#keywords-container .keyword-row').map(row => ({
                term: row.querySelector('.keyword').value,
                syns: row.querySelector('.synonyms').value,
            })),
            exclusions: $$('#exclusions-container .keyword-row').map(row => ({
                term: row.querySelector('.keyword').value,
                syns: row.querySelector('.synonyms').value,
            }))
        };

        try {
            localStorage.setItem('ecuacionBusqueda', JSON.stringify(data));
            ui.notify('Progreso guardado con éxito.', 'success');
        } catch (e) {
            ui.notify('No se pudo guardar el progreso.', 'error');
        }
    }

    function cargarProgreso() {
        try {
            const savedData = localStorage.getItem('ecuacionBusqueda');
            if (!savedData) return;

            const data = JSON.parse(savedData);

            const keywordsContainer = $('#keywords-container');
            keywordsContainer.replaceChildren();
            if (data.keywords && data.keywords.length > 0) {
                data.keywords.forEach(k => addKeywordRow(k.term, k.syns));
            }

            const exclusionsContainer = $('#exclusions-container');
            exclusionsContainer.replaceChildren();
            if (data.exclusions && data.exclusions.length > 0) {
                data.exclusions.forEach(k => {
                    const div = document.createElement('div');
                    div.className = 'keyword-row';
                    div.innerHTML = `<input type="text" class="keyword" value="${k.term}"><input type="text" class="synonyms" value="${k.syns}"><button type="button" data-action="removeKeyword">X</button>`;
                    exclusionsContainer.appendChild(div);
                });
            }

        } catch (e) {
            console.error("Error al cargar progreso:", e);
            ui.notify('No se pudo cargar un progreso guardado que parece estar corrupto.', 'error');
        }
    }

})();
