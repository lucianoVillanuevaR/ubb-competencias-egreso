import { validateFile } from "./files.js";

// Adaptación de originals/spiderweb.html: los ejes provienen de las filas,
// y cada columna de valores crea un dataset independiente.
export function parseCsv(text, parser = globalThis.Papa) {
  if (!text.trim())
    throw new Error("El CSV está vacío o solo contiene espacios.");
  if (!parser)
    throw new Error("No se pudo cargar Papa Parse. Recarga la página.");
  const result = parser.parse(text.replace(/^\uFEFF/, ""), {
    skipEmptyLines: true,
    delimitersToGuess: [",", ";", "\t"],
  });
  if (result.errors.length)
    throw new Error("CSV mal formado. Revisa sus separadores y comillas.");
  const rows = result.data.filter(
    (row) => !(row.length === 1 && !row[0].trim()),
  );
  if (rows.length < 2)
    throw new Error(
      "El CSV debe tener encabezados y al menos una fila de valores.",
    );
  const headers = rows[0].map((value) => value.trim());
  if (headers.length < 2 || headers.some((value) => !value)) {
    throw new Error(
      "Incluye un encabezado para los ejes y para cada serie de valores.",
    );
  }
  if (new Set(headers.slice(1)).size !== headers.length - 1) {
    throw new Error("Los nombres de las series deben ser distintos.");
  }
  if (headers.length > 51 || rows.length > 201) {
    throw new Error(
      "El visualizador admite hasta 200 ejes y 50 series por CSV.",
    );
  }
  const labels = [];
  const datasets = headers.slice(1).map((label) => ({ label, data: [] }));
  rows.slice(1).forEach((row, rowIndex) => {
    if (row.length !== headers.length) {
      throw new Error(
        `La fila de datos ${rowIndex + 1} tiene ${row.length} columnas; se esperaban ${headers.length}.`,
      );
    }
    const label = row[0].trim();
    if (!label)
      throw new Error(
        `Falta la etiqueta del eje en la fila de datos ${rowIndex + 1}.`,
      );
    labels.push(label);
    row.slice(1).forEach((cell, columnIndex) => {
      const value = cell.trim();
      if (
        !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) ||
        !Number.isFinite(Number(value)) ||
        Number(value) < 0 ||
        Number(value) > 100
      ) {
        throw new Error(
          `Valor inválido en la fila de datos ${rowIndex + 1}, serie «${headers[columnIndex + 1]}». Usa un número entre 0 y 100.`,
        );
      }
      datasets[columnIndex].data.push(Number(value));
    });
  });
  return { axisTitle: headers[0], labels, datasets };
}

export async function readCsv(file) {
  validateFile(file, "csv", 5);
  const text = await file.text();
  if (text.includes("\uFFFD") || text.includes("\0")) {
    throw new Error("No se pudo leer el CSV. Guárdalo como texto UTF-8.");
  }
  return parseCsv(text);
}
