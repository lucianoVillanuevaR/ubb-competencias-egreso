import { readCsv } from "./csv.js";
import { validatePdf } from "./files.js";
import { clearChart, renderChart, renderTable } from "./chart.js";

const byId = (id) => document.getElementById(id);

// Una nueva selección o limpieza invalida las lecturas anteriores de cada módulo.
function fileModule(kind, load, clear) {
  const input = byId(`${kind}-input`);
  const reset = byId(`${kind}-clear`);
  const status = byId(`${kind}-status`);
  let revision = 0;
  const announce = (message, state = "") => {
    status.textContent = message;
    status.className = `status ${state}`;
    input.setAttribute("aria-invalid", String(state === "error"));
  };
  input.addEventListener("change", async () => {
    const file = input.files[0];
    if (!file) return;
    const current = ++revision;
    clear();
    reset.disabled = false;
    announce(`Revisando ${file.name}…`);
    try {
      const apply = await load(file);
      if (current !== revision) return;
      apply();
      announce(`${file.name} · Listo para revisar.`, "success");
    } catch (error) {
      if (current !== revision) return;
      clear();
      announce(
        error.message || "No se pudo leer el archivo. Inténtalo nuevamente.",
        "error",
      );
    } finally {
      if (current === revision) input.value = "";
    }
  });
  const clearSelection = () => {
    ++revision;
    clear();
    input.value = "";
    reset.disabled = true;
    announce(`Aún no has seleccionado un ${kind.toUpperCase()}.`);
  };
  reset.addEventListener("click", () => {
    clearSelection();
    input.focus();
  });
  return clearSelection;
}

fileModule(
  "csv",
  async (file) => {
    const data = await readCsv(file);
    return () => {
      byId("chart-empty").hidden = true;
      byId("chart-results").hidden = false;
      renderChart(byId("competency-chart"), data, byId("chart-legend"));
      renderTable(byId("data-table"), data);
      byId("chart-summary").textContent =
        `${data.labels.length} ejes · ${data.datasets.length} ${data.datasets.length === 1 ? "serie" : "series"} · ${file.name}`;
    };
  },
  () => {
    clearChart();
    byId("chart-results").hidden = true;
    byId("chart-empty").hidden = false;
    byId("data-table").replaceChildren();
    byId("chart-legend").replaceChildren();
    byId("chart-summary").textContent = "";
  },
);

let pdfUrl;
function clearPdf() {
  byId("pdf-frame").removeAttribute("src");
  byId("pdf-open").removeAttribute("href");
  byId("pdf-preview").hidden = true;
  if (pdfUrl) URL.revokeObjectURL(pdfUrl);
  pdfUrl = undefined;
}
const clearPdfSelection = fileModule(
  "pdf",
  async (file) => {
    await validatePdf(file);
    return () => {
      // Tipo explícito para navegadores que no identifican el MIME del archivo local.
      pdfUrl = URL.createObjectURL(
        new Blob([file], { type: "application/pdf" }),
      );
      byId("pdf-frame").src = pdfUrl;
      byId("pdf-open").href = pdfUrl;
      byId("pdf-preview").hidden = false;
    };
  },
  clearPdf,
);
window.addEventListener("pagehide", clearPdfSelection);
