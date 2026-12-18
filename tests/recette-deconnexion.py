"""Recette locale de la démo protégée (vrai garde d'accès, données exclusivement fictives).

Compiler avec npm run build:demo, installer Playwright et Chromium, puis :
python3 tests/recette-deconnexion.py
"""
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
# Adaptateur HTTP de test du Worker Cloudflare, sans réseau externe ni comptes réels.
HTTP = """
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import worker from './cloudflare/worker.js';
const dist = resolve(process.argv[2]);
const mime = { '.js':'text/javascript', '.css':'text/css', '.html':'text/html', '.woff2':'font/woff2' };
const env = { DEMO_MOT_DE_PASSE:'recette-test', ASSETS:{ fetch: async req => {
  const name = new URL(req.url).pathname;
  const file = resolve(dist, '.' + (name === '/' ? '/index.html' : name));
  if (!file.startsWith(dist + '/')) return new Response('Introuvable', { status: 404 });
  try { return new Response(await readFile(file), { headers: { 'Content-Type': mime[extname(file)] || 'application/octet-stream' } }); }
  catch { return new Response('Introuvable', { status: 404 }); }
}}};
const srv = createServer(async (req,res) => {
  try {
    const body = [];
    for await (const chunk of req) body.push(chunk);
    const r = await worker.fetch(new Request('http://' + req.headers.host + req.url, {
      method:req.method, headers:req.headers, ...(req.method === 'POST' ? { body:Buffer.concat(body) } : {})
    }), env);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) { console.error(e); res.writeHead(500); res.end(); }
});
srv.listen(0, '127.0.0.1', () => console.log(srv.address().port));
"""


class Deconnexion(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.tmp.cleanup)
        tmp = Path(cls.tmp.name)
        (tmp / "package.json").write_text('{"type":"module"}')
        (tmp / "http.mjs").write_text(HTTP)
        subprocess.run(["node", str(ROOT / "node_modules/typescript/bin/tsc"),
                        "cloudflare/worker.ts", "--outDir", str(tmp),
                        "--module", "nodenext", "--target", "es2022", "--skipLibCheck"],
                       cwd=ROOT, check=True, capture_output=True)
        cls.server = subprocess.Popen(["node", str(tmp / "http.mjs"), str(ROOT / "dist")],
                                      stdout=subprocess.PIPE, text=True)
        def arreter():
            cls.server.terminate()
            try:
                cls.server.wait(timeout=5)
            except subprocess.TimeoutExpired:
                cls.server.kill()
                cls.server.wait()
            cls.server.stdout.close()
        cls.addClassCleanup(arreter)
        cls.url = f"http://127.0.0.1:{cls.server.stdout.readline().strip()}"
        cls.api = sync_playwright().start()
        cls.addClassCleanup(cls.api.stop)
        cls.browser = cls.api.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        cls.addClassCleanup(cls.browser.close)

    def parcours(self, width):
        ctx = self.browser.new_context(viewport={"width": width, "height": 900}, reduced_motion="reduce")
        self.addCleanup(ctx.close)
        page = ctx.new_page()
        page.goto(self.url)
        expect(page.get_by_role("heading", name="Bienvenue sur REMCO")).to_be_visible()
        page.evaluate("""() => {
          localStorage.setItem('rem-demo-v1', JSON.stringify({v:4,imp:{emps:[{nni:'A12345',nom:'Ancien test externe'}]}}))
          localStorage.setItem('rem-habilitations-demo', JSON.stringify({habilitations:[{nni:'A12345',nom:'Ancien test externe'}],historique:[]}))
        }""")
        page.locator("#mdp").fill("recette-test")
        page.get_by_role("button", name="Entrer", exact=True).click()
        expect(page.locator("#main h1")).to_be_visible()
        page.locator('select[aria-label="Profil"]').select_option("ig")
        page.evaluate("location.hash='admin/imports'")
        expect(page.get_by_text("L’import de fichiers RH est désactivé", exact=False)).to_be_visible()
        expect(page.locator("#imp")).to_have_count(0)
        data = page.evaluate("localStorage.getItem('rem-public-demo-v1')")
        self.assertTrue(data)
        self.assertTrue(any(c["name"] == "rem_demo" for c in ctx.cookies()))
        avatar = page.locator("summary[aria-label^='Menu du compte']")
        avatar.click()
        expect(page.get_by_role("button", name="Aide", exact=True)).to_be_visible()
        page.keyboard.press("Escape")
        expect(avatar).to_be_focused()
        avatar.click()
        logout = page.get_by_role("button", name="Se déconnecter", exact=True)
        expect(logout).to_be_visible()
        logout.click()
        expect(page.get_by_role("heading", name="Bienvenue sur REMCO")).to_be_visible()
        self.assertFalse(any(c["name"] == "rem_demo" for c in ctx.cookies()))
        self.assertEqual(page.evaluate("localStorage.getItem('rem-public-demo-v1')"), data)
        page.goto(self.url + "/#admin/campagne")
        expect(page.get_by_role("heading", name="Bienvenue sur REMCO")).to_be_visible()
        page.locator("#mdp").fill("recette-test")
        page.get_by_role("button", name="Entrer", exact=True).click()
        expect(page.locator("#main h1")).to_be_visible()
        self.assertEqual(page.evaluate("localStorage.getItem('rem-public-demo-v1')"), data)

    def test_isolation_et_reinitialisation(self):
        ctx = self.browser.new_context(viewport={"width": 1366, "height": 900}, reduced_motion="reduce")
        self.addCleanup(ctx.close)
        page = ctx.new_page()
        page.goto(self.url)
        page.evaluate("""() => {
          localStorage.setItem('rem-demo-v1','ancien jeu de travail')
          localStorage.setItem('rem-habilitations-demo',JSON.stringify({habilitations:[{nni:'A12345',nom:'Ancien test externe'}],historique:[]}))
        }""")
        page.locator("#mdp").fill("recette-test")
        page.get_by_role("button", name="Entrer", exact=True).click()
        expect(page.locator("#main h1")).to_be_visible()
        page.locator('select[aria-label="Profil"]').select_option("ad")
        page.evaluate("location.hash='admin/droits'")
        table = page.locator("#main table").first
        expect(table.locator("tbody tr")).to_have_count(15)
        expect(table).not_to_contain_text("Ancien test externe")
        page.locator("#hb-sal").fill("A12345")
        page.locator("#hb-role").select_option("rh")
        page.get_by_role("button", name="Ajouter", exact=True).click()
        expect(page.locator(".hab-form")).to_contain_text("Choisissez un salarié ou un profil fictif")
        sal = page.locator("#hb-sal-l option").first.get_attribute("value")
        page.locator("#hb-sal").fill(sal)
        page.get_by_role("button", name="Ajouter", exact=True).click()
        expect(table.locator("tbody tr")).to_have_count(16)
        page.reload()
        expect(table.locator("tbody tr")).to_have_count(16)
        page.locator(".demo-raz").click()
        expect(page.locator(".mbox")).to_contain_text("habilitations simulées")
        page.get_by_role("button", name="Annuler", exact=True).click()
        expect(table.locator("tbody tr")).to_have_count(16)
        page.locator(".demo-raz").click()
        page.get_by_role("button", name="Confirmer la réinitialisation").click()
        page.locator('select[aria-label="Profil"]').select_option("ad")
        page.evaluate("location.hash='admin/droits'")
        expect(table.locator("tbody tr")).to_have_count(15)
        self.assertEqual(page.evaluate("localStorage.getItem('rem-demo-v1')"), "ancien jeu de travail")
        self.assertIn("Ancien test externe", page.evaluate("localStorage.getItem('rem-habilitations-demo')"))
        self.assertFalse(page.evaluate("!!JSON.parse(localStorage.getItem('rem-public-demo-v1')).habLocal"))

    def test_ordinateur(self):
        self.parcours(1366)

    def test_mobile(self):
        self.parcours(390)


if __name__ == "__main__":
    unittest.main(verbosity=2)
