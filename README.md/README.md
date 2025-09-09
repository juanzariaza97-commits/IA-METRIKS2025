# IA-METRIKS: Plataforma Integral de Investigación Científica

IA-METRIKS es una aplicación web diseñada para optimizar y acelerar el proceso de investigación científica. Centraliza la búsqueda en múltiples bases de datos académicas, enriquece los resultados con métricas bibliométricas y provee un conjunto de herramientas metodológicas interactivas.

### **Características Principales**
* **Búsqueda Centralizada:** Consulta simultánea en APIs como Crossref, Semantic Scholar, OpenAlex, arXiv y más.
* **Enriquecimiento Bibliométrico:** Integración con datos de Scimago para mostrar métricas de calidad (SJR, H-Index, Quartil).
* **Suite de Herramientas:** Más de 20 herramientas metodológicas integradas, como Árbol de Problemas, Matriz de Vester, Diagrama PRISMA, etc.
* **Interfaz Interactiva:** Frontend dinámico construido con HTML, CSS y JavaScript puro.
* **Backend Robusto:** Servidor API REST desarrollado con Flask (Python).

---

### **Instalación y Puesta en Marcha**

Sigue estos pasos para configurar el entorno de desarrollo local.

#### **1. Prerrequisitos**
* **Python 3.8+**
* **pip** (gestor de paquetes de Python)

#### **2. Configuración del Proyecto**

1.  **Clona el repositorio:**
    ```bash
    git clone <URL_DE_TU_REPOSITORIO>
    cd IA-METRIKS-definitivo
    ```

2.  **Crea y activa un entorno virtual** (recomendado):
    ```bash
    # En Windows
    python -m venv venv
    .\venv\Scripts\activate

    # En macOS/Linux
    python3 -m venv venv
    source venv/bin/activate
    ```

3.  **Crea el archivo de requerimientos:**
    Crea un archivo llamado `requirements.txt` en la raíz del proyecto y añade el siguiente contenido:
    ```txt
    requests
    flask
    flask_cors
    pandas
    numpy
    ```

4.  **Instala las dependencias:**
    ```bash
    pip install -r requirements.txt
    ```

5.  **Añade el archivo de datos:**
    Asegúrate de tener el archivo `scimagojr 2024.csv` dentro de la carpeta `/static/data/`.

6.  **Configura las variables de entorno:**
    El sistema necesita claves de API para algunas fuentes. La forma recomendada es crear un archivo `.env` en la raíz del proyecto.
    Crea un archivo llamado `.env` y añade las claves que tengas, con este formato:
    ```
    # .env
    CORE_API_KEY="TU_CLAVE_DE_CORE"
    SCIENCE_DIRECT_API_KEY="TU_CLAVE_DE_ELSEVIER"
    PUBMED_API_KEY="TU_CLAVE_DE_PUBMED"
    ```
    *Nota: El backend leerá estas variables automáticamente. No incluyas este archivo en tu control de versiones (añade `.env` a tu `.gitignore`).*

#### **3. Ejecutar la Aplicación**

Una vez completada la configuración, inicia el servidor de Flask con el siguiente comando:
```bash
python app.py
```
La aplicación estará disponible en tu navegador en la dirección **http://127.0.0.1:5000**.


