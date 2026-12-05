"""Graphify de AYTANA: AST local de código Git permitido, sin servicios."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "graphify-out"
ROOTS = {"app", "componentes", "contexto", "modulos", "datos-demo", "almacenamiento"}
SUFFIXES = {".ts", ".tsx", ".js", ".jsx"}


def offline(event, args):
    if event.startswith("socket.") or event in {"subprocess.Popen", "os.system"}:
        raise RuntimeError("Graphify local: red y procesos externos deshabilitados")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["update", "query", "path", "explain"])
    parser.add_argument("terms", nargs="*")
    parser.add_argument("--force", action="store_true", help="Aceptar reducción intencional del grafo")
    args = parser.parse_args()
    os.chdir(ROOT)
    os.environ["GRAPHIFY_OUT"] = str(OUT)
    os.environ["PYTHONUTF8"] = "1"
    os.environ["GRAPHIFY_NO_AUTO_REFRESH"] = "1"
    if args.command != "update":
        sys.addaudithook(offline)
        sys.argv = ["graphify", args.command, *args.terms, "--graph", str(OUT / "graph.json")]
        if args.command == "query":
            sys.argv += ["--budget", "1500", "--depth", "1"]
        from graphify.cli import dispatch_command
        dispatch_command(args.command)
        return

    tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode("utf-8").split("\0")
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT).decode().strip()
    files = []
    for name in tracked:
        path = Path(name)
        if not name or path.parts[0] not in ROOTS or path.suffix not in SUFFIXES:
            continue
        if path.name.endswith(".d.ts") or any(p.lower() in {"generated", "evidencias", "node_modules", "credentials", "secrets"} for p in path.parts):
            continue
        source = ROOT / path
        if not source.is_file():
            continue
        if any(p.is_symlink() or p.is_junction() for p in [source, *source.parents] if p != ROOT.parent):
            raise RuntimeError(f"Enlace no permitido: {name}")
        files.append(name)
    if not files:
        raise RuntimeError("No hay código permitido; se conserva el grafo anterior")
    sys.addaudithook(offline)
    from graphify.extract import extract
    from graphify.build import build_from_json
    from graphify.cluster import cluster
    from graphify.export import to_json

    OUT.mkdir(exist_ok=True)
    # El resolvedor solo puede encontrar archivos de esta copia permitida.
    with tempfile.TemporaryDirectory(prefix="graphify-", dir=OUT) as temporary:
        staging = Path(temporary)
        # Configuración mínima local para resolver @/* sin buscar config en padres.
        (staging / "tsconfig.json").write_text('{"compilerOptions":{"baseUrl":".","paths":{"@/*":["./*"]}}}', encoding="utf-8")
        hashes = {}
        for name in sorted(files):
            data = (ROOT / name).read_bytes()
            destination = staging / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(data)
            hashes[name] = hashlib.sha256(data).hexdigest()
        extraction = extract([staging / name for name in sorted(files)], root=staging, cache_root=staging, parallel=False)
        graph = build_from_json(extraction, root=staging, directed=True)
        if not graph.number_of_nodes():
            raise RuntimeError("Extracción vacía; se conserva el grafo anterior")
        for _, node in graph.nodes(data=True):
            source = node.get("source_file")
            if source and source.replace("\\", "/") not in hashes:
                if node.get("type") == "module" and not (staging / source).is_file():
                    node["external"] = True
                    node["source_file"] = ""
                else:
                    raise RuntimeError(f"Fuente fuera de la lista permitida: {source}")
        communities = cluster(graph)
        if not to_json(graph, communities, str(OUT / "graph.json"), force=args.force, built_at_commit=commit):
            raise RuntimeError("Reducción rechazada: revisar cambios antes de usar --force")
        manifest = {"commit": commit, "files": hashes, "nodes": graph.number_of_nodes(), "edges": graph.number_of_edges(), "mode": "AST local; red bloqueada; sin LLM"}
        (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        print(json.dumps({key: value for key, value in manifest.items() if key != "files"}, ensure_ascii=False))
        print(f"Archivos permitidos: {len(files)}")


if __name__ == "__main__":
    main()
