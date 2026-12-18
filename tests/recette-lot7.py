"""Contrôles de non-régression du lot 7 sur une compilation de REM servie en local."""
import os
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class Recette(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        dist = Path(os.environ.get("REM_DIST", "dist")).resolve()
        if not (dist / "index.html").is_file():
            raise FileNotFoundError("Compiler REM avec npm run build ou indiquer REM_DIST.")
        cls.http = ThreadingHTTPServer(("127.0.0.1", 0), partial(Static, directory=str(dist)))
        Thread(target=cls.http.serve_forever, daemon=True).start()
        cls.api = sync_playwright().start()
        cls.browser = cls.api.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.api.stop()
        cls.http.shutdown()
        cls.http.server_close()

    def start(self, width=1366):
        self.p = self.browser.new_page(
            viewport={"width": width, "height": 844 if width == 390 else 900},
            locale="fr-FR", timezone_id="Europe/Paris", reduced_motion="reduce")
        self.addCleanup(self.p.close)
        self.p.set_default_timeout(4000)
        self.p.goto(f"http://127.0.0.1:{self.http.server_port}/")
        self.el = self.p.locator
        expect(self.el("#main h1")).to_be_visible()

    def role(self, uid):
        self.el('select[aria-label="Profil"]').first.select_option(uid)

    def goto(self, view):
        self.p.evaluate("view => location.hash = view", view)
        self.p.wait_for_function("view => location.hash === '#' + view", arg=view)

    def button(self, text):
        return self.p.get_by_role("button", name=text, exact=True).first

    def send(self, width, drawer):
        self.start(width)
        self.button("Continuer la revue").click()
        self.button("Sans mesure").click()
        if not drawer:
            self.p.keyboard.press("Escape")
            expect(self.el("#drawer")).not_to_be_visible()
        root = self.el("#drawer" if drawer else "#main")
        root.get_by_role("button", name="Transmettre mes propositions", exact=True).click()
        self.button("Confirmer la transmission").click()
        expect(self.el('[role="dialog"]')).to_have_count(0)
        expect(self.el("#drawer")).not_to_be_visible()
        expect(self.el(".app")).to_have_js_property("inert", False, timeout=1500)
        self.button("Suivre ma validation").click()
        expect(self.el("#main h1")).to_have_text("Mes propositions")

    def test_compte_et_navigation(self):
        for width in (390, 1366):
            with self.subTest(width=width):
                self.start(width)
                avatar = self.el(".mbar .ident > summary")
                bounds = avatar.bounding_box()
                self.assertGreater(bounds["x"], width - 90)
                self.assertLess(bounds["y"], 15)
                avatar.click()
                expect(self.el(".ident-pop").get_by_text("Profil", exact=True)).to_be_visible()
                self.button("Aide").click()
                expect(self.el("#drawer")).to_be_visible()
                self.p.keyboard.press("Escape")
                expect(self.el("#drawer")).not_to_be_visible()
                for view in ("accueil", "saisie"):
                    self.goto(view)
                    expect(self.el(f'.menu a[href="#{view}"]')).to_have_attribute("aria-current", "page")
                    expect(self.el(".menu li.on .menu-subnav")).to_have_count(0)
                    expect(self.el("#main h1")).to_be_visible()
                    self.p.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
                    self.p.wait_for_function("window.scrollY > 0 || document.documentElement.scrollHeight <= innerHeight")
                self.assertLessEqual(self.p.evaluate("document.documentElement.scrollWidth"), width)

    def test_A1_fiche_ordinateur(self):
        self.send(1366, True)

    def test_A1_fiche_mobile(self):
        self.send(390, True)

    def test_temoin_accueil(self):
        self.send(1366, False)

    def test_A1_annulation_et_focus(self):
        self.start()
        self.button("Continuer la revue").click()
        self.button("Sans mesure").click()
        trigger = self.el("#drawer").get_by_role("button", name="Transmettre mes propositions", exact=True)
        trigger.click()
        expect(self.el("#drawer")).to_have_js_property("inert", True)
        self.button("Annuler").click()
        expect(self.el("#drawer")).to_have_js_property("inert", False)
        expect(self.el(".app")).to_have_js_property("inert", True)
        expect(trigger).to_be_focused()
        self.p.keyboard.press("Escape")
        expect(self.el(".app")).to_have_js_property("inert", False)

    def test_A2_cloture_fige_les_exceptions(self):
        self.start()
        self.role("ig")
        self.goto("admin/exceptions")
        self.el("#xa-q").fill("H80901")
        self.el("#xa-H80901").check()
        self.el("#xa-k").select_option("exclu")
        self.el("#xa-m").fill("Absence longue")
        self.button("Poser l’exception").click()
        expect(self.button("Retirer").first).to_be_visible()
        self.goto("admin/campagne")
        self.button("Clôturer").click()
        self.button("Clôturer la campagne").click()
        self.goto("admin/exceptions")
        expect(self.el("#ex-k")).to_be_visible()
        expect(self.el("#xa-q")).to_have_count(0)
        expect(self.button("Retirer")).to_have_count(0)
        expect(self.el("#main")).to_contain_text("lecture seule")
        self.p.reload()
        expect(self.el("#ex-k")).to_be_visible()
        self.assertTrue(self.p.evaluate("""() => {
          const s=JSON.parse(localStorage.getItem('rem-demo-v1'))
          return (s.exc || []).some(x => x.nni === 'H80901' && x.k === 'exclu' && x.c === s.cur)
        }"""))
        self.button("Camille Rey").click()
        expect(self.el("#drawer")).to_be_visible()
        expect(self.el("#x-k")).to_have_count(0)
        expect(self.el("#drawer").get_by_role("button", name="Retirer", exact=True)).to_have_count(0)
        expect(self.el("#drawer")).to_contain_text("lecture seule")
        self.p.keyboard.press("Escape")
        self.role("vr")
        self.goto("saisie")
        expect(self.el(".lede").first).to_contain_text("1 salarié concerné par la campagne (2 dans le périmètre, dont 1 exclu")

    def test_cloture_manuelle_RH(self):
        self.start()
        self.role("ad")
        self.goto("admin/campagne")
        expect(self.button("Clôturer")).to_have_count(0)
        self.role("ig")
        self.goto("admin/campagne")
        date = self.el('input[type="date"][aria-label="Clôture indicative"]')
        expect(date).to_be_visible()
        self.button("Effacer la date indicative").click()
        expect(date).to_have_value("")
        self.p.reload()
        expect(date).to_have_value("")
        self.assertTrue(self.p.evaluate("""() => {
            const s=JSON.parse(localStorage.getItem('rem-demo-v1'))
            return s.camps.find(c=>c.id===s.cur).statut==='ouverte'
        }"""))
        self.button("Clôturer").click()
        expect(self.el(".mbox")).to_contain_text("dossier(s) non finalisé(s)")
        expect(self.el(".mbox")).to_contain_text("Conduite et exploitation")
        self.button("Annuler").click()
        expect(self.button("Clôturer")).to_be_visible()
        self.button("Clôturer").click()
        self.button("Clôturer la campagne").click()
        self.p.reload()
        expect(self.button("Clôturer")).to_have_count(0)
        self.assertTrue(self.p.evaluate("""() => {
            const s=JSON.parse(localStorage.getItem('rem-demo-v1'))
            const c=s.camps.find(c=>c.id===s.cur)
            return c.statut==='cloturee' && c.reviews.expl.step===1
        }"""))

    def test_A3_effacement_exige_confirmation(self):
        self.start()
        self.role("ig")
        self.goto("admin/imports")
        # Classeur CSV fictif, reconnu par le même import que XLSX/XLSB.
        fixture = ("Nom-Prénom - NNI,GF,NR,Manager,DUM (Libellé),SDUM (Libellé),Équipe\n"
                   "Test Ada - A12345,9,200,Manager Test,Nord,Services,Alpha\n")
        self.el("#imp").set_input_files({
            "name": "recette.csv", "mimeType": "text/csv", "buffer": fixture.encode("utf-8-sig")
        })
        self.button("Remplacer les données").click()
        self.role("m1")
        self.goto("bilan")
        self.el('select[aria-label="Choisir un salarié"]').select_option("A12345")
        self.el("#p-pp").fill("500")
        self.el("#p-pp").press("Tab")
        self.p.keyboard.press("Escape")
        self.role("ig")
        self.goto("admin/imports")
        # Les deux entrées d'effacement partagent la confirmation.
        for trigger in (self.button("Effacer les données importées"), self.el(".demo-raz")):
            trigger.click()
            expect(self.el(".mbox")).to_contain_text("irréversible")
            self.assertTrue(self.p.evaluate("!!JSON.parse(localStorage.getItem('rem-demo-v1')).imp"))
            self.button("Annuler").click()
            self.assertTrue(self.p.evaluate("JSON.parse(localStorage.getItem('rem-demo-v1')).m['A12345:pp'].val===500"))
        self.p.reload()
        expect(self.el("#imp")).to_be_attached()
        self.button("Effacer les données importées").click()
        self.button("Confirmer la réinitialisation").click()
        expect(self.el("#main h1")).to_be_visible()
        self.p.reload()
        expect(self.el("#main h1")).to_be_visible()
        self.assertFalse(self.p.evaluate("!!JSON.parse(localStorage.getItem('rem-demo-v1')).imp"))
        self.assertFalse(self.p.evaluate("!!JSON.parse(localStorage.getItem('rem-demo-v1')).m['A12345:pp']"))

    def test_A4_contraste_sombre(self):
        self.start(390)
        self.p.emulate_media(color_scheme="dark")
        self.goto("saisie")
        x = self.el(".revsel").first
        expect(x).to_be_visible()
        self.assertEqual(x.evaluate("e=>getComputedStyle(e).backgroundColor"), "rgb(17, 26, 51)")
        self.goto("accueil")
        self.button("Continuer la revue").click()
        self.assertEqual(self.el(".fiche-step").first.evaluate("e=>getComputedStyle(e).color"), "rgb(143, 184, 255)")

    def test_textes_secondaires_sans_filet(self):
        self.start()
        self.role("vr")
        self.goto("saisie")
        self.button("Camille Rey").click()
        notes = self.el("#drawer .text-note")
        expect(notes.filter(has_text="le jour")).to_be_visible()
        expect(notes.filter(has_text="Temps de travail : hors forfait")).to_be_visible()
        # L'ancien sélecteur partagé ne doit plus pouvoir toucher les textes,
        # même s'il est réintroduit par une fusion ou une feuille de style ancienne.
        self.p.add_style_tag(content=".sub { border-left: 2px solid red; margin-left: 19px; }")
        for width in (1366, 390):
            self.p.set_viewport_size({"width": width, "height": 900 if width == 1366 else 844})
            for theme in ("light", "dark"):
                self.p.emulate_media(color_scheme=theme)
                self.assertEqual(self.el(".sub").count(), 0)
                bad = self.el(".text-note:visible").evaluate_all("""els => els.filter(e => {
                  const s = getComputedStyle(e);
                  return s.borderLeftWidth !== '0px' || s.marginLeft !== '0px' || s.paddingLeft !== '0px';
                }).map(e => e.textContent)""")
                self.assertEqual(bad, [], (width, theme))
        self.p.keyboard.press("Escape")
        self.p.set_viewport_size({"width": 1366, "height": 900})
        self.role("ig")
        self.goto("admin/campagne")
        nav = self.el(".menu .menu-subnav").first
        expect(nav).to_be_visible()
        self.assertEqual(nav.evaluate("e => getComputedStyle(e).borderLeftWidth"), "2px")
        expect(nav.get_by_role("button", name="Historique", exact=True)).to_be_attached()
        self.assertEqual(self.el(".sub").count(), 0)

    def test_A5_nom_accessible(self):
        self.start()
        link = self.el(".brand:visible").first
        expect(link).to_have_accessible_name("EDF REMCO Suivi de la reconnaissance, accueil")

    def test_A6_historique_accessible(self):
        self.start()
        self.role("ig")
        for height in (768, 900, 1080):
            self.p.set_viewport_size({"width":1366,"height":height})
            self.goto("admin/campagne")
            history = self.el('.menu button').filter(has_text="Historique").first
            history.focus()
            expect(history).to_be_focused()
            self.assertTrue(history.evaluate("""e=>{
              const r=e.getBoundingClientRect();
              return [2,r.height/2,r.height-2].every(y=>e.contains(document.elementFromPoint(r.x+r.width/2,r.y+y)))
            }"""))
            history.click()
            expect(self.el("#h-q")).to_be_visible()


if __name__ == "__main__":
    unittest.main(verbosity=2)
