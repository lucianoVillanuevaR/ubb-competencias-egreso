let chart;

export function clearChart() {
  chart?.destroy();
  chart = undefined;
}

export function renderChart(canvas, data, legend) {
  clearChart();
  if (!globalThis.Chart)
    throw new Error("No se pudo cargar Chart.js. Recarga la página.");
  const fillOpacity = data.datasets.length > 1 ? 0.025 : 0.08;
  chart = new globalThis.Chart(canvas, {
    type: "radar",
    data: {
      labels: data.labels,
      datasets: data.datasets.map((series, index) => {
        const hue = (215 + index * 137.508) % 360;
        return {
          ...series,
          borderColor: `hsl(${hue} 65% 38%)`,
          backgroundColor: `hsla(${hue}, 65%, 45%, ${fillOpacity})`,
          pointBackgroundColor: `hsl(${hue} 65% 38%)`,
          borderWidth: 2,
          pointRadius: 3,
          borderDash:
            index < 6
              ? [[], [6, 3], [2, 3], [9, 3, 2, 3], [12, 4], [4, 4]][index]
              : [index + 2, 3],
        };
      }),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      scales: {
        r: {
          min: 0,
          max: 100,
          ticks: {
            stepSize: 20,
            color: "#4f4f4a",
            font: { size: 12 },
            backdropColor: "rgba(255, 255, 255, 0.9)",
          },
          pointLabels: {
            color: "#1c1c1c",
            font: {
              family: "Arial, Helvetica, sans-serif",
              size: 12,
              weight: 500,
            },
            padding: 8,
          },
        },
      },
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          callbacks: {
            label: (context) =>
              `${context.dataset.label}: ${context.raw} / 100`,
          },
        },
      },
    },
  });
  // Botones HTML para mantener la leyenda accesible por teclado y lector de pantalla.
  legend.replaceChildren();
  const radar = chart;
  radar.data.datasets.forEach((series, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-pressed", "true");
    const swatch = document.createElement("span");
    swatch.className = "legend-swatch";
    swatch.setAttribute("aria-hidden", "true");
    swatch.style.borderColor = series.borderColor;
    swatch.style.borderStyle = series.borderDash.length ? "dashed" : "solid";
    button.append(swatch, document.createTextNode(series.label));
    button.addEventListener("click", () => {
      const visible = !radar.isDatasetVisible(index);
      radar.setDatasetVisibility(index, visible);
      radar.update();
      button.setAttribute("aria-pressed", String(visible));
    });
    legend.append(button);
  });
}

export function renderTable(table, data) {
  table.replaceChildren();
  const caption = table.createCaption();
  caption.textContent = "Valores originales del CSV · Escala de 0 a 100";
  const header = table.createTHead().insertRow();
  [data.axisTitle, ...data.datasets.map((series) => series.label)].forEach(
    (label) => {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = label;
      header.append(cell);
    },
  );
  const body = table.createTBody();
  data.labels.forEach((label, index) => {
    const row = body.insertRow();
    const heading = document.createElement("th");
    heading.scope = "row";
    heading.textContent = label;
    row.append(heading);
    data.datasets.forEach((series) => {
      row.insertCell().textContent = series.data[index];
    });
  });
}
