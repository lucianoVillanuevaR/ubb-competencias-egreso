export function validateFile(file, extension, maxMegabytes) {
  if (!file || !file.name.toLowerCase().endsWith(`.${extension}`)) {
    throw new Error(`Selecciona un archivo con extensión .${extension}.`);
  }
  if (!file.size)
    throw new Error("El archivo está vacío. Selecciona otro archivo.");
  if (file.size > maxMegabytes * 1024 * 1024) {
    throw new Error(`El archivo supera el límite de ${maxMegabytes} MB.`);
  }
}

export async function validatePdf(file) {
  validateFile(file, "pdf", 20);
  if (
    file.type &&
    !["application/pdf", "application/octet-stream"].includes(file.type)
  ) {
    throw new Error("El tipo del archivo no corresponde a un PDF.");
  }
  const header = await file.slice(0, 8).text();
  if (!/^%PDF-\d\.\d/.test(header)) {
    throw new Error("El archivo no contiene una cabecera PDF válida.");
  }
}
