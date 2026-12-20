import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const labels = [
  "Performance",
  "Reliability",
  "Usability",
  "Efficiency",
  "Maintainability",
  "Cost",
];
async function chartState(page) {
  return page.evaluate(() => {
    const chart = window.Chart.getChart(document.querySelector("canvas"));
    return {
      labels: chart.data.labels,
      series: chart.data.datasets.map(({ label, data }) => ({ label, data })),
      min: chart.options.scales.r.min,
      max: chart.options.scales.r.max,
    };
  });
}
test("Originales, reemplazo, leyenda, tooltip, tabla y limpieza", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.locator("#csv-clear")).toBeHidden();
  await expect(page.locator("#pdf-clear")).toBeHidden();
  await expect(page.locator(".chart-footnote")).toBeHidden();
  await expect(
    page.getByLabel("Seleccionar CSV", { exact: true }),
  ).toHaveAttribute("id", "csv-input");
  await page.locator("#csv-input").setInputFiles("originals/example.csv");
  await expect(page.locator("#csv-status")).toContainText("Listo");
  await expect(page.locator("#csv-clear")).toBeVisible();
  await expect(
    page.getByLabel("Reemplazar CSV", { exact: true }),
  ).toHaveAttribute("id", "csv-input");
  await expect(page.locator(".file-picker-action").first()).toHaveText(
    "Reemplazar CSV",
  );
  await expect(page.locator(".chart-footnote")).toBeVisible();
  expect(await chartState(page)).toEqual({
    labels,
    series: [{ label: "Value", data: [85, 70, 90, 75, 80, 60] }],
    min: 0,
    max: 100,
  });
  await page.locator("#csv-input").setInputFiles("originals/Sample2.csv");
  await expect(page.locator("#chart-summary")).toContainText("6 series");
  const state = await chartState(page);
  expect(state.labels).toEqual(labels);
  expect(state.series.map((item) => item.data)).toEqual([
    [85, 70, 90, 75, 80, 60],
    [70, 85, 60, 80, 75, 90],
    [90, 70, 85, 60, 80, 75],
    [75, 90, 70, 85, 60, 80],
    [80, 75, 90, 70, 85, 60],
    [60, 80, 75, 90, 70, 85],
  ]);
  expect(state.series.map((item) => item.label)).toEqual([
    "Value1",
    "Value2",
    "Value3",
    "Value4",
    "Value5",
    "Value6",
  ]);
  await page.locator(".data-details summary").click();
  await expect(page.locator("#data-table tbody tr")).toHaveCount(6);
  await expect(page.locator("#data-table tbody tr").first()).toContainText(
    "Performance",
  );
  const firstSeries = page.getByRole("button", { name: "Value1", exact: true });
  await firstSeries.focus();
  await page.keyboard.press("Space");
  await expect(firstSeries).toHaveAttribute("aria-pressed", "false");
  expect(
    await page.evaluate(() =>
      Chart.getChart(document.querySelector("canvas")).isDatasetVisible(0),
    ),
  ).toBe(false);
  await page.keyboard.press("Enter");
  await expect(firstSeries).toHaveAttribute("aria-pressed", "true");
  await firstSeries.click();
  await page.locator("canvas").scrollIntoViewIfNeeded();
  const point = await page.evaluate(() => {
    const chart = Chart.getChart(document.querySelector("canvas"));
    const point = chart.getDatasetMeta(1).data[0];
    const rect = chart.canvas.getBoundingClientRect();
    return { x: rect.x + point.x, y: rect.y + point.y };
  });
  await page.mouse.move(point.x, point.y);
  await expect
    .poll(() =>
      page.evaluate(
        () => Chart.getChart(document.querySelector("canvas")).tooltip.opacity,
      ),
    )
    .toBe(1);
  await page.locator("#csv-clear").click();
  await expect(page.locator("#chart-empty")).toBeVisible();
  await expect(page.locator("#csv-clear")).toBeHidden();
  await expect(page.locator("#table-results")).toBeHidden();
  await expect(
    page.getByLabel("Seleccionar CSV", { exact: true }),
  ).toHaveAttribute("id", "csv-input");
  await expect(page.locator(".chart-footnote")).toBeHidden();
  expect(
    await page.evaluate(
      () => Chart.getChart(document.querySelector("canvas")) === undefined,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
test("Errores y recuperación CSV", async ({ page }) => {
  await page.goto("/");
  for (const [name, text] of [
    ["vacio.csv", ""],
    ["rango.csv", "Eje,V\nUno,150"],
    ["falso.txt", "Eje,V\nUno,50"],
    ["columna.csv", "Eje,V\nUno,1,2"],
  ]) {
    await page
      .locator("#csv-input")
      .setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
    await expect(page.locator("#csv-status")).toHaveClass("status error");
    await expect(page.locator("#csv-clear")).toBeHidden();
    await expect(page.locator("#chart-empty")).toBeVisible();
  }
  await page.locator("#csv-input").setInputFiles("originals/example.csv");
  await expect(page.locator("#csv-status")).toHaveClass("status success");
  await page.locator("#csv-input").setInputFiles("originals/example.csv");
  await expect(page.locator("#chart-results")).toBeVisible();
});

test("PDF local, reemplazo, revocación, errores y sin envíos", async ({
  page,
}) => {
  const requests = [];
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  page.on("request", (request) => {
    // Los recursos chrome: y chrome-extension: pertenecen al visor PDF local.
    if (/^(https?|wss?):/.test(request.url())) requests.push(request.url());
  });
  await page.locator("#csv-input").setInputFiles("originals/Sample2.csv");
  await expect(page.locator("#csv-status")).toHaveClass("status success");
  await page.evaluate(() => {
    window.revoked = [];
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.revokeObjectURL = (url) => {
      window.revoked.push(url);
      revoke(url);
    };
  });
  const pdf = await page.pdf({ format: "A4" });
  const upload = () =>
    page.locator("#pdf-input").setInputFiles({
      name: "referencia.pdf",
      mimeType: "application/pdf",
      buffer: pdf,
    });
  await upload();
  await expect(page.locator("#pdf-preview")).toBeVisible();
  await expect(page.locator("#pdf-clear")).toBeVisible();
  await expect(
    page.getByLabel("Reemplazar PDF", { exact: true }),
  ).toHaveAttribute("id", "pdf-input");
  await expect(page.locator(".file-picker-action").last()).toHaveText(
    "Reemplazar PDF",
  );
  const first = await page.locator("#pdf-frame").getAttribute("src");
  expect(first).toMatch(/^blob:/);
  await expect(page.locator("#pdf-open")).toHaveAttribute("href", first);
  await upload();
  await expect.poll(() => page.evaluate(() => window.revoked.length)).toBe(1);
  await page.locator("#pdf-clear").click();
  await expect(page.locator("#pdf-clear")).toBeHidden();
  await expect(page.locator("#pdf-preview")).toBeHidden();
  await expect(page.locator("#pdf-frame")).not.toHaveAttribute("src");
  await expect(
    page.getByLabel("Seleccionar PDF", { exact: true }),
  ).toHaveAttribute("id", "pdf-input");
  expect(await page.evaluate(() => window.revoked)).toContain(first);
  for (const [name, content] of [
    ["vacio.pdf", ""],
    ["falso.pdf", "no es PDF"],
    ["otro.txt", "%PDF-1.7"],
  ]) {
    await page.locator("#pdf-input").setInputFiles({
      name,
      mimeType: "application/pdf",
      buffer: Buffer.from(content),
    });
    await expect(page.locator("#pdf-status")).toHaveClass("status error");
    await expect(page.locator("#pdf-clear")).toBeHidden();
    await expect(page.locator("#pdf-preview")).toBeHidden();
  }
  await upload();
  await expect(page.locator("#pdf-status")).toHaveClass("status success");
  await page.evaluate(() =>
    window.dispatchEvent(
      new PageTransitionEvent("pagehide", { persisted: true }),
    ),
  );
  await expect(page.locator("#pdf-preview")).toBeHidden();
  await expect(page.locator("#pdf-status")).toContainText(
    "Aún no has seleccionado",
  );
  await expect(page.locator("#pdf-clear")).toBeDisabled();
  await expect(page.locator("#pdf-clear")).toBeHidden();
  expect(requests).toEqual([]);
  expect(
    await page.evaluate(() => [localStorage.length, sessionStorage.length]),
  ).toEqual([0, 0]);
});
for (const width of [320, 390, 768, 1440]) {
  test(`Responsive y accesibilidad a ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    expect(
      await page.evaluate(() =>
        [
          ...document.querySelectorAll("[aria-labelledby], [aria-describedby]"),
        ].every((element) =>
          ["aria-labelledby", "aria-describedby"].every((attribute) =>
            (element.getAttribute(attribute) || "")
              .split(/\s+/)
              .filter(Boolean)
              .every((id) => document.getElementById(id)),
          ),
        ),
      ),
    ).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.locator("#csv-input").setInputFiles("originals/Sample2.csv");
    await expect(page.locator("#chart-results")).toBeVisible();
    await page.locator(".data-details summary").click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
    await page.screenshot({
      path: test.info().outputPath(`responsive-${width}.png`),
      fullPage: true,
    });
    if (width === 320) {
      await page.locator("#csv-input").setInputFiles({
        name: `${"archivo".repeat(30)}.csv`,
        mimeType: "text/csv",
        buffer: Buffer.from(`Eje,${"Serie".repeat(40)}\nCompetencia,50`),
      });
      await expect(page.locator("#csv-status")).toHaveClass("status success");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
  });
}

test("El contenido del CSV se muestra como texto sin ejecutar HTML", async ({
  page,
}) => {
  await page.goto("/");
  const label = "<img src=x onerror=window.injected=1>";
  await page.locator("#csv-input").setInputFiles({
    name: "contenido.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(`Eje,${label}\n${label},50`),
  });
  await expect(page.locator("#csv-status")).toHaveClass("status success");
  await expect(
    page.getByRole("button", { name: label, exact: true }),
  ).toBeVisible();
  await page.locator(".data-details summary").click();
  await expect(page.locator("#data-table tbody th")).toHaveText(label);
  await expect(page.locator("#chart-legend img, #data-table img")).toHaveCount(
    0,
  );
  expect(await page.evaluate(() => window.injected)).toBeUndefined();
});

test("Reemplazar o limpiar invalida una lectura anterior pendiente", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    const read = File.prototype.text;
    File.prototype.text = async function () {
      const text = await read.call(this);
      if (this.name === "lento.csv")
        await new Promise((resolve) => {
          window.releaseCsv = resolve;
        });
      return text;
    };
  });
  const selectSlow = async () => {
    await page.evaluate(() => {
      window.releaseCsv = undefined;
    });
    await page.locator("#csv-input").setInputFiles({
      name: "lento.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("Eje,Serie anterior\nUno,10"),
    });
    await expect
      .poll(() => page.evaluate(() => typeof window.releaseCsv))
      .toBe("function");
  };
  await selectSlow();
  await page.locator("#csv-input").setInputFiles("originals/Sample2.csv");
  await expect(page.locator("#chart-summary")).toContainText("6 series");
  await page.evaluate(() => window.releaseCsv());
  await expect(page.locator("#chart-summary")).toContainText("6 series");
  await selectSlow();
  await page.locator("#csv-clear").click();
  await page.evaluate(() => window.releaseCsv());
  await expect(page.locator("#chart-empty")).toBeVisible();
  await expect(page.locator("#chart-legend button")).toHaveCount(0);
});
