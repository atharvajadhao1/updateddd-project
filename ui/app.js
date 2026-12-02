/**
 * app.js — Frontend controller for AlgoCompare Studio
 */

(function () {
  const state = {
    lastResult: null,
    timingMode: "avg", // "avg" | "single"
    u1Scale: "log",    // "log" | "linear"
    u3Scale: "log",    // "log" | "linear"
    hlMode: "exact",   // "exact" | "lcs"
    sampleCache: null,
  };

  const PRESETS = {
    verbatim: {
      name1: "original_essay.txt",
      name2: "copied_essay.txt",
      text1:
        "Algorithms are step-by-step procedures for solving computational problems. " +
        "Knuth-Morris-Pratt avoids redundant comparisons by precomputing a prefix table. " +
        "Rabin-Karp uses a polynomial rolling hash to check text windows in constant amortized time. " +
        "Dynamic programming stores overlapping subproblems in a table for polynomial runtime.",
      text2:
        "Algorithms are step-by-step procedures for solving computational problems. " +
        "Knuth-Morris-Pratt avoids redundant comparisons by precomputing a prefix table. " +
        "Rabin-Karp uses a polynomial rolling hash to check text windows in constant amortized time. " +
        "Dynamic programming stores overlapping subproblems in a table for polynomial runtime.",
    },
    paraphrase: {
      name1: "student_a.txt",
      name2: "student_b_reworded.txt",
      text1:
        "Data structures and algorithms form the foundation of modern computer science. " +
        "A good algorithm must be efficient in both execution time and memory space. " +
        "Dynamic programming solves complex problems by breaking them into overlapping subproblems. " +
        "String matching algorithms are widely used to search for patterns within large text documents.",
      text2:
        "Computer science relies on data structures and efficient algorithms as its core foundation. " +
        "Every good algorithm should be fast in execution time and economical in memory space. " +
        "By breaking complex problems into overlapping subproblems, dynamic programming solves them cleanly. " +
        "Modern string matching algorithms search for hidden patterns within large text documents.",
    },
    distinct: {
      name1: "physics_notes.txt",
      name2: "culinary_guide.txt",
      text1:
        "Newton's second law states that force equals mass multiplied by acceleration. " +
        "Electromagnetic waves propagate through vacuum at the speed of light. " +
        "Thermodynamics governs energy conservation and entropy in closed physical systems.",
      text2:
        "Sourdough fermentation relies on wild yeast and lactic acid bacteria working together. " +
        "Preheating a cast-iron Dutch oven creates steam for a crisp golden crust. " +
        "Fresh basil and olive oil brighten roasted heirloom tomatoes right before serving.",
    },
  };

  const $ = (id) => document.getElementById(id);

  function getColors() {
    const cs = getComputedStyle(document.documentElement);
    return {
      kmp: cs.getPropertyValue("--kmp").trim() || "#38bdf8",
      rk: cs.getPropertyValue("--rk").trim() || "#a78bfa",
      lcs: cs.getPropertyValue("--lcs").trim() || "#34d399",
      rec: cs.getPropertyValue("--rec").trim() || "#fb7185",
      memo: cs.getPropertyValue("--memo").trim() || "#fbbf24",
    };
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtMs(ms) {
    if (!Number.isFinite(ms)) return "--";
    if (ms < 0.01) return `${(ms * 1000).toFixed(1)} µs`;
    if (ms < 1) return `${ms.toFixed(3)} ms`;
    return `${ms.toFixed(2)} ms`;
  }

  function updateDocStats(textareaId, statsId) {
    const text = $(textareaId).value || "";
    const chars = text.length;
    const words = text.trim() ? (text.toLowerCase().match(/[a-z0-9]+/g) || []).length : 0;
    const sentences = text
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter(Boolean).length;
    $(statsId).textContent = `${chars} chars · ${words} words · ${sentences} sentences`;
  }

  function showError(msg) {
    const el = $("errorBanner");
    if (!msg) {
      el.classList.add("hidden");
      el.textContent = "";
    } else {
      el.textContent = msg;
      el.classList.remove("hidden");
    }
  }

  function setLoading(on, label = "Running C++ plagiarism engine...") {
    $("loadingText").textContent = label;
    $("loadingOverlay").classList.toggle("hidden", !on);
  }

  async function checkHealth() {
    const pill = $("engineStatus");
    const txt = $("engineStatusText");
    try {
      const res = await fetch("/api/health");
      const data = await res.json();
      if (res.ok && data.engineExists) {
        pill.classList.add("ready");
        pill.classList.remove("error");
        txt.textContent = `C++ Engine Ready (${data.engine})`;
      } else {
        pill.classList.add("error");
        txt.textContent = "C++ Binary Missing";
      }
    } catch {
      pill.classList.add("error");
      txt.textContent = "Server Offline";
    }
  }

  async function loadSampleFiles(autoRun = false) {
    try {
      if (!state.sampleCache) {
        const res = await fetch("/api/sample?file1=assignment1.txt&file2=assignment2.txt");
        if (!res.ok) throw new Error("Failed to load sample assignment files.");
        state.sampleCache = await res.json();
      }
      $("doc1Name").textContent = state.sampleCache.file1;
      $("doc2Name").textContent = state.sampleCache.file2;
      $("doc1Input").value = state.sampleCache.text1;
      $("doc2Input").value = state.sampleCache.text2;
      updateDocStats("doc1Input", "doc1Stats");
      updateDocStats("doc2Input", "doc2Stats");
      if (autoRun) {
        await runAnalysis("all");
      }
    } catch (err) {
      showError(err.message);
    }
  }

  async function runAnalysis(task) {
    showError(null);
    const text1 = $("doc1Input").value;
    const text2 = $("doc2Input").value;
    if (!text1.trim() || !text2.trim()) {
      showError("Please provide text in both Document 1 and Document 2.");
      return;
    }

    const msg =
      task === "all"
        ? "Running C++ comparison + Unit-I & Unit-III benchmarks..."
        : "Running KMP, Rabin-Karp, and LCS in C++...";
    setLoading(true, msg);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text1, text2, task }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || "Analysis failed.");
      }
      // Preserve existing unit1/unit3 if user only ran "compare" after "all"? No, clear stale benchmarks if docs changed.
      state.lastResult = data;
      $("exportJsonBtn").disabled = false;
      renderAll();
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function renderKpis(data) {
    const { kmp, rabinKarp, lcs } = data;
    if (!kmp || !rabinKarp || !lcs) return;

    $("kmpSimVal").textContent = `${kmp.similarity.toFixed(1)}%`;
    $("kmpMatchVal").textContent = `${kmp.matchedCount} / ${kmp.totalSentences}`;
    $("kmpTimeVal").textContent = fmtMs(kmp.avgExecutionMs);
    $("kmpCharsVal").textContent = kmp.charsCompared.toLocaleString();

    $("rkSimVal").textContent = `${rabinKarp.similarity.toFixed(1)}%`;
    $("rkMatchVal").textContent = `${rabinKarp.matchedCount} / ${rabinKarp.totalSentences}`;
    $("rkTimeVal").textContent = fmtMs(rabinKarp.avgExecutionMs);
    $("rkCharsVal").textContent = rabinKarp.charsCompared.toLocaleString();

    $("lcsSimVal").textContent = `${lcs.similarity.toFixed(1)}%`;
    $("lcsLenVal").textContent = `${lcs.lcsLength} words`;
    $("lcsTimeVal").textContent = fmtMs(lcs.avgExecutionMs);
    $("lcsPhrasesVal").textContent = String(lcs.matchedCount);

    // Dynamic analytical insight
    const times = [
      { name: "KMP", t: kmp.avgExecutionMs },
      { name: "Rabin-Karp", t: rabinKarp.avgExecutionMs },
      { name: "LCS (DP)", t: lcs.avgExecutionMs },
    ].sort((a, b) => a.t - b.t);
    $("fastestAlgoVal").textContent = `${times[0].name} (${fmtMs(times[0].t)})`;

    const badge = $("verdictBadge");
    let insight = "";
    if (lcs.similarity > kmp.similarity + 2.0) {
      badge.textContent = "LCS Detected More";
      insight =
        `LCS reported ${lcs.similarity.toFixed(1)}% vs ${kmp.similarity.toFixed(1)}% for exact matchers ` +
        `because it captures shared word order (${lcs.lcsLength} matched words) across reworded or partial sentences.`;
    } else if (kmp.similarity === 0 && lcs.similarity === 0) {
      badge.textContent = "No Overlap";
      insight = "None of the three algorithms found significant syntactic overlap between these two documents.";
    } else if (kmp.similarity >= 99.9) {
      badge.textContent = "Exact Match";
      insight =
        `All three algorithms detected near-identical content (~100%). ` +
        `${times[0].name} was fastest at ${fmtMs(times[0].t)}.`;
    } else {
      badge.textContent = "Analyzed";
      insight =
        `Exact matchers (KMP & Rabin-Karp) found ${kmp.matchedCount} identical sentences (${kmp.similarity.toFixed(1)}%), ` +
        `while LCS aligned ${lcs.lcsLength} words (${lcs.similarity.toFixed(1)}%).`;
    }
    $("insightText").textContent = insight;
  }

  function renderComparisonCharts(data) {
    const { kmp, rabinKarp, lcs } = data;
    if (!kmp || !rabinKarp || !lcs) return;
    const c = getColors();

    // 1. Similarity %
    AlgoCharts.renderBarChart($("chartSimilarity"), {
      maxY: 100,
      yFormatter: (v) => `${Math.round(v)}%`,
      items: [
        {
          label: "KMP",
          sublabel: `${kmp.matchedCount} sentences`,
          value: kmp.similarity,
          displayValue: `${kmp.similarity.toFixed(1)}%`,
          color: c.kmp,
          tooltip: `Similarity: ${kmp.similarity.toFixed(2)}%<br>Matched: ${kmp.matchedCount} of ${kmp.totalSentences} sentences`,
        },
        {
          label: "Rabin-Karp",
          sublabel: `${rabinKarp.matchedCount} sentences`,
          value: rabinKarp.similarity,
          displayValue: `${rabinKarp.similarity.toFixed(1)}%`,
          color: c.rk,
          tooltip: `Similarity: ${rabinKarp.similarity.toFixed(2)}%<br>Matched: ${rabinKarp.matchedCount} of ${rabinKarp.totalSentences} sentences`,
        },
        {
          label: "LCS (DP)",
          sublabel: `${lcs.lcsLength} words`,
          value: lcs.similarity,
          displayValue: `${lcs.similarity.toFixed(1)}%`,
          color: c.lcs,
          tooltip: `Similarity: ${lcs.similarity.toFixed(2)}%<br>LCS Length: ${lcs.lcsLength} words<br>Contiguous Phrases: ${lcs.matchedCount}`,
        },
      ],
    });

    // 2. Execution Time
    const useAvg = state.timingMode === "avg";
    const tKmp = useAvg ? kmp.avgExecutionMs : kmp.executionMs;
    const tRk = useAvg ? rabinKarp.avgExecutionMs : rabinKarp.executionMs;
    const tLcs = useAvg ? lcs.avgExecutionMs : lcs.executionMs;

    AlgoCharts.renderBarChart($("chartTiming"), {
      yFormatter: (v) => (v < 1 ? v.toFixed(3) : v.toFixed(2)),
      items: [
        {
          label: "KMP",
          sublabel: "O(n + m)",
          value: tKmp,
          displayValue: fmtMs(tKmp),
          color: c.kmp,
          tooltip: `Avg (200×): ${fmtMs(kmp.avgExecutionMs)}<br>Single run: ${fmtMs(kmp.executionMs)}`,
        },
        {
          label: "Rabin-Karp",
          sublabel: "O(n + m) avg",
          value: tRk,
          displayValue: fmtMs(tRk),
          color: c.rk,
          tooltip: `Avg (200×): ${fmtMs(rabinKarp.avgExecutionMs)}<br>Single run: ${fmtMs(rabinKarp.executionMs)}`,
        },
        {
          label: "LCS (DP)",
          sublabel: "O(n · m)",
          value: tLcs,
          displayValue: fmtMs(tLcs),
          color: c.lcs,
          tooltip: `Avg (20×): ${fmtMs(lcs.avgExecutionMs)}<br>Single run: ${fmtMs(lcs.executionMs)}`,
        },
      ],
    });

    // 3. Workload (Characters Compared)
    AlgoCharts.renderHorizontalBarChart($("chartWorkload"), {
      items: [
        {
          label: "KMP",
          value: kmp.charsCompared,
          displayValue: kmp.charsCompared.toLocaleString(),
          color: c.kmp,
          tooltip: `Characters checked: ${kmp.charsCompared.toLocaleString()}<br>Searches each doc1 sentence across doc2`,
        },
        {
          label: "Rabin-Karp",
          value: rabinKarp.charsCompared,
          displayValue: rabinKarp.charsCompared.toLocaleString(),
          color: c.rk,
          tooltip: `Characters checked: ${rabinKarp.charsCompared.toLocaleString()}<br>Rolling hash window shifts`,
        },
        {
          label: "LCS (DP)",
          value: lcs.charsCompared,
          displayValue: `${lcs.charsCompared.toLocaleString()} (DP: ${(data.doc1.wordsCount * data.doc2.wordsCount).toLocaleString()} cells)`,
          color: c.lcs,
          tooltip: `Total cleaned chars: ${lcs.charsCompared.toLocaleString()}<br>DP Table Size: ${data.doc1.wordsCount} × ${data.doc2.wordsCount} = ${(data.doc1.wordsCount * data.doc2.wordsCount).toLocaleString()} cells`,
        },
      ],
    });

    // 4. 5-Axis Radar Profile
    const maxTime = Math.max(kmp.avgExecutionMs, rabinKarp.avgExecutionMs, lcs.avgExecutionMs, 0.0001);
    const speedScore = (t) => Math.max(15, 100 - (t / maxTime) * 75);

    AlgoCharts.renderRadarChart($("chartRadar"), {
      axes: [
        "Similarity Score",
        "Speed (Measured)",
        "Worst-Case Safety",
        "Reorder Tolerance",
        "Memory Efficiency",
      ],
      series: [
        {
          name: "KMP",
          color: c.kmp,
          values: [Math.max(10, kmp.similarity), speedScore(kmp.avgExecutionMs), 100, 22, 88],
        },
        {
          name: "Rabin-Karp",
          color: c.rk,
          values: [Math.max(10, rabinKarp.similarity), speedScore(rabinKarp.avgExecutionMs), 55, 22, 98],
        },
        {
          name: "LCS (DP)",
          color: c.lcs,
          values: [Math.max(10, lcs.similarity), speedScore(lcs.avgExecutionMs), 78, 96, 38],
        },
      ],
    });
  }

  function renderBenchmarks(data) {
    const hasBench = Boolean(data.unit1 && data.unit3);
    $("benchmarksNotice").classList.toggle("hidden", hasBench);

    const c = getColors();

    // Unit I
    if (data.unit1 && data.unit1.rows) {
      const rows = data.unit1.rows;
      const g = data.unit1.avgGrowth;
      $("unit1GrowthPills").innerHTML = `
        <span class="growth-pill gp-kmp">KMP: ×${g.kmp.toFixed(2)}</span>
        <span class="growth-pill gp-rk">Rabin-Karp: ×${g.rabinKarp.toFixed(2)}</span>
        <span class="growth-pill gp-lcs">LCS: ×${g.lcs.toFixed(2)}</span>
      `;

      AlgoCharts.renderLineChart($("chartUnit1"), {
        height: 315,
        logScale: state.u1Scale === "log",
        logFloor: 0.0005,
        labels: rows.map((r) => `${r.scale}×`),
        yFormatter: (v) => (v < 0.01 ? v.toFixed(4) : v < 1 ? v.toFixed(3) : v.toFixed(1)) + " ms",
        tooltipFormatter: (v, s, idx) =>
          `Time: ${fmtMs(v)}<br>Text: ${rows[idx].textChars.toLocaleString()} chars · ${rows[idx].words} words`,
        series: [
          { name: "KMP · O(n+m)", color: c.kmp, values: rows.map((r) => r.kmpMs) },
          { name: "Rabin-Karp · O(n+m)", color: c.rk, values: rows.map((r) => r.rabinKarpMs) },
          { name: "LCS DP · O(n·m)", color: c.lcs, values: rows.map((r) => r.lcsMs) },
        ],
      });

      $("unit1Table").querySelector("tbody").innerHTML = rows
        .map(
          (r) => `
          <tr>
            <td><strong>${r.scale}×</strong></td>
            <td>${r.textChars.toLocaleString()}</td>
            <td>${r.words.toLocaleString()}</td>
            <td class="text-kmp">${r.kmpMs.toFixed(4)}</td>
            <td class="text-rk">${r.rabinKarpMs.toFixed(4)}</td>
            <td class="text-lcs">${r.lcsMs.toFixed(3)}</td>
          </tr>`
        )
        .join("");
    } else {
      $("chartUnit1").innerHTML = '<div class="chart-empty">Run Full Comparison + Scaling Charts to view Unit-I growth.</div>';
    }

    // Unit III
    if (data.unit3 && data.unit3.rows) {
      const rows = data.unit3.rows;
      const badge = $("unit3VerifyBadge");
      badge.textContent = data.unit3.allSame ? "✓ All 3 Methods Identical LCS" : "Mismatch Detected";
      badge.className = "badge " + (data.unit3.allSame ? "badge-lcs" : "badge-neutral");

      AlgoCharts.renderLineChart($("chartUnit3Calls"), {
        height: 270,
        logScale: state.u3Scale === "log",
        logFloor: 1,
        labels: rows.map((r) => `${r.words}w`),
        tooltipFormatter: (v, s, idx) =>
          `Operations: ${Math.round(v).toLocaleString()}<br>LCS Length: ${rows[idx].lcsLength}`,
        series: [
          { name: "Plain Recursion", color: c.rec, values: rows.map((r) => r.recursionCalls) },
          { name: "Memoization", color: c.memo, values: rows.map((r) => r.memoSubproblems) },
          { name: "Bottom-Up DP", color: c.lcs, values: rows.map((r) => r.dpCells) },
        ],
      });

      AlgoCharts.renderLineChart($("chartUnit3Time"), {
        height: 270,
        logScale: state.u3Scale === "log",
        logFloor: 0.0005,
        labels: rows.map((r) => `${r.words}w`),
        yFormatter: (v) => (v < 0.01 ? v.toFixed(4) : v < 1 ? v.toFixed(3) : v.toFixed(1)) + " ms",
        tooltipFormatter: (v) => `Execution Time: ${fmtMs(v)}`,
        series: [
          { name: "Plain Recursion", color: c.rec, values: rows.map((r) => r.recursionMs) },
          { name: "Memoization", color: c.memo, values: rows.map((r) => r.memoMs) },
          { name: "Bottom-Up DP", color: c.lcs, values: rows.map((r) => r.dpMs) },
        ],
      });

      $("unit3Table").querySelector("tbody").innerHTML = rows
        .map(
          (r) => `
          <tr>
            <td><strong>${r.words1} × ${r.words2}</strong></td>
            <td>${r.lcsLength}</td>
            <td style="color:var(--rec)">${r.recursionCalls.toLocaleString()}</td>
            <td>${r.recursionMs.toFixed(3)}</td>
            <td style="color:var(--memo)">${r.memoSubproblems.toLocaleString()}</td>
            <td>${r.memoMs.toFixed(4)}</td>
            <td class="text-lcs">${r.dpCells.toLocaleString()}</td>
            <td>${r.dpMs.toFixed(4)}</td>
          </tr>`
        )
        .join("");
    } else {
      $("chartUnit3Calls").innerHTML = '<div class="chart-empty">Run Full Comparison + Scaling Charts to view Unit-III data.</div>';
      $("chartUnit3Time").innerHTML = '<div class="chart-empty">Run Full Comparison + Scaling Charts to view Unit-III timing.</div>';
    }
  }

  function renderExplorer(data) {
    const { doc1, doc2, kmp, rabinKarp, lcs } = data;
    if (!doc1 || !doc2 || !kmp || !lcs) return;

    if (state.hlMode === "exact") {
      const set1 = new Set(kmp.matchedSentenceIndicesDoc1 || []);
      const set2 = new Set(kmp.matchedSentenceIndicesDoc2 || []);
      $("hlLegend1").textContent = `${set1.size} / ${doc1.sentences.length} matched sentences`;
      $("hlLegend2").textContent = `${set2.size} / ${doc2.sentences.length} matched sentences`;

      $("diffDoc1").innerHTML = doc1.sentences
        .map((s, i) =>
          set1.has(i)
            ? `<span class="hl-exact" title="Matched by KMP &amp; Rabin-Karp">${escapeHtml(s)}.</span>`
            : `<span class="sent-plain">${escapeHtml(s)}.</span>`
        )
        .join(" ");

      $("diffDoc2").innerHTML = doc2.sentences
        .map((s, i) =>
          set2.has(i)
            ? `<span class="hl-exact" title="Matched by KMP &amp; Rabin-Karp">${escapeHtml(s)}.</span>`
            : `<span class="sent-plain">${escapeHtml(s)}.</span>`
        )
        .join(" ");
    } else {
      const wSet1 = new Set(lcs.matchedWordIndicesDoc1 || []);
      const wSet2 = new Set(lcs.matchedWordIndicesDoc2 || []);
      $("hlLegend1").textContent = `${wSet1.size} / ${doc1.words.length} words in LCS`;
      $("hlLegend2").textContent = `${wSet2.size} / ${doc2.words.length} words in LCS`;

      $("diffDoc1").innerHTML = doc1.words
        .map((w, i) =>
          wSet1.has(i)
            ? `<span class="hl-lcs" title="LCS aligned word #${i + 1}">${escapeHtml(w)}</span>`
            : `<span>${escapeHtml(w)}</span>`
        )
        .join(" ");

      $("diffDoc2").innerHTML = doc2.words
        .map((w, i) =>
          wSet2.has(i)
            ? `<span class="hl-lcs" title="LCS aligned word #${i + 1}">${escapeHtml(w)}</span>`
            : `<span>${escapeHtml(w)}</span>`
        )
        .join(" ");
    }

    const fillList = (listId, countId, items) => {
      $(countId).textContent = String(items.length);
      $(listId).innerHTML = items.length
        ? items.map((p) => `<li>${escapeHtml(p)}</li>`).join("")
        : '<li class="muted">No matching phrases detected.</li>';
    };

    fillList("kmpPhraseList", "kmpPhraseCount", kmp.matchedPhrases || []);
    fillList("rkPhraseList", "rkPhraseCount", rabinKarp.matchedPhrases || []);
    fillList("lcsPhraseList", "lcsPhraseCount", lcs.matchedPhrases || []);
  }

  function renderAll() {
    if (!state.lastResult) return;
    renderKpis(state.lastResult);
    renderComparisonCharts(state.lastResult);
    renderBenchmarks(state.lastResult);
    renderExplorer(state.lastResult);
  }

  function bindEvents() {
    // Live doc counters
    $("doc1Input").addEventListener("input", () => updateDocStats("doc1Input", "doc1Stats"));
    $("doc2Input").addEventListener("input", () => updateDocStats("doc2Input", "doc2Stats"));

    // File uploads
    const handleFileUpload = (inputId, textareaId, nameId, statsId) => {
      $(inputId).addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          $(textareaId).value = String(reader.result || "");
          $(nameId).textContent = file.name;
          updateDocStats(textareaId, statsId);
        };
        reader.readAsText(file);
      });
    };
    handleFileUpload("fileInput1", "doc1Input", "doc1Name", "doc1Stats");
    handleFileUpload("fileInput2", "doc2Input", "doc2Name", "doc2Stats");

    // Swap docs
    $("swapDocsBtn").addEventListener("click", () => {
      const t1 = $("doc1Input").value;
      const n1 = $("doc1Name").textContent;
      $("doc1Input").value = $("doc2Input").value;
      $("doc1Name").textContent = $("doc2Name").textContent;
      $("doc2Input").value = t1;
      $("doc2Name").textContent = n1;
      updateDocStats("doc1Input", "doc1Stats");
      updateDocStats("doc2Input", "doc2Stats");
    });

    // Presets
    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        document.querySelectorAll("[data-preset]").forEach((b) => b.classList.remove("chip-active"));
        btn.classList.add("chip-active");
        const key = btn.dataset.preset;
        if (key === "sample") {
          await loadSampleFiles(true);
        } else if (PRESETS[key]) {
          const p = PRESETS[key];
          $("doc1Name").textContent = p.name1;
          $("doc2Name").textContent = p.name2;
          $("doc1Input").value = p.text1;
          $("doc2Input").value = p.text2;
          updateDocStats("doc1Input", "doc1Stats");
          updateDocStats("doc2Input", "doc2Stats");
          await runAnalysis("all");
        }
      });
    });

    // Run buttons
    $("runCompareBtn").addEventListener("click", () => runAnalysis("compare"));
    $("runAllBtn").addEventListener("click", () => runAnalysis("all"));
    $("runBenchOnlyBtn").addEventListener("click", () => runAnalysis("all"));

    // Tabs
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach((b) => {
          b.classList.remove("tab-active");
          b.setAttribute("aria-selected", "false");
        });
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
        btn.classList.add("tab-active");
        btn.setAttribute("aria-selected", "true");
        $("tab-" + btn.dataset.tab).classList.add("active");
      });
    });

    // Mini toggles
    document.querySelectorAll("[data-timing]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-timing]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.timingMode = btn.dataset.timing;
        if (state.lastResult) renderComparisonCharts(state.lastResult);
      });
    });

    document.querySelectorAll("[data-u1scale]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-u1scale]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.u1Scale = btn.dataset.u1scale;
        if (state.lastResult) renderBenchmarks(state.lastResult);
      });
    });

    document.querySelectorAll("[data-u3scale]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-u3scale]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.u3Scale = btn.dataset.u3scale;
        if (state.lastResult) renderBenchmarks(state.lastResult);
      });
    });

    document.querySelectorAll("[data-hl]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-hl]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.hlMode = btn.dataset.hl;
        if (state.lastResult) renderExplorer(state.lastResult);
      });
    });

    // Theme toggle
    $("themeToggleBtn").addEventListener("click", () => {
      const root = document.documentElement;
      const isDark = root.getAttribute("data-theme") !== "light";
      root.setAttribute("data-theme", isDark ? "light" : "dark");
      $("themeIcon").textContent = isDark ? "🌙" : "☀️";
      $("themeLabel").textContent = isDark ? "Dark" : "Light";
      renderAll();
    });

    // Export JSON
    $("exportJsonBtn").addEventListener("click", () => {
      if (!state.lastResult) return;
      const blob = new Blob([JSON.stringify(state.lastResult, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "plagiarism-algorithm-comparison.json";
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    bindEvents();
    await checkHealth();
    await loadSampleFiles(true);
  });
})();
