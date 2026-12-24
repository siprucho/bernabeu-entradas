#!/usr/bin/env python3
"""Arranca Entradas Bernabéu y la abre en el navegador.

    python ejecutar.py                 compila la app y la sirve
    python ejecutar.py --dev           modo desarrollo, con recarga al guardar
    python ejecutar.py --demo          sirve la versión ya compilada, sin Node.js
    python ejecutar.py --puerto 9000   elige otro puerto

Solo usa la biblioteca estándar de Python (3.9 o superior). Si Node.js no está
instalado, sirve la versión ya compilada de la carpeta demo/.
"""
import argparse
import functools
import http.server
import re
import shutil
import subprocess
import sys
import threading
import webbrowser
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
DEMO = RAIZ / "demo"
DEMO_HTML = "entradas-bernabeu.html"
NODE_MINIMO = (22, 12)


def node_disponible():
    """Devuelve la ruta de npm si hay un Node.js válido; si no, explica por qué y devuelve None."""
    node, npm = shutil.which("node"), shutil.which("npm")
    if not node or not npm:
        print("No se ha encontrado Node.js.")
        return None
    salida = subprocess.run([node, "--version"], capture_output=True, text=True).stdout
    version = re.match(r"v(\d+)\.(\d+)", salida)
    if not version or tuple(map(int, version.groups())) < NODE_MINIMO:
        print(f"Hace falta Node.js {NODE_MINIMO[0]}.{NODE_MINIMO[1]} o superior y tienes {salida.strip()}.")
        return None
    return npm


def ejecutar(*orden):
    resultado = subprocess.run(orden, cwd=RAIZ)
    if resultado.returncode:
        sys.exit(f"Ha fallado: {' '.join(orden[1:])}")


def instalar(npm):
    """Instala las dependencias la primera vez y cuando cambia package-lock.json."""
    marca = RAIZ / "node_modules" / ".package-lock.json"
    if not marca.exists() or marca.stat().st_mtime < (RAIZ / "package-lock.json").stat().st_mtime:
        print("Instalando dependencias (solo la primera vez)...")
        ejecutar(npm, "ci")


class Servidor(http.server.SimpleHTTPRequestHandler):
    # Windows puede asociar .js a text/plain, y el navegador rechazaría los módulos.
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".css": "text/css",
        ".woff2": "font/woff2",
    }

    def log_message(self, *_):
        pass


def servir(carpeta, pagina, puerto, abrir):
    manejador = functools.partial(Servidor, directory=str(carpeta))
    try:
        servidor = http.server.ThreadingHTTPServer(("127.0.0.1", puerto), manejador)
    except OSError:
        sys.exit(f"El puerto {puerto} está ocupado. Prueba con: python ejecutar.py --puerto {puerto + 1}")
    url = f"http://localhost:{puerto}/{pagina}"
    print(f"\nListo: {url}\nPulsa Ctrl+C para parar.", flush=True)
    if abrir:
        threading.Timer(0.5, webbrowser.open, [url]).start()
    with servidor:
        servidor.serve_forever()


def main():
    p = argparse.ArgumentParser(description="Arranca Entradas Bernabéu.")
    modo = p.add_mutually_exclusive_group()
    modo.add_argument("--dev", action="store_true", help="modo desarrollo, con recarga al guardar")
    modo.add_argument("--demo", action="store_true", help="sirve la versión ya compilada, sin Node.js")
    p.add_argument("--puerto", type=int, default=8000, help="puerto local (8000 por defecto)")
    p.add_argument("--sin-navegador", action="store_true", help="no abre el navegador")
    a = p.parse_args()

    npm = None if a.demo else node_disponible()
    if npm is None:
        if a.dev:
            sys.exit("El modo desarrollo lo necesita. Descárgalo en https://nodejs.org")
        if not a.demo:
            print("Se usa la versión ya compilada: no incluirá los cambios que hagas en src/.")
        servir(DEMO, DEMO_HTML, a.puerto, not a.sin_navegador)
        return

    instalar(npm)
    if a.dev:
        orden = [npm, "run", "dev", "--", "--port", str(a.puerto), "--strictPort"]
        ejecutar(*orden, *([] if a.sin_navegador else ["--open"]))
    else:
        print("Compilando...", flush=True)
        ejecutar(npm, "run", "build")
        servir(RAIZ / "dist", "", a.puerto, not a.sin_navegador)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nParado.")
