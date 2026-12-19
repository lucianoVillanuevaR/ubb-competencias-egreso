import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { parseCsv, readCsv } from "../assets/js/csv.js";
import { validatePdf } from "../assets/js/files.js";
const context = vm.createContext({});
vm.runInContext(
  readFileSync("assets/vendor/papaparse-5.5.3.min.js", "utf8"),
  context,
);
globalThis.Papa = context.Papa;
const labels = [
  "Performance",
  "Reliability",
  "Usability",
  "Efficiency",
  "Maintainability",
  "Cost",
];
const expected = [
  [85, 70, 90, 75, 80, 60],
  [70, 85, 60, 80, 75, 90],
  [90, 70, 85, 60, 80, 75],
  [75, 90, 70, 85, 60, 80],
  [80, 75, 90, 70, 85, 60],
  [60, 80, 75, 90, 70, 85],
];
for (const [filename, count] of [
  ["example.csv", 1],
  ["Sample2.csv", 6],
]) {
  test(`CSV original ${filename}: etiquetas y todos los valores`, () => {
    const parsed = parseCsv(readFileSync(`originals/${filename}`, "utf8"));
    assert.deepEqual(parsed.labels, labels);
    assert.equal(parsed.datasets.length, count);
    parsed.datasets.forEach((series, index) => {
      assert.equal(series.label, count === 1 ? "Value" : `Value${index + 1}`);
      assert.deepEqual(series.data, expected[index]);
    });
  });
}
test("BOM, CRLF, separadores, comillas, decimales y límites", () => {
  const data = parseCsv(
    '\uFEFFEje;Serie\r\n"Diseño; proyecto";0\r\n"Uso";100\r\nOtro;85.5\r\n',
  );
  assert.deepEqual(data.labels, ["Diseño; proyecto", "Uso", "Otro"]);
  assert.deepEqual(data.datasets[0].data, [0, 100, 85.5]);
  assert.equal(parseCsv("Eje\tSerie\nUno\t12").datasets[0].data[0], 12);
});
for (const [name, content] of Object.entries({
  vacío: "",
  espacios: " \n ",
  cabecera: "Eje,Valor",
  sinSeries: "Eje\nUno",
  faltante: "Eje,Valor\nUno,",
  texto: "Eje,Valor\nUno,no",
  negativo: "Eje,Valor\nUno,-1",
  exceso: "Eje,Valor\nUno,101",
  infinito: "Eje,Valor\nUno,Infinity",
  hexadecimal: "Eje,Valor\nUno,0x10",
  sinEtiqueta: "Eje,Valor\n,10",
  sinEncabezado: "Eje,\nUno,10",
  columnas: "Eje,Valor\nUno,10,20",
  comillas: 'Eje,Valor\n"Uno,10',
  duplicadas: "Eje,V,V\nUno,10,20",
  celdasVacías: "Eje,V\n,",
}))
  test(`Rechaza CSV ${name}`, () => assert.throws(() => parseCsv(content)));

test("Valida archivo CSV y codificación", async () => {
  await assert.rejects(readCsv(new File(["Eje,V\nUno,2"], "datos.txt")));
  await assert.rejects(readCsv(new File([], "datos.csv")));
  await assert.rejects(readCsv(new File(["\0"], "datos.csv")));
  await assert.rejects(
    readCsv(new File([new Uint8Array(5 * 1024 * 1024 + 1)], "datos.csv")),
  );
});
test("Valida PDF: extensión, vacío, MIME, cabecera y tamaño", async () => {
  await validatePdf(
    new File(["%PDF-1.7\ncontenido"], "documento.pdf", {
      type: "application/pdf",
    }),
  );
  await validatePdf(new File(["%PDF-1.7\ncontenido"], "DOCUMENTO.PDF"));
  for (const file of [
    new File([], "vacio.pdf"),
    new File(["texto"], "falso.pdf"),
    new File(["%PDF-1.7"], "otro.txt"),
    new File(["%PDF-1.7"], "tipo.pdf", { type: "text/html" }),
    new File([new Uint8Array(20 * 1024 * 1024 + 1)], "grande.pdf"),
  ]) {
    await assert.rejects(validatePdf(file));
  }
});
