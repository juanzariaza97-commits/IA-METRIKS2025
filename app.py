import requests
from flask import Flask, request, jsonify, render_template, send_from_directory
import xml.etree.ElementTree as ET
from flask_cors import CORS
from datetime import datetime
import re
import json
import time
import os
from urllib.parse import quote as url_quote
import pandas as pd
import concurrent.futures
# Importamos los tipos de numpy para poder verificarlos
import numpy as np

app = Flask(__name__, static_folder="static", template_folder="templates")
CORS(app)

# ========================================================================
# Rutas principales del servidor
# ========================================================================
API_KEYS = {
    "SCIENCE_DIRECT": os.environ.get("SCIENCE_DIRECT_API_KEY"),
    "PUBMED": os.environ.get("PUBMED_API_KEY")
}

@app.route("/")
def index():
    return render_template("index.html")

# ========================================================================
# Utilidades
# ========================================================================
def limpiar_texto(texto):
    if not texto: return ""
    texto = re.sub(r'\s+', ' ', str(texto).strip())
    return texto[:500] + "..." if len(texto) > 500 else texto

def extraer_ano(fecha_str):
    if not fecha_str: return "Desconocido"
    patrones_ano = [r'\b(\d{4})\b', r'(\d{4})-\d{2}-\d{2}']
    for patron in patrones_ano:
        match = re.search(patron, str(fecha_str))
        if match: return match.group(1)
    return "Desconocido"

def limpiar_nombre_revista(nombre):
    if nombre is None or not isinstance(nombre, str):
        return ''
    nombre = nombre.lower()
    nombre = re.sub(r'[^\w\s]', '', nombre)
    nombre = re.sub(r'\s+', ' ', nombre).strip()
    return nombre


# ========================================================================
# Carga de datos de Scimago
# ========================================================================
scimago_df = None
scimago_lookup = {} # Diccionario para búsquedas rápidas

try:
    # 1. Primero, cargas el archivo en el DataFrame
    scimago_df = pd.read_csv('static/data/scimagojr2024.csv', sep=';')

    # 2. AHORA que scimago_df es un DataFrame, ya puedes procesarlo
    scimago_df['Title_lower'] = scimago_df['Title'].str.lower()
    scimago_df['Title_cleaned'] = scimago_df['Title_lower'].apply(limpiar_nombre_revista)
    
    # Mueve esta línea aquí dentro
    scimago_df.drop_duplicates(subset='Title_cleaned', keep='first', inplace=True)

    # 3. Finalmente, creas el diccionario de búsqueda
    scimago_lookup = scimago_df.set_index('Title_cleaned').to_dict('index')
    print("✅ Base de datos de Scimago cargada y procesada correctamente.")

except FileNotFoundError:
    print("⚠️ ADVERTENCIA: No se encontró el archivo 'static/data/scimagojr2024.csv'. Las métricas no estarán disponibles.")
except Exception as e:
    print(f"❌ ERROR: No se pudo cargar o procesar el archivo de Scimago: {e}")
    
    
# ========================================================================
# Lógica de Métricas
# ========================================================================
def obtener_metricas_journal(nombre_revista):
    if scimago_df is None or not nombre_revista or nombre_revista == "N/A":
        return {"sjr": "N/A", "h_index": "N/A", "quartil": "N/A"}

    nombre_limpio_api = limpiar_nombre_revista(nombre_revista)
    if not nombre_limpio_api or len(nombre_limpio_api) < 4:
        return {"sjr": "N/A", "h_index": "N/A", "quartil": "N/A"}

    journal_data = scimago_lookup.get(nombre_limpio_api)

    if journal_data:
        
        # --- INICIO DE LA CORRECCIÓN ---
        h_index_val = journal_data.get('H index', 'N/A')
        
        # Intentamos convertir el valor a un entero.
        # Esto funciona para int, float, np.int64, np.int32 y cadenas de texto numéricas.
        # Si falla, simplemente lo dejamos como 'N/A'.
        try:
            # pd.notna verifica que no sea un valor nulo de pandas (NaN)
            if pd.notna(h_index_val):
                h_index_val = int(float(h_index_val))
            else:
                h_index_val = 'N/A'
        except (ValueError, TypeError):
            h_index_val = 'N/A'
        # --- FIN DE LA CORRECCIÓN ---

        quartil = journal_data.get('SJR Best Quartile', 'N/A')
        
        return {
            "sjr": journal_data.get('SJR', 'N/A'),
            "h_index": h_index_val,
            "quartil": quartil if pd.notna(quartil) else 'N/A'
        }
    
    return {"sjr": "N/A", "h_index": "N/A", "quartil": "N/A"}

# ========================================================================
# Endpoint Principal de Búsqueda
# ========================================================================
@app.route('/buscar', methods=['GET'])
def buscar():
    try:
        query = request.args.get('query', '')
        max_results = int(request.args.get('maxResults', 10))
        fuentes = request.args.getlist('fuentes[]')
        resultados = []

        # Map of source names to their respective search functions
        search_functions = {
            'crossref': buscar_en_crossref,
            'semantic': buscar_en_semantic_scholar,
            'openalex': buscar_en_openalex,
            'doaj': buscar_en_doaj,
            'epmc': buscar_en_europe_pmc,
            'core': buscar_en_core,
            'arxiv': buscar_en_arxiv,
            'pubmed': buscar_en_pubmed,
            'sciencedirect': buscar_en_science_direct
        }

        # Use ThreadPoolExecutor for concurrent API calls
        with concurrent.futures.ThreadPoolExecutor(max_workers=len(fuentes) or 1) as executor:
            future_to_source = {
                executor.submit(search_functions[fuente], query, max_results): fuente
                for fuente in fuentes if fuente in search_functions
            }
            for future in concurrent.futures.as_completed(future_to_source):
                source = future_to_source[future]
                try:
                    resultados.extend(future.result())
                except Exception as exc:
                    print(f'Error fetching from {source}: {exc}')

        # --- ENRIQUECIMIENTO DE DATOS ---
        for item in resultados:
            nombre_revista = item.get("revista")
            if nombre_revista and nombre_revista != "N/A":
                metricas = obtener_metricas_journal(nombre_revista)
                item['sjr'] = metricas.get('sjr', 'N/A')
                item['hindex'] = metricas.get('h_index', 'N/A')
                item['quartil'] = metricas.get('quartil', 'N/A')
            else:
                item.setdefault('sjr', 'N/A')
                item.setdefault('hindex', 'N/A')
                item.setdefault('quartil', 'N/A')
        
        # --- ORDENAMIENTO ---
        def obtener_valor_ordenamiento(item):
            quartil_str = str(item.get('quartil', 'Q99')).upper()
            quartil_valor = {"Q1": 0, "Q2": 1, "Q3": 2, "Q4": 3}.get(quartil_str, 4)
            try: sjr = float(str(item.get('sjr', '0')).replace(',', '.'))
            except (ValueError, TypeError): sjr = 0.0
            try: citas = int(item.get('citas', 0))
            except (ValueError, TypeError): citas = 0
            return (quartil_valor, -sjr, -citas)

        resultados_ordenados = sorted(resultados, key=obtener_valor_ordenamiento)
        return jsonify(resultados_ordenados)

    except Exception as e:
        import traceback
        traceback.print_exc() # For debugging during development
        return jsonify({"error": "Ocurrió un error interno en el servidor. Por favor, intente de nuevo más tarde."}), 500


# ========================================================================
# Lógica de búsqueda por fuente (con conversiones a 'int')
# ========================================================================
def buscar_en_crossref(query, max_results):
    try:
        url = f"https://api.crossref.org/works?query.bibliographic={url_quote(query)}&rows={max_results}"
        response = requests.get(url, timeout=15)
        response.raise_for_status()
        data = response.json()
        if not data.get("message", {}).get("items"): return []
        resultados = []
        for item in data["message"]["items"]:
            autores = ", ".join([f"{a.get('given', '')} {a.get('family', '')}".strip() for a in item.get('author', [])]) or "Autor desconocido"
            resultados.append({
                "titulo": limpiar_texto(item.get("title", [""])[0]),
                "autores": autores,
                "fecha_publicacion": extraer_ano(item.get("published-print", {}).get("date-parts", [[""]])[0][0]),
                "revista": limpiar_texto(item.get("container-title", [""])[0]),
                "citas": int(item.get("is-referenced-by-count", 0)), # CORRECCIÓN
                "doi": item.get("DOI", ""),
                "url": item.get("URL", ""),
                "fuente": "crossref"
            })
        return resultados
    except Exception as e:
        print(f"Error en Crossref: {e}")
        return []

def buscar_en_semantic_scholar(query, max_results):
    try:
        url = f"https://api.semanticscholar.org/graph/v1/paper/search?query={url_quote(query)}&limit={max_results}&fields=title,authors,year,url,citationCount,venue,doi"
        response = requests.get(url, timeout=15)
        response.raise_for_status()
        data = response.json()
        if not data.get("data"): return []
        resultados = []
        for item in data["data"]:
            autores = ", ".join([a.get('name', 'Desconocido') for a in item.get('authors', [])]) or "Autor desconocido"
            resultados.append({
                "titulo": limpiar_texto(item.get("title", "")),
                "autores": autores,
                "fecha_publicacion": item.get("year", "Desconocido"),
                "revista": item.get("venue", "Desconocida"),
                "citas": int(item.get("citationCount", 0)), # CORRECCIÓN
                "doi": item.get("doi", "N/A"),
                "url": item.get("url", ""),
                "fuente": "semantic"
            })
        return resultados
    except Exception as e:
        print(f"Error en Semantic Scholar: {e}")
        return []

def buscar_en_openalex(query, max_results):
    try:
        url = f"https://api.openalex.org/works?search={url_quote(query)}&per-page={max_results}"
        response = requests.get(url, timeout=15)
        response.raise_for_status()
        data = response.json()
        if not data.get("results"): return []
        resultados = []
        for item in data["results"]:
            autores = ", ".join([a['author']['display_name'] for a in item.get('authorships', []) if a.get('author')]) or "Autor desconocido"
            resultados.append({
                "titulo": limpiar_texto(item.get("title", "Sin título")),
                "autores": autores,
                "fecha_publicacion": item.get("publication_year", "Desconocido"),
                "revista": item.get("primary_location", {}).get("source", {}).get("display_name", "Desconocida"),
                "citas": int(item.get("cited_by_count", 0)), # CORRECCIÓN
                "doi": item.get("doi", "N/A"),
                "url": item.get("doi") or item.get("id"),
                "fuente": "openalex"
            })
        return resultados
    except Exception as e:
        print(f"Error en OpenAlex: {e}")
        return []

def buscar_en_europe_pmc(query, max_results):
    try:
        url = f"https://www.ebi.ac.uk/europepmc/webservices/rest/search?query={url_quote(query)}&resultType=lite&pageSize={max_results}&format=json"
        response = requests.get(url, timeout=15)
        response.raise_for_status()
        data = response.json()
        if not data.get("resultList", {}).get("result"): return []
        resultados = []
        for item in data["resultList"]["result"]:
            autores = ", ".join([a.get('fullName', 'Desconocido') for a in item.get('authorList', {}).get('author', [])]) or "Autor desconocido"
            resultados.append({
                "titulo": limpiar_texto(item.get("title", "Sin título")),
                "autores": autores,
                "fecha_publicacion": item.get("pubYear", "Desconocido"),
                "revista": item.get("journalTitle", "Desconocida"),
                "citas": int(item.get("citedByCount", 0)), # CORRECCIÓN
                "doi": item.get("doi", "N/A"),
                "url": item.get("fullTextUrlList", {}).get("fullTextUrl", [{}])[0].get("url", ""),
                "fuente": "epmc"
            })
        return resultados
    except Exception as e:
        print(f"Error en Europe PMC: {e}")
        return []

def buscar_en_science_direct(query, max_results):
    try:
        apiKey = API_KEYS.get("SCIENCE_DIRECT")
        if not apiKey or apiKey == "TU_CLAVE_DE_ELSEVIER": return []
        url = f"https://api.elsevier.com/content/search/scidir?query={url_quote(query)}&count={max_results}"
        headers = {"X-ELS-APIKey": apiKey, "Accept": "application/json"}
        response = requests.get(url, headers=headers, timeout=15)
        response.raise_for_status()
        data = response.json()
        if not data.get("search-results", {}).get("entry"): return []
        resultados = []
        for item in data["search-results"]["entry"]:
            resultados.append({
                "titulo": item.get("dc:title", "Sin título"),
                "autores": item.get("dc:creator", "Autor desconocido"),
                "fecha_publicacion": extraer_ano(item.get("prism:coverDate", [{}])[0].get('$')),
                "revista": item.get("prism:publicationName", "Desconocida"),
                "citas": int(item.get("citedby-count", 0)), # CORRECCIÓN
                "doi": item.get("prism:doi", "N/A"),
                "url": item.get("prism:url", ""),
                "fuente": "sciencedirect"
            })
        return resultados
    except Exception as e:
        print(f"Error en ScienceDirect: {e}")
        return []

# Las siguientes funciones no devuelven citas numéricas, por lo que no necesitan cambios
def buscar_en_doaj(query, max_results):
    try:
        url = f"https://doaj.org/api/v2/search/articles/{url_quote(query)}?pageSize={max_results}"
        response = requests.get(url, timeout=15)
        response.raise_for_status()
        data = response.json()
        if not data.get("results"): return []
        resultados = []
        for item in data["results"]:
            bib_entry = item.get('bibjson', {})
            autores = ", ".join([a.get('name', 'Desconocido') for a in bib_entry.get('author', [])]) or "Autor desconocido"
            doi = next((identifier['id'] for identifier in bib_entry.get('identifier', []) if identifier.get('type') == 'doi'), 'N/A')
            resultados.append({
                "titulo": limpiar_texto(bib_entry.get('title', 'Sin título')), "autores": autores,
                "fecha_publicacion": bib_entry.get('year', 'Desconocido'), "revista": bib_entry.get('journal', {}).get('title', 'Desconocida'),
                "citas": 'N/A', "doi": doi, "url": bib_entry.get('link', [{}])[0].get('url', ''), "fuente": "doaj"
            })
        return resultados
    except Exception as e:
        print(f"Error en DOAJ: {e}")
        return []

def buscar_en_core(query, max_results):
    try:
        api_key = os.environ.get('CORE_API_KEY')
        url = f"https://api.core.ac.uk/v3/search/works"
        headers = {'Authorization': f'Bearer {api_key}'}
        payload = {"q": query, "limit": max_results}
        response = requests.post(url, headers=headers, json=payload, timeout=15)
        if response.status_code == 401: print("ADVERTENCIA: Clave de API para CORE no es válida o ha expirado."); return []
        response.raise_for_status()
        data = response.json()
        if not data.get("results"): return []
        resultados = []
        for item in data["results"]:
            autores = ", ".join([a.get('name', 'Desconocido') for a in item.get('authors', [])]) or "Autor desconocido"
            resultados.append({
                "titulo": limpiar_texto(item.get("title", "Sin título")), "autores": autores,
                "fecha_publicacion": item.get("yearPublished", "Desconocido"), "revista": item.get("journal", {}).get("title", "Desconocida") if item.get("journal") else "Desconocida",
                "citas": 'N/A', "doi": item.get("doi", "N/A"), "url": item.get("downloadUrl", ""), "fuente": "core"
            })
        return resultados
    except Exception as e:
        print(f"Error en CORE: {e}")
        return []

def buscar_en_arxiv(query, max_results):
    try:
        url = f"http://export.arxiv.org/api/query?search_query=all:{url_quote(query)}&start=0&max_results={max_results}"
        response = requests.get(url, timeout=15)
        response.raise_for_status()
        root = ET.fromstring(response.content)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        resultados = []
        for entry in root.findall('atom:entry', ns):
            title_element = entry.find('atom:title', ns)
            titulo = title_element.text.strip() if title_element is not None and title_element.text else ""

            author_elements = [author.find('atom:name', ns) for author in entry.findall('atom:author', ns)]
            autores = ", ".join([elem.text for elem in author_elements if elem is not None and elem.text])

            fecha_element = entry.find('atom:published', ns)
            fecha = fecha_element.text if fecha_element is not None and fecha_element.text else ""

            pdf_link = next((link.get('href') for link in entry.findall('atom:link', ns) if link.get('title') == 'pdf'), "")

            doi_link_element = entry.find('atom:link[@title="doi"]', ns)
            doi = 'N/A'
            if doi_link_element is not None:
                doi_href = doi_link_element.get('href')
                if doi_href:
                    doi = doi_href.replace('https://doi.org/', '')
            
            resultados.append({
                "titulo": limpiar_texto(titulo),
                "autores": autores,
                "fecha_publicacion": extraer_ano(fecha),
                "revista": "arXiv",
                "citas": "N/A",
                "doi": doi,
                "url": pdf_link,
                "fuente": "arxiv"
            })
        return resultados
    except Exception as e:
        print(f"Error en ArXiv: {e}")
        return []

def buscar_en_pubmed(query, max_results):
    try:
        base_url = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"
        search_url = f"{base_url}/esearch.fcgi?db=pubmed&term={url_quote(query)}&retmax={max_results}&retmode=json&api_key={API_KEYS.get('PUBMED', '')}"
        search_response = requests.get(search_url, timeout=15)
        search_response.raise_for_status()
        ids = search_response.json().get("esearchresult", {}).get("idlist", [])
        if not ids: return []
        id_str = ",".join(ids)
        fetch_url = f"{base_url}/esummary.fcgi?db=pubmed&id={id_str}&retmode=json&api_key={API_KEYS.get('PUBMED', '')}"
        fetch_response = requests.get(fetch_url, timeout=15)
        fetch_response.raise_for_status()
        results_data = fetch_response.json().get("result", {})
        resultados = []
        for pmid in ids:
            item = results_data.get(pmid)
            if not item: continue
            doi = next((article_id.get('value') for article_id in item.get('articleids', []) if article_id.get('idtype') == 'doi'), 'N/A')
            resultados.append({
                "titulo": limpiar_texto(item.get("title", "Sin título")), "autores": ", ".join([a.get('name', 'Desconocido') for a in item.get('authors', [])]) or "Autor desconocido",
                "fecha_publicacion": extraer_ano(item.get("pubdate", "Desconocido")), "revista": item.get("source", "Desconocida"),
                "citas": "N/A", "doi": doi, "url": f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/", "fuente": "pubmed"
            })
        return resultados
    except Exception as e:
        print(f"Error en PubMed: {e}")
        return []
    
@app.route('/bibliografia', methods=['GET'])
def obtener_bibliografia():
    article_id = request.args.get('id')
    if not article_id:
        return jsonify({"error": "No se proporcionó ID del artículo"}), 400

    # Usamos la API de OpenAlex que es excelente para esto
    # Si el ID es un DOI, OpenAlex lo resuelve automáticamente
    url = f"https://api.openalex.org/works/https://doi.org/{article_id}" if "10." in article_id else f"https://api.openalex.org/works/{article_id}"
    
    try:
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        data = response.json()
        
        referenced_works_urls = data.get('referenced_works', [])
        
        # Para no hacer miles de llamadas, solo tomaremos las primeras 15 referencias
        # En una versión más avanzada, se podría implementar paginación
        referencias = []
        if referenced_works_urls:
            # Aquí idealmente haríamos una llamada por cada referencia para obtener sus detalles
            # Por simplicidad y rapidez, devolveremos solo las URLs por ahora.
            # Lógica mejorada (requiere más tiempo de carga):
            # for ref_url in referenced_works_urls[:15]:
            #     ref_data = requests.get(ref_url).json()
            #     referencias.append(...)
            
            # Lógica simple:
            referencias = [{"titulo": url.replace("https://openalex.org/", ""), "autores": "Varios", "ano": "N/A", "fuente": "OpenAlex"} for url in referenced_works_urls[:20]]

        return jsonify({"referencias": referencias})

    except requests.exceptions.RequestException as e:
        print(f"Error en la API de OpenAlex: {e}")
        return jsonify({"error": "No se pudo conectar con la API de OpenAlex"}), 500
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# ========================================================================
# Health check y Main
# ========================================================================
@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({"status": "ok", "message": "Servidor funcionando correctamente"})

if __name__ == '__main__':
    print("Iniciando servidor de búsqueda científica...")
    app.run(debug=True, port=5000)