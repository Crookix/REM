import { describe, expect, it } from "vitest";
import * as X from "xlsx";
import {
  analyseFile,
  formatRefuse,
  raisonIllisible,
  readWorkbook,
} from "../src/domain/importRH";
import {
  ENTETES_PARAMETRES,
  lireParametres,
  partieAttendue,
} from "../src/domain/referentiel";

const inGrid = () => true;
const xlsx = (sheets: Record<string, unknown[][]>) => {
  const wb = X.utils.book_new();
  for (const [n, rows] of Object.entries(sheets))
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(rows), n);
  return X.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
};

describe("import : dire pourquoi un fichier est refusé", () => {
  it("refuse un fichier vide ou d’un autre format avant de le lire", () => {
    const f = [".xlsx", ".xlsb"];
    expect(formatRefuse("vide.xlsx", 0, f)).toMatch(/vide/);
    expect(formatRefuse("note.pdf", 10, f)).toMatch(
      /Format non pris en charge \(\.pdf\).*\.xlsx, \.xlsb/,
    );
    expect(formatRefuse("sans-extension", 10, f)).toMatch(/sans extension/);
    expect(formatRefuse("Outil Reco.XLSB", 10, f)).toBeNull();
  });

  it("explique un fichier protégé, abîmé ou illisible", () => {
    expect(raisonIllisible(new Error("File is password-protected"))).toMatch(
      /^Fichier protégé/,
    );
    expect(raisonIllisible(new Error("Bad compressed size: 0 != 149"))).toMatch(
      /^Fichier abîmé.*Bad compressed size/,
    );
    expect(raisonIllisible(new Error("Unsupported file 42"))).toMatch(
      /n’a pas pu être lu.*Unsupported file 42/,
    );
  });

  it("un vrai fichier tronqué donne le message « abîmé »", async () => {
    const buf = xlsx({ Data: [["x"]] }).slice(0, 500);
    const out = await analyseFile(buf, inGrid);
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.message).toMatch(/^Fichier abîmé/);
  });

  it("extraction RH : la cause de lecture est transmise et les onglets parcourus sont cités", async () => {
    const prot = await analyseFile(new ArrayBuffer(8), inGrid, async () => {
      throw new Error("File is password-protected");
    });
    expect(prot.ok || prot.message).toMatch(/^Fichier protégé/);
    const vide = await analyseFile(
      xlsx({ Accueil: [["Bonjour"]], Data: [["SNB 2026"]] }),
      inGrid,
    );
    expect(vide.ok || vide.message).toMatch(
      /onglets parcourus : « Accueil », « Data »/,
    );
  });

  it("fichier Paramètre : chaque partie absente nomme les en-têtes attendus", async () => {
    const [s] = await readWorkbook(
      xlsx({
        Data: [
          ["Année", null, "SNB 2026"],
          [2026, null, 543.18],
          [],
          ["Echelon", "Coeff_Ech"],
          [1, 1],
          [2, 1.03],
        ],
      }),
    );
    const l = lireParametres(s.rows)!;
    expect(l.lus).toEqual(
      expect.arrayContaining(["SNB et année", "Coefficients par échelon"]),
    );
    expect(l.manquants).toContain("NR mini et maxi par GF");
    expect(l.manquants.every((m) => ENTETES_PARAMETRES[m])).toBe(true);
    expect(partieAttendue("NR mini et maxi par GF")).toBe(
      "NR mini et maxi par GF (en-têtes attendus : « GF » « NR mini » « NR maxi »)",
    );
  });
});
