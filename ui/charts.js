/**
 * charts.js — Crisp, zero-dependency interactive SVG chart engine
 * Supports Bar Charts, Horizontal Bar Charts, Multi-Series Line Charts
 * (Linear & Log10 Y-axis), and 5-Axis Radar Charts with interactive tooltips.
 */

(function (global) {
  const SVG_NS = "http://www.w3.org/2000/svg";

  function cssVar(name, fallback) {
    const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return val || fallback;
  }

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function formatCompact(num) {
    if (!Number.isFinite(num)) return "0";
    const abs = Math.abs(num);
    if (abs >= 1e6) return (num / 1e6).toFixed(2) + "M";
    if (abs >= 1e3) return (num / 1e3).toFixed(1) + "k";
    if (abs === 0) return "0";
    if (abs < 0.01) return num.toFixed(4);
    if (abs < 1) return num.toFixed(3);
    if (abs < 10) return num.toFixed(2);
    return num.toFixed(1).replace(/\.0$/, "");
  }

  const tooltipEl = () => document.getElementById("chartTooltip");

  function showTooltip(evt, html) {
    const tip = tooltipEl();
    if (!tip) return;
    tip.innerHTML = html;
    tip.classList.remove("hidden");
    const pad = 14;
    const rect = tip.getBoundingClientRect();
    let x = evt.clientX + pad;
    let y = evt.clientY - rect.height - pad;
    if (x + rect.width > window.innerWidth - 10) {
      x = evt.clientX - rect.width - pad;
    }
    if (y < 10) {
      y = evt.clientY + pad;
    }
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  }

  function hideTooltip() {
    const tip = tooltipEl();
    if (tip) tip.classList.add("hidden");
  }

  function attachHover(el, htmlFn) {
    el.addEventListener("mouseenter", (e) => showTooltip(e, htmlFn()));
    el.addEventListener("mousemove", (e) => showTooltip(e, htmlFn()));
    el.addEventListener("mouseleave", hideTooltip);
  }

  /**
   * Vertical Bar Chart
   */
  function renderBarChart(container, config) {
    container.innerHTML = "";
    const items = config.items || [];
    if (!items.length) {
      container.innerHTML = '<div class="chart-empty">No data to display.</div>';
      return;
    }

    const W = 520;
    const H = 265;
    const margin = { top: 28, right: 20, bottom: 44, left: 56 };
    const innerW = W - margin.left - margin.right;
    const innerH = H - margin.top - margin.bottom;

    const maxRaw = Math.max(...items.map((d) => d.value), 0);
    const maxVal = config.maxY != null ? config.maxY : (maxRaw > 0 ? maxRaw * 1.18 : 1);

    const svg = createSvgEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      width: "100%",
      height: "265",
      role: "img",
      "aria-label": config.ariaLabel || "Bar chart",
    });

    const textMuted = cssVar("--text-muted", "#94a3b8");
    const textMain = cssVar("--text", "#f1f5f9");
    const gridColor = cssVar("--grid-line", "rgba(148,163,184,0.14)");

    // Gridlines
    const ticks = 5;
    for (let i = 0; i <= ticks; i++) {
      const val = (maxVal / ticks) * i;
      const y = margin.top + innerH - (val / maxVal) * innerH;
      svg.appendChild(
        createSvgEl("line", {
          x1: margin.left,
          x2: W - margin.right,
          y1: y,
          y2: y,
          stroke: gridColor,
          "stroke-dasharray": i === 0 ? "" : "3 3",
        })
      );
      const label = createSvgEl("text", {
        x: margin.left - 8,
        y: y + 4,
        "text-anchor": "end",
        fill: textMuted,
        "font-size": "11",
      });
      label.textContent = config.yFormatter ? config.yFormatter(val) : formatCompact(val);
      svg.appendChild(label);
    }

    // Bars
    const slotW = innerW / items.length;
    const barW = Math.min(68, slotW * 0.56);

    const defs = createSvgEl("defs");
    items.forEach((d, idx) => {
      const grad = createSvgEl("linearGradient", {
        id: `barGrad-${container.id}-${idx}`,
        x1: "0",
        y1: "0",
        x2: "0",
        y2: "1",
      });
      grad.appendChild(createSvgEl("stop", { offset: "0%", "stop-color": d.color, "stop-opacity": "0.95" }));
      grad.appendChild(createSvgEl("stop", { offset: "100%", "stop-color": d.color, "stop-opacity": "0.55" }));
      defs.appendChild(grad);
    });
    svg.appendChild(defs);

    items.forEach((d, idx) => {
      const xCenter = margin.left + slotW * idx + slotW / 2;
      const barH = Math.max(d.value > 0 ? 3 : 0, (d.value / maxVal) * innerH);
      const y = margin.top + innerH - barH;
      const x = xCenter - barW / 2;

      const rect = createSvgEl("rect", {
        x,
        y,
        width: barW,
        height: barH,
        rx: 7,
        fill: `url(#barGrad-${container.id}-${idx})`,
        stroke: d.color,
        "stroke-width": "1",
        class: "svg-bar",
      });
      attachHover(rect, () => {
        return `<strong>${d.label}</strong>${d.tooltip || formatCompact(d.value)}`;
      });
      svg.appendChild(rect);

      // Value label above bar
      const valText = createSvgEl("text", {
        x: xCenter,
        y: Math.max(14, y - 7),
        "text-anchor": "middle",
        fill: textMain,
        "font-size": "12",
        "font-weight": "700",
      });
      valText.textContent = d.displayValue || formatCompact(d.value);
      svg.appendChild(valText);

      // X axis label
      const xText = createSvgEl("text", {
        x: xCenter,
        y: H - 18,
        "text-anchor": "middle",
        fill: textMain,
        "font-size": "12",
        "font-weight": "600",
      });
      xText.textContent = d.label;
      svg.appendChild(xText);

      if (d.sublabel) {
        const subText = createSvgEl("text", {
          x: xCenter,
          y: H - 4,
          "text-anchor": "middle",
          fill: textMuted,
          "font-size": "10",
        });
        subText.textContent = d.sublabel;
        svg.appendChild(subText);
      }
    });

    container.appendChild(svg);
  }

  /**
   * Horizontal Bar Chart (great for workload / chars compared)
   */
  function renderHorizontalBarChart(container, config) {
    container.innerHTML = "";
    const items = config.items || [];
    if (!items.length) {
      container.innerHTML = '<div class="chart-empty">No data to display.</div>';
      return;
    }

    const W = 520;
    const H = 265;
    const margin = { top: 20, right: 78, bottom: 28, left: 105 };
    const innerW = W - margin.left - margin.right;
    const innerH = H - margin.top - margin.bottom;

    const maxVal = Math.max(...items.map((d) => d.value), 1);

    const svg = createSvgEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      width: "100%",
      height: "265",
    });

    const textMuted = cssVar("--text-muted", "#94a3b8");
    const textMain = cssVar("--text", "#f1f5f9");
    const gridColor = cssVar("--grid-line", "rgba(148,163,184,0.14)");

    // Vertical gridlines
    for (let i = 0; i <= 4; i++) {
      const val = (maxVal / 4) * i;
      const x = margin.left + (val / maxVal) * innerW;
      svg.appendChild(
        createSvgEl("line", {
          x1: x,
          x2: x,
          y1: margin.top,
          y2: margin.top + innerH,
          stroke: gridColor,
          "stroke-dasharray": i === 0 ? "" : "3 3",
        })
      );
      const t = createSvgEl("text", {
        x,
        y: H - 6,
        "text-anchor": "middle",
        fill: textMuted,
        "font-size": "10.5",
      });
      t.textContent = formatCompact(val);
      svg.appendChild(t);
    }

    const rowH = innerH / items.length;
    const barH = Math.min(34, rowH * 0.56);

    items.forEach((d, idx) => {
      const yCenter = margin.top + rowH * idx + rowH / 2;
      const y = yCenter - barH / 2;
      const w = Math.max(d.value > 0 ? 4 : 0, (d.value / maxVal) * innerW);

      const label = createSvgEl("text", {
        x: margin.left - 10,
        y: yCenter + 4,
        "text-anchor": "end",
        fill: textMain,
        "font-size": "12",
        "font-weight": "600",
      });
      label.textContent = d.label;
      svg.appendChild(label);

      // Background track
      svg.appendChild(
        createSvgEl("rect", {
          x: margin.left,
          y,
          width: innerW,
          height: barH,
          rx: 6,
          fill: gridColor,
        })
      );

      const rect = createSvgEl("rect", {
        x: margin.left,
        y,
        width: w,
        height: barH,
        rx: 6,
        fill: d.color,
        "fill-opacity": "0.85",
        class: "svg-bar",
      });
      attachHover(rect, () => `<strong>${d.label}</strong>${d.tooltip || formatCompact(d.value)}`);
      svg.appendChild(rect);

      const valText = createSvgEl("text", {
        x: margin.left + w + 8,
        y: yCenter + 4,
        "text-anchor": "start",
        fill: textMain,
        "font-size": "11.5",
        "font-weight": "700",
      });
      valText.textContent = d.displayValue || formatCompact(d.value);
      svg.appendChild(valText);
    });

    container.appendChild(svg);
  }

  /**
   * Multi-Series Line Chart (supports linear and log10 Y-axis + interactive legend)
   */
  function renderLineChart(container, config) {
    container.innerHTML = "";
    const labels = config.labels || [];
    const seriesList = config.series || [];
    if (!labels.length || !seriesList.length) {
      container.innerHTML = '<div class="chart-empty">Run benchmarks to populate this chart.</div>';
      return;
    }

    const hiddenSeries = new Set();

    function draw() {
      container.innerHTML = "";
      const activeSeries = seriesList.filter((s) => !hiddenSeries.has(s.name));

      const W = config.width || 620;
      const H = config.height || 290;
      const margin = { top: 20, right: 24, bottom: 38, left: 64 };
      const innerW = W - margin.left - margin.right;
      const innerH = H - margin.top - margin.bottom;

      const useLog = Boolean(config.logScale);
      const EPS = config.logFloor || 1e-4;

      const transformY = (v) => {
        if (!useLog) return v;
        return Math.log10(Math.max(v, EPS));
      };

      let allY = [];
      activeSeries.forEach((s) => {
        s.values.forEach((v) => {
          if (Number.isFinite(v)) allY.push(transformY(v));
        });
      });
      if (!allY.length) allY = [0, 1];

      let minY = useLog ? Math.floor(Math.min(...allY)) : 0;
      let maxY = useLog ? Math.ceil(Math.max(...allY)) : Math.max(...allY) * 1.15;
      if (maxY <= minY) maxY = minY + 1;

      const svg = createSvgEl("svg", {
        viewBox: `0 0 ${W} ${H}`,
        width: "100%",
        height: String(H),
      });

      const textMuted = cssVar("--text-muted", "#94a3b8");
      const textMain = cssVar("--text", "#f1f5f9");
      const gridColor = cssVar("--grid-line", "rgba(148,163,184,0.14)");

      // Y gridlines
      const ySteps = useLog ? Math.min(8, Math.max(2, Math.round(maxY - minY))) : 5;
      for (let i = 0; i <= ySteps; i++) {
        const tVal = minY + ((maxY - minY) * i) / ySteps;
        const y = margin.top + innerH - ((tVal - minY) / (maxY - minY)) * innerH;
        svg.appendChild(
          createSvgEl("line", {
            x1: margin.left,
            x2: W - margin.right,
            y1: y,
            y2: y,
            stroke: gridColor,
            "stroke-dasharray": i === 0 ? "" : "3 3",
          })
        );
        const rawTick = useLog ? Math.pow(10, tVal) : tVal;
        const lbl = createSvgEl("text", {
          x: margin.left - 8,
          y: y + 4,
          "text-anchor": "end",
          fill: textMuted,
          "font-size": "10.5",
        });
        lbl.textContent = config.yFormatter ? config.yFormatter(rawTick) : formatCompact(rawTick);
        svg.appendChild(lbl);
      }

      // X labels & vertical guides
      const xPos = (idx) =>
        labels.length === 1
          ? margin.left + innerW / 2
          : margin.left + (idx / (labels.length - 1)) * innerW;

      labels.forEach((lblText, idx) => {
        const x = xPos(idx);
        svg.appendChild(
          createSvgEl("line", {
            x1: x,
            x2: x,
            y1: margin.top,
            y2: margin.top + innerH,
            stroke: gridColor,
            "stroke-opacity": "0.5",
          })
        );
        const txt = createSvgEl("text", {
          x,
          y: H - 12,
          "text-anchor": "middle",
          fill: textMain,
          "font-size": "11.5",
          "font-weight": "600",
        });
        txt.textContent = lblText;
        svg.appendChild(txt);
      });

      // Series lines + points
      activeSeries.forEach((s) => {
        const pts = s.values.map((v, idx) => {
          const x = xPos(idx);
          const ty = transformY(v);
          const y = margin.top + innerH - ((ty - minY) / (maxY - minY)) * innerH;
          return { x, y, raw: v, idx };
        });

        const pathD = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
        svg.appendChild(
          createSvgEl("path", {
            d: pathD,
            fill: "none",
            stroke: s.color,
            "stroke-width": "2.8",
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
          })
        );

        pts.forEach((p) => {
          const circle = createSvgEl("circle", {
            cx: p.x,
            cy: p.y,
            r: 5,
            fill: s.color,
            stroke: cssVar("--bg-elevated", "#111827"),
            "stroke-width": "2",
            class: "svg-point",
          });
          attachHover(circle, () => {
            const valFormatted = config.tooltipFormatter
              ? config.tooltipFormatter(p.raw, s, p.idx)
              : formatCompact(p.raw);
            return `<strong>${s.name} · ${labels[p.idx]}</strong>${valFormatted}`;
          });
          svg.appendChild(circle);
        });
      });

      container.appendChild(svg);

      // Interactive Legend
      const legend = document.createElement("div");
      legend.className = "chart-legend";
      seriesList.forEach((s) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chart-legend-btn" + (hiddenSeries.has(s.name) ? " inactive" : "");
        btn.innerHTML = `<i class="swatch" style="background:${s.color}"></i><span>${s.name}</span>`;
        btn.addEventListener("click", () => {
          if (hiddenSeries.has(s.name)) hiddenSeries.delete(s.name);
          else if (seriesList.length - hiddenSeries.size > 1) hiddenSeries.add(s.name);
          draw();
        });
        legend.appendChild(btn);
      });
      container.appendChild(legend);
    }

    draw();
  }

  /**
   * 5-Axis Radar / Spider Chart
   */
  function renderRadarChart(container, config) {
    container.innerHTML = "";
    const axes = config.axes || [];
    const seriesList = config.series || [];
    if (!axes.length || !seriesList.length) {
      container.innerHTML = '<div class="chart-empty">No data to display.</div>';
      return;
    }

    const W = 520;
    const H = 275;
    const cx = W / 2;
    const cy = H / 2 - 4;
    const radius = 92;
    const n = axes.length;

    const svg = createSvgEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      width: "100%",
      height: "250",
    });

    const textMuted = cssVar("--text-muted", "#94a3b8");
    const textMain = cssVar("--text", "#f1f5f9");
    const gridColor = cssVar("--grid-line", "rgba(148,163,184,0.2)");

    const angleFor = (i) => -Math.PI / 2 + (2 * Math.PI * i) / n;

    // Concentric rings
    [0.25, 0.5, 0.75, 1.0].forEach((lvl) => {
      const ringPts = [];
      for (let i = 0; i < n; i++) {
        const a = angleFor(i);
        ringPts.push(`${(cx + Math.cos(a) * radius * lvl).toFixed(1)},${(cy + Math.sin(a) * radius * lvl).toFixed(1)}`);
      }
      svg.appendChild(
        createSvgEl("polygon", {
          points: ringPts.join(" "),
          fill: "none",
          stroke: gridColor,
          "stroke-width": "1",
        })
      );
    });

    // Spokes & axis labels
    axes.forEach((ax, i) => {
      const a = angleFor(i);
      const x2 = cx + Math.cos(a) * radius;
      const y2 = cy + Math.sin(a) * radius;
      svg.appendChild(createSvgEl("line", { x1: cx, y1: cy, x2, y2, stroke: gridColor }));

      const lx = cx + Math.cos(a) * (radius + 20);
      const ly = cy + Math.sin(a) * (radius + 18);
      const anchor = Math.cos(a) > 0.2 ? "start" : Math.cos(a) < -0.2 ? "end" : "middle";
      const lbl = createSvgEl("text", {
        x: lx,
        y: ly + 4,
        "text-anchor": anchor,
        fill: textMuted,
        "font-size": "11",
        "font-weight": "600",
      });
      lbl.textContent = ax;
      svg.appendChild(lbl);
    });

    // Polygons
    seriesList.forEach((s) => {
      const pts = s.values.map((v, i) => {
        const clamped = Math.max(0.05, Math.min(1, v / 100));
        const a = angleFor(i);
        return {
          x: cx + Math.cos(a) * radius * clamped,
          y: cy + Math.sin(a) * radius * clamped,
          val: v,
          axis: axes[i],
        };
      });

      svg.appendChild(
        createSvgEl("polygon", {
          points: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "),
          fill: s.color,
          "fill-opacity": "0.14",
          stroke: s.color,
          "stroke-width": "2.2",
        })
      );

      pts.forEach((p) => {
        const dot = createSvgEl("circle", {
          cx: p.x,
          cy: p.y,
          r: 4,
          fill: s.color,
          class: "svg-point",
        });
        attachHover(dot, () => `<strong>${s.name}</strong>${p.axis}: ${p.val.toFixed(0)} / 100`);
        svg.appendChild(dot);
      });
    });

    container.appendChild(svg);

    const legend = document.createElement("div");
    legend.className = "chart-legend";
    seriesList.forEach((s) => {
      const span = document.createElement("span");
      span.className = "legend-item";
      span.innerHTML = `<i class="swatch" style="background:${s.color}"></i><span>${s.name}</span>`;
      legend.appendChild(span);
    });
    container.appendChild(legend);
  }

  global.AlgoCharts = {
    renderBarChart,
    renderHorizontalBarChart,
    renderLineChart,
    renderRadarChart,
    formatCompact,
  };
})(window);
