"""Servicio de PDFs del glosario de Ummana (Cloud Run).
Recibe el HTML de un documento (el mismo formato de glosario-fuentes) y devuelve el PDF hecho con WeasyPrint,
con el mismo CSS, fuentes e imágenes que los PDFs originales. No guarda nada.
Solo atiende pedidos con un token de Firebase Auth válido del proyecto ummanasistema."""
import os, re
from flask import Flask, request, Response, jsonify
import weasyprint
from google.oauth2 import id_token
from google.auth.transport import requests as greq

BASE = os.path.dirname(os.path.abspath(__file__))
PROYECTO = 'ummanasistema'
ORIGENES = {'https://ummanos.com.ar'}
MAX_HTML = 1_500_000
TIGHT = '.rows .r,.faq .q{padding:2.3mm 0 2.5mm}.contact{margin-top:5mm}h2{margin-top:6.5mm}.callout{margin:4mm 0}'
TIGHT2 = '.rows .r,.faq .q{padding:1.7mm 0 1.9mm}h2{margin-top:5mm;margin-bottom:2mm}p{margin-bottom:2.2mm}.sub{margin-bottom:4.5mm;padding-bottom:4.5mm}.contact{margin-top:4mm;padding:3mm 5mm}ul.list li{margin-bottom:.8mm}.callout{padding:3mm 5mm;margin:3mm 0}'
app = Flask(__name__)
_req = greq.Request()

class SoloLocales(weasyprint.URLFetcher):
    # el PDF solo puede usar las fuentes e imágenes de este servicio (nada de internet)
    def fetch(self, url, headers=None):
        if url.startswith('file://') and os.path.realpath(url[7:]).startswith(BASE + '/'):
            return super().fetch(url, headers)
        raise ValueError('recurso no permitido: ' + url[:80])
solo_locales = SoloLocales(allowed_protocols=['file'])

def paginas(h):
    return len(weasyprint.HTML(string=h, base_url=BASE + '/', url_fetcher=solo_locales).render().pages)

def cors(resp):
    o = request.headers.get('Origin', '')
    if o in ORIGENES:
        resp.headers['Access-Control-Allow-Origin'] = o
        resp.headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type'
        resp.headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
        resp.headers['Access-Control-Max-Age'] = '3600'
        resp.headers['Vary'] = 'Origin'
    return resp

@app.after_request
def _cors(r):
    return cors(r)

@app.route('/pdf', methods=['POST', 'OPTIONS'])
def pdf():
    if request.method == 'OPTIONS':
        return Response(status=204)
    tok = request.headers.get('Authorization', '').removeprefix('Bearer ').strip()
    try:
        info = id_token.verify_firebase_token(tok, _req, audience=PROYECTO)
        if not info or info.get('iss') != f'https://securetoken.google.com/{PROYECTO}':
            raise ValueError('token')
    except Exception:
        return jsonify(error='sin permiso'), 401
    data = request.get_json(silent=True) or {}
    html = data.get('html') or ''
    if not html or len(html) > MAX_HTML:
        return jsonify(error='html vacío o muy grande'), 400
    html = re.sub(r'<base [^>]*>', '', html)
    # mismo ajuste que build.py: si con menos espacio vertical entra en menos hojas, se usa (nunca achica la letra)
    if TIGHT not in html:
        base = paginas(html)
        for t in (TIGHT, TIGHT + TIGHT2):
            cand = html.replace('</style>', t + '</style>', 1)
            if paginas(cand) < base:
                html = cand
                break
    pdf = weasyprint.HTML(string=html, base_url=BASE + '/', url_fetcher=solo_locales).write_pdf()
    return Response(pdf, mimetype='application/pdf')

@app.get('/')
def ok():
    return 'ok'
