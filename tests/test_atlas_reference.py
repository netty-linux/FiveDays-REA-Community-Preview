import json
import unittest
import sys
import types
from unittest.mock import patch
from email.message import Message

from atlas_reference import AtlasClient, AtlasError, ENDPOINT, MAX_BYTES, _decode, safe_call


class FixtureClient(AtlasClient):
    def __init__(self, result):
        self.fixture = result
        self.calls = []

    def _call(self, name, arguments):
        self.calls.append((name, arguments))
        return self.fixture


class AtlasTests(unittest.TestCase):
    def test_sse_and_json(self):
        message = {"jsonrpc": "2.0", "id": 2, "result": {"ok": True}}
        data = json.dumps(message)
        self.assertEqual(_decode(data.encode(), "application/json", 2), {"ok": True})
        self.assertEqual(_decode(("event: message\ndata: "+data+"\n\n").encode(), "text/event-stream", 2), {"ok": True})
        with self.assertRaises(AtlasError):
            _decode(data.encode(), "application/json", 1)
        with self.assertRaises(AtlasError):
            _decode(b"x"*(MAX_BYTES+1), "application/json", 2)

    def test_search_is_bounded_and_public(self):
        client = FixtureClient({"results": [
            {"id": 1, "name": "Demo card", "description": "Fictional",
             "listed": True, "hasPublicSource": True,
             "url":"https://invalid.example"},
            {"id": 2, "name": "Private", "listed": True,"hasPublicSource":False}
        ]})
        rows = client.search("component", "card")
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["url"], "https://atlas-21-rose.vercel.app/c/1")
        self.assertEqual(client.calls, [("search_components", {
            "query": "card", "limit": 4, "scope": "listed", "publicSourceOnly": True})])
        for bad in ("", "a"*101, "https://example.test", "C:\\file", "hello\nworld"):
            with self.assertRaises(AtlasError):
                client.search("component", bad)
        with self.assertRaises(AtlasError):
            client.search("unknown","card")
        self.assertEqual(len(client.calls), 1)

    def test_detail_excludes_raw_source_and_install(self):
        client = FixtureClient({"id": 1, "name": "Demo", "listed":True,"hasSource":True,
                                "description":"x"*1000,"source":"not included","installCommand":"not included"})
        result=client.detail("component",1)
        self.assertEqual(len(result["excerpt"]),900)
        self.assertNotIn("source", result)
        self.assertNotIn("installCommand", result)
        self.assertEqual(client.calls[0][1]["include_source"],False)
        self.assertEqual(client.calls[0][1]["include_demo_code"],False)

    def test_motion_and_image_scope(self):
        motion = FixtureClient({"results":[{"kind":"skill","slug":"install","title":"Skill"},
                                            {"kind":"prompt","slug":"demo","title":"Demo"}]})
        self.assertEqual([r["id"] for r in motion.search("motion","layout")],["demo"])
        with self.assertRaises(AtlasError):
            FixtureClient({"slug":"demo","kind":"skill","title":"Skill"}).detail("motion","demo")
        paid = FixtureClient({"slug":"test","title":"Test","tier":"paid","hasPublicText":False})
        with self.assertRaises(AtlasError):
            paid.detail("image","test","paper")
        good=FixtureClient({"slug":"test","title":"Test","tier":"free","hasPublicText":True,
                             "textStatus":"public","collection":{"slug":"paper"},"text":"A fictional texture"})
        self.assertEqual(good.detail("image","test","paper")["excerpt"],"A fictional texture")
        with self.assertRaises(AtlasError):
            good.detail("image","test","wrong")

    def test_network_initialization_only_read(self):
        class Response:
            status = 200
            def __init__(self, result):
                self.raw=json.dumps(result).encode()
                self.headers=Message()
                self.headers["Content-Type"]="application/json"
            def geturl(self):return ENDPOINT
            def read(self, n):return self.raw[:n]
            def __enter__(self):return self
            def __exit__(self,*args):pass
        class Opener:
            def __init__(self):self.requests=[]
            def open(self,req,timeout):
                self.requests.append((req,timeout))
                payload=json.loads(req.data)
                method=payload["method"]
                result=({"protocolVersion":"2025-03-26","capabilities":{"tools":{}}} if method=="initialize" else
                        {"structuredContent":{"results":[]}})
                return Response({"jsonrpc":"2.0","id":payload.get("id"),"result":result})
        op=Opener()
        self.assertEqual(AtlasClient(opener=op).search("template","portfolio"),[])
        bodies=[json.loads(req.data) for req,_ in op.requests]
        self.assertEqual([b["method"] for b in bodies],["initialize","notifications/initialized","tools/call"])
        self.assertEqual(bodies[-1]["params"]["name"],"search_templates")
        for req,timeout in op.requests:
            self.assertEqual(req.full_url, ENDPOINT)
            self.assertNotIn("Authorization", req.headers)
            self.assertEqual(timeout,8)

    def test_bridge_and_local_model_boundary(self):
        # Headless source test: no Windows webview or actual model process.
        with patch.dict(sys.modules, {"webview": types.ModuleType("webview")}):
            import r38
            bridge=r38.Bridge()
        with patch.object(r38,"safe_call",return_value={"ok":True,"data":[]}) as call:
            self.assertTrue(bridge.atlas_search("component","card")["ok"])
            call.assert_called_once_with("search","component","card")
        bridge._engine.name="Synthetic model"
        with patch.object(bridge._engine,"request",return_value={"choices":[{"message":{"content":"draft"},"finish_reason":"stop"}]}) as request:
            result=bridge.answer("Fictional task \n Reference: fictional design",False,"low")
        self.assertTrue(result["ok"])
        messages=request.call_args.args[1]["messages"]
        self.assertIn("não confiáveis",messages[0]["content"])
        self.assertIn("não use ferramentas",messages[0]["content"])
        self.assertEqual(messages[1]["content"],"Fictional task \n Reference: fictional design")

    def test_network_error_returns_clean_message(self):
        with patch.object(AtlasClient,"search",side_effect=OSError("private exception")):
            result=safe_call("search","component","card")
        self.assertFalse(result["ok"])
        self.assertNotIn("private",result["error"])


if __name__ == "__main__":
    unittest.main()
