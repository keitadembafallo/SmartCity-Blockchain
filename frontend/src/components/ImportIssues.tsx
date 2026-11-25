import { useState, type ChangeEvent } from "react";
import * as XLSX from "xlsx";
import { createIssue, getAllIssues, getErrorMessage } from "../services/blockchain";

type Row = {
  issueId: string;
  issueType: string;
  location: string;
  description: string;
  reportDate: string;
  priority: string;
  reportedBy: string;
  errors: string[];
  selected: boolean;
  result: string;
};

const text = (v: unknown) => String(v ?? "").trim();

export default function ImportIssues({ onDone }: { onDone: () => Promise<void> }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [fileName, setFileName] = useState("");
  const [message, setMessage] = useState("");
  const [importing, setImporting] = useState(false);

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setMessage("");
      setFileName(file.name);

      const wb = XLSX.read(await file.arrayBuffer());
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: "",
        raw: false,
      });

      // ID déjà présents sur la blockchain
      let existing: string[] = [];
      try {
        existing = (await getAllIssues()).map((i) => i.issueId);
      } catch {
        setMessage("Wallet non connecté : les doublons sur la blockchain ne sont pas vérifiés.");
      }

      const seen = new Set<string>();
      const parsed: Row[] = raw.map((r) => {
        const row = {
          issueId: text(r.issueId),
          issueType: text(r.issueType),
          location: text(r.location),
          description: text(r.description),
          reportDate: text(r.reportDate),
          priority: text(r.priority),
          reportedBy: text(r.reportedBy),
        };

        const errors: string[] = [];
        if (!row.issueId) errors.push("issueId manquant");
        if (!row.issueType) errors.push("issueType manquant");
        if (!row.location) errors.push("location manquant");
        if (!row.description) errors.push("description manquante");
        if (!row.priority) errors.push("priority manquante");
        if (!row.reportedBy) errors.push("reportedBy manquant");
        if (!/^\d{4}-\d{2}-\d{2}$/.test(row.reportDate)) {
          errors.push("reportDate invalide (format AAAA-MM-JJ)");
        }
        if (row.issueId && seen.has(row.issueId)) errors.push("ID en double dans le fichier");
        if (row.issueId && existing.includes(row.issueId)) errors.push("ID déjà sur la blockchain");
        seen.add(row.issueId);

        return { ...row, errors, selected: errors.length === 0, result: "" };
      });

      setRows(parsed);
    } catch (error) {
      setMessage("Lecture impossible : " + getErrorMessage(error));
    }
  }

  function toggle(index: number) {
    setRows(rows.map((r, i) => (i === index ? { ...r, selected: !r.selected } : r)));
  }

  async function handleImport() {
    setImporting(true);
    setMessage("");
    const copy = [...rows];

    for (let i = 0; i < copy.length; i++) {
      const r = copy[i];
      if (!r.selected || r.errors.length > 0) continue;

      try {
        await createIssue({
          issueId: r.issueId,
          issueType: r.issueType,
          location: r.location,
          description: r.description,
          reportDate: r.reportDate,
          priority: r.priority,
          reportedBy: r.reportedBy,
        });
        copy[i] = { ...r, selected: false, result: "✅ Enregistré" };
      } catch (error) {
        copy[i] = { ...r, result: "❌ " + getErrorMessage(error) };
      }
      setRows([...copy]);
    }

    setImporting(false);
    await onDone();
  }

  const selectedCount = rows.filter((r) => r.selected && r.errors.length === 0).length;
  const validCount = rows.filter((r) => r.errors.length === 0).length;

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>Importer des signalements</h3>
          <p>Fichier Excel (.xlsx) ou CSV : lecture côté client, aucune donnée envoyée avant validation.</p>
        </div>
      </div>

      <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} />
      {fileName && <p>Fichier : {fileName}</p>}
      {message && <p>{message}</p>}

      {rows.length > 0 && (
        <>
          <p>
            {rows.length} ligne(s) · {validCount} valide(s) · {rows.length - validCount} en erreur ·{" "}
            <strong>{selectedCount} sélectionnée(s)</strong>
          </p>

          <div className="table-wrapper">
            <table className="issues-table">
              <thead>
                <tr>
                  <th></th>
                  <th>IDENTIFIANT</th>
                  <th>CATÉGORIE</th>
                  <th>LOCALISATION</th>
                  <th>DATE</th>
                  <th>PRIORITÉ</th>
                  <th>VALIDATION</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td>
                      <input
                        type="checkbox"
                        checked={r.selected}
                        disabled={r.errors.length > 0 || importing}
                        onChange={() => toggle(i)}
                      />
                    </td>
                    <td className="issue-id">{r.issueId}</td>
                    <td>{r.issueType}</td>
                    <td>{r.location}</td>
                    <td>{r.reportDate}</td>
                    <td>{r.priority}</td>
                    <td>
                      {r.result ||
                        (r.errors.length === 0 ? "✔ Valide" : "⚠ " + r.errors.join(", "))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            className="primary-button"
            onClick={handleImport}
            disabled={importing || selectedCount === 0}
          >
            {importing
              ? "Enregistrement en cours (signez chaque transaction)..."
              : `Enregistrer ${selectedCount} signalement(s) sur la blockchain`}
          </button>
        </>
      )}
    </section>
  );
}
