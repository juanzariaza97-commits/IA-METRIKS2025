/**
 * Acciones genéricas para botones de modales:
 *  - [data-modal-close]: cierra el modal actual
 *  - [data-action*="export"]: exporta el contenido del modal a PDF
 *      - Respeta data-export-selector y data-export-filename si están presentes
 *      - Usa html2canvas + jsPDF si están disponibles, si no, fallback a window.print
 *  - [data-action="vigilanciatecnologica"] o [data-action="siguiente"]: avanza al siguiente modal
 *      - Si el botón tiene data-target-modal="#idDelModal", abre ese modal
 *      - Si no, emite un evento "wizard:next" para que tu app decida qué hacer
 *
 * Cómo usar:
 *  - Incluye este archivo en tu HTML (idealmente antes de </body>):
 *      <script src="/static/js/modal-actions.js" defer></script>
 *  - (Opcional) Para exportar a PDF de forma nativa:
 *      <script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js" defer></script>
 *      <script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js" defer></script>
 */

(function () {
  'use strict';

  // Utilidades de búsqueda de modal/contenido
  function findModal(el) {
    return el.closest('[data-modal], .modal, [role="dialog"]');
  }

  function findModalContent(modal) {
    if (!modal) return null;
    // Permite personalizar el selector con data-export-selector en el botón
    // Si no hay selector, intenta encontrar la sección típica de contenido del modal
    return modal.querySelector('.modal-content, .modal-body, [data-modal-content], .content') || modal;
  }

  // Cerrar / Abrir modal (robusto con diferentes implementaciones de CSS)
  function closeModal(modal) {
    if (!modal) return;
    modal.classList.remove('is-active', 'is-open', 'open', 'active', 'show');
    modal.setAttribute('aria-hidden', 'true');
    modal.style.display = 'none';
    modal.hidden = true;

    // Rehabilita el scroll del body si tu CSS lo bloquea en modales
    document.body.classList.remove('no-scroll', 'modal-open');

    modal.dispatchEvent(new CustomEvent('modal:closed', { bubbles: true, detail: { modal } }));
  }

  function openModal(modal) {
    if (!modal) return;
    modal.hidden = false;
    modal.style.display = '';
    modal.classList.add('is-open', 'is-active', 'show');
    modal.setAttribute('aria-hidden', 'false');

    // Opcional: bloquear scroll del body
    document.body.classList.add('modal-open');

    modal.dispatchEvent(new CustomEvent('modal:opened', { bubbles: true, detail: { modal } }));
  }

  function openModalBySelector(selector) {
    if (!selector) return null;
    const target = document.querySelector(selector);
    if (target) openModal(target);
    return target;
  }

  // Exportación a PDF
  async function exportElementToPDF(element, filename = 'export.pdf') {
    const jsPDFCtor = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
    const hasLibs = typeof html2canvas !== 'undefined' && typeof jsPDFCtor === 'function';

    if (!element) {
      console.warn('No se encontró el elemento a exportar.');
      return;
    }

    if (hasLibs) {
      // Exportación con html2canvas + jsPDF (con paginación automática)
      const canvas = await html2canvas(element, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
      const imgData = canvas.toDataURL('image/png');

      const pdf = new jsPDFCtor('p', 'pt', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      const imgWidth = pageWidth; // ajustamos al ancho de la página
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      let position = 0;
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);

      let remainingHeight = imgHeight - pageHeight;
      while (remainingHeight > 0) {
        position -= pageHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        remainingHeight -= pageHeight;
      }

      pdf.save(filename);
    } else {
      // Fallback: abrir ventana de impresión (el usuario puede "Guardar como PDF")
      const printWin = window.open('', '_blank');
      if (!printWin) {
        alert('No se pudo abrir la ventana de impresión. Desbloquea los pop-ups o usa libs de PDF.');
        return;
      }
      const doc = printWin.document;
      doc.open();
      doc.write('<!DOCTYPE html><html><head><title>' + filename + '</title>');
      // Copia estilos del documento principal
      Array.from(document.styleSheets).forEach((styleSheet) => {
        try {
          if (styleSheet.href) {
            doc.write('<link rel="stylesheet" href="' + styleSheet.href + '">');
          } else if (styleSheet.cssRules) {
            const rules = Array.from(styleSheet.cssRules).map((r) => r.cssText).join('\n');
            doc.write('<style>' + rules + '</style>');
          }
        } catch (e) {
          // Evita errores de CORS en hojas de estilo externas
        }
      });
      doc.write('</head><body>');
      // Clona el contenido a imprimir
      const clone = element.cloneNode(true);
      doc.body.appendChild(clone);
      doc.write('</body></html>');
      doc.close();

      // Espera a que renderice y lanza print
      printWin.focus();
      printWin.onload = () => {
        printWin.print();
        printWin.close();
      };
    }
  }

  // Lógica de "Siguiente"
  function handleNext(button) {
    const currentModal = findModal(button);
    const targetSelector = button.getAttribute('data-target-modal') || button.getAttribute('aria-controls');

    if (targetSelector) {
      // Si se define el modal destino explícitamente
      const opened = openModalBySelector(targetSelector);
      if (opened && currentModal && opened !== currentModal) {
        closeModal(currentModal);
      }
    } else {
      // Si no hay destino predefinido, emite un evento para que la app decida
      const evt = new CustomEvent('wizard:next', {
        bubbles: true,
        detail: { from: currentModal, trigger: button }
      });
      (currentModal || document).dispatchEvent(evt);
    }
  }

  // Delegación de eventos para toda la página
  document.addEventListener('click', async (e) => {
    const button = e.target.closest('button, [role="button"]');
    if (!button) return;

    // Cerrar modal
    if (button.hasAttribute('data-modal-close')) {
      const modal = findModal(button);
      closeModal(modal);
      return;
    }

    // Acciones personalizadas
    const action = (button.getAttribute('data-action') || '').toLowerCase();

    // Exportar (cubre exportarProspectivaPDF y cualquier data-action que contenga "export")
    if (action && action.includes('export')) {
      const modal = findModal(button);
      const selector = button.getAttribute('data-export-selector');
      const content = selector ? modal?.querySelector(selector) : findModalContent(modal);
      const filename = button.getAttribute('data-export-filename') || 'analisis.pdf';

      try {
        await exportElementToPDF(content, filename);
      } catch (err) {
        console.error('Error al exportar a PDF:', err);
        alert('No se pudo exportar el contenido a PDF.');
      }
      return;
    }

    // Siguiente (cubre vigilanciatecnologica y "siguiente")
    if (action === 'vigilanciatecnologica' || action === 'siguiente' || action === 'next') {
      handleNext(button);
      return;
    }
  });

})();