"""Optional, read-only design reference client for the public Atlas 21 MCP.

No credentials, model-selected tools, filesystem access, or background network
requests. Each call is initiated by a deliberate user action in the UI.
"""
import json
import re
import urllib.error
import urllib.request

ENDPOINT = "https://atlas-21-mcp.vercel.app/api/mcp"
PROTOCOL = "2025-03-26"
MAX_BYTES = 512_000
MAX_EXCERPT = 900
CATEGORIES = {
    "component": ("search_components", {"scope": "listed", "publicSourceOnly": True}),
    "template": ("search_templates", {}),
    "motion": ("search_motion", {"kind": "prompt"}),
    "image": ("search_slp", {"tier": "free", "text": "public", "include_hidden": False}),
}


class AtlasError(ValueError):
    pass


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        raise AtlasError("Redirecionamento não permitido.")


def _decode(raw, media, expected_id):
    if len(raw) > MAX_BYTES:
        raise AtlasError("Resposta do Atlas excede o limite.")
    text = raw.decode("utf-8")
    if media == "text/event-stream":
        # Streamable HTTP uses SSE; support multiple events and multiline data.
        events, lines = [], []
        for line in text.splitlines() + [""]:
            if line.startswith("data:"):
                lines.append(line[5:].lstrip(" "))
            elif not line and lines:
                events.append(json.loads("\n".join(lines)))
                lines = []
    elif media == "application/json":
        events = [json.loads(text)]
    else:
        raise AtlasError("Formato de resposta inesperado.")
    for message in events:
        if isinstance(message, dict) and message.get("jsonrpc") == "2.0" and message.get("id") == expected_id:
            if "error" in message or not isinstance(message.get("result"), dict):
                raise AtlasError("Atlas não pôde concluir a consulta.")
            return message["result"]
    raise AtlasError("Resposta MCP sem o identificador esperado.")


class AtlasClient:
    def __init__(self, opener=None):
        self.opener = opener or urllib.request.build_opener(NoRedirect())
        self.session = None
        self.next_id = 0

    def _rpc(self, method, params=None, notification=False):
        payload = {"jsonrpc": "2.0", "method": method}
        if params is not None:
            payload["params"] = params
        if not notification:
            self.next_id += 1
            payload["id"] = self.next_id
        headers = {
            "Accept": "application/json, text/event-stream",
            "Content-Type": "application/json",
            "User-Agent": "FiveDays-Community-Atlas/1",
            "MCP-Protocol-Version": PROTOCOL,
        }
        if self.session:
            headers["Mcp-Session-Id"] = self.session
        request = urllib.request.Request(ENDPOINT, json.dumps(payload, ensure_ascii=False).encode("utf-8"), headers)
        with self.opener.open(request, timeout=8) as response:
            if response.geturl() != ENDPOINT:
                raise AtlasError("Origem da resposta não autorizada.")
            if response.headers.get("Mcp-Session-Id"):
                self.session = response.headers["Mcp-Session-Id"]
            raw = response.read(MAX_BYTES + 1)
            if notification:
                if response.status not in (200, 202, 204) or len(raw) > MAX_BYTES:
                    raise AtlasError("Inicialização MCP incompleta.")
                return None
            return _decode(raw, response.headers.get_content_type(), self.next_id)

    def _call(self, name, arguments):
        init = self._rpc("initialize", {
            "protocolVersion": PROTOCOL, "capabilities": {},
            "clientInfo": {"name": "FiveDays-Community-Atlas", "version": "1.0.0"},
        })
        if init.get("protocolVersion") != PROTOCOL or "tools" not in init.get("capabilities", {}):
            raise AtlasError("Versão ou capacidade MCP incompatível.")
        self._rpc("notifications/initialized", notification=True)
        result = self._rpc("tools/call", {"name": name, "arguments": arguments})
        if result.get("isError"):
            raise AtlasError("Atlas não pôde concluir a consulta.")
        obj = result.get("structuredContent")
        if obj is None:
            items = result.get("content", [])
            if not isinstance(items, list) or len(items) != 1 or not isinstance(items[0], dict) or items[0].get("type") != "text":
                raise AtlasError("Conteúdo MCP incompatível.")
            obj = json.loads(items[0]["text"])
        if not isinstance(obj, dict):
            raise AtlasError("Conteúdo MCP incompatível.")
        return obj

    def search(self, category, query):
        if not isinstance(category, str) or category not in CATEGORIES or not isinstance(query, str):
            raise AtlasError("Selecione um acervo e informe palavras-chave de design.")
        query = query.strip()
        if not (1 <= len(query) <= 100):
            raise AtlasError("Use de 1 a 100 caracteres de palavras-chave.")
        # Never accept full prompts, URLs, file paths, or multiline content.
        if not re.fullmatch(r"[\w .,-]+", query, re.UNICODE):
            raise AtlasError("Use apenas palavras-chave de design, sem links ou dados privados.")
        name, filters = CATEGORIES[category]
        obj = self._call(name, {"query": query, "limit": 4, **filters})
        rows = obj.get("results")
        if not isinstance(rows, list):
            raise AtlasError("Lista do Atlas incompatível.")
        results = []
        for row in rows[:4]:
            if not isinstance(row, dict):
                continue
            if category == "component" and (row.get("listed") is not True or row.get("hasPublicSource") is not True):
                continue
            if category == "motion" and row.get("kind") != "prompt":
                continue
            if category == "image" and (row.get("tier") != "free" or row.get("hasPublicText") is not True):
                continue
            ref = _reference(category, row)
            if ref:
                results.append(ref)
        return results

    def detail(self, category, identifier, collection=""):
        if category in ("component", "template"):
            if type(identifier) is not int or not 0 < identifier < 2**53:
                raise AtlasError("Referência inválida.")
            if category == "component":
                obj = self._call("get_component", {"id": identifier, "include_source": False, "include_demo_code": False, "include_prompt": False})
                if obj.get("id") != identifier or obj.get("listed") is not True or obj.get("hasSource") is not True:
                    raise AtlasError("Componente público não confirmado.")
            else:
                obj = self._call("get_template", {"id": identifier, "include_prompt": True})
                if obj.get("id") != identifier:
                    raise AtlasError("Template incompatível.")
        elif category == "motion":
            if not _slug(identifier):
                raise AtlasError("Referência inválida.")
            obj = self._call("get_motion_prompt", {"slug": identifier})
            if obj.get("slug") != identifier or obj.get("kind") != "prompt" or obj.get("skill") or obj.get("promptShared") is not True:
                raise AtlasError("Prompt público não confirmado.")
        elif category == "image":
            if not _slug(identifier) or not _slug(collection):
                raise AtlasError("Referência inválida.")
            obj = self._call("get_slp_prompt", {"prompt": identifier, "collection": collection})
            if obj.get("slug") != identifier or obj.get("tier") != "free" or obj.get("hasPublicText") is not True or obj.get("textStatus") != "public" or not isinstance(obj.get("collection"), dict) or obj["collection"].get("slug") != collection:
                raise AtlasError("Prompt gratuito e público não confirmado.")
        else:
            raise AtlasError("Acervo inválido.")
        ref = _reference(category, obj)
        if not ref:
            raise AtlasError("Referência do Atlas incompatível.")
        # Keep only a short excerpt or description. Never expose install commands,
        # source bundles, private prompts, images or executable instructions.
        field = {"component": "description", "template": "prompt", "motion": "prompt", "image": "text"}[category]
        excerpt = _text(obj.get(field) or obj.get("description"), MAX_EXCERPT)
        return {**ref, "excerpt": excerpt, "license": _text(obj.get("license"), 80)}


def _slug(value):
    return isinstance(value, str) and bool(re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}", value))


def _text(value, limit):
    if not isinstance(value, str):
        return ""
    return " ".join(value.split())[:limit]


def _reference(category, obj):
    title = _text(obj.get("name") or obj.get("title"), 120)
    if category in ("component", "template"):
        identifier = obj.get("id")
        if type(identifier) is not int or not 0 < identifier < 2**53:
            return None
        path = ("c" if category == "component" else "t") + "/" + str(identifier)
        collection = ""
    else:
        identifier = obj.get("slug")
        if not _slug(identifier):
            return None
        collection = obj.get("collection", "") if category == "image" else ""
        if isinstance(collection, dict):
            collection = collection.get("slug")
        if category == "image" and not _slug(collection):
            return None
        path = "motion/" + identifier if category == "motion" else "slp/p/" + collection + "/" + identifier
    if not title:
        return None
    # Derive provenance from fixed public showcase paths, not URLs returned by the server.
    return {"category": category, "id": identifier, "collection": collection, "title": title,
            "description": _text(obj.get("description") or obj.get("stack") or obj.get("category"), 240),
            "url": "https://atlas-21-rose.vercel.app/" + path}


def safe_call(action, *args):
    try:
        return {"ok": True, "data": getattr(AtlasClient(), action)(*args)}
    except AtlasError as error:
        return {"ok": False, "error": str(error)}
    except (OSError, ValueError, KeyError, TypeError, AttributeError, IndexError):
        return {"ok": False, "error": "Atlas indisponível ou resposta incompatível. Continue localmente ou tente novamente."}
