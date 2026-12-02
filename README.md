# Plagiarism Detection using String Algorithms (C++)
### DAA Mini Project — Command-Line Tool (no UI)

## 1. Problem Statement
Given two text documents, identify similar portions of text and calculate
their similarity using classical string-matching and dynamic-programming
algorithms studied in Design and Analysis of Algorithms.

## 2. Objectives
- Detect matching sentences/phrases between two documents.
- Compare three different algorithmic approaches to string matching.
- Measure and compare execution performance of each approach.

## 3. Files in this project
```
plagiarism_cpp/
├── main.cpp           # CLI entry point
├── kmp.h / kmp.cpp             # Knuth-Morris-Pratt exact string matching
├── rabin_karp.h / rabin_karp.cpp  # Rabin-Karp rolling-hash string matching
├── lcs.h / lcs.cpp             # Longest Common Subsequence (Dynamic Programming)
├── utils.h / utils.cpp         # File reading + text preprocessing helpers
├── Makefile
├── assignment1.txt     # Sample document 1
├── assignment2.txt     # Sample document 2
└── README.md
```

## 4. How to build

**Option A — using make (recommended):**
```bash
make
```

**Option B — direct g++ command:**
```bash
g++ -std=c++17 -O2 -o plagiarism_detector main.cpp utils.cpp kmp.cpp rabin_karp.cpp lcs.cpp
```

Requires a C++17-compatible compiler (g++ 7+ or equivalent). No external
libraries needed — pure standard library.

## 5. How to run
```bash
./plagiarism_detector
```

You'll be prompted like this:
```
Enter file 1 (e.g. assignment1.txt): assignment1.txt
Enter file 2 (e.g. assignment2.txt): assignment2.txt

Choose algorithm:
1. KMP
2. Rabin-Karp
3. LCS (Dynamic Programming)
4. Compare all three
5. Syllabus analysis: Recursion vs Memoization vs DP (Unit-III)
6. Syllabus analysis: Time growth when input doubles (Unit-I)

Enter choice (1-6): 2
```

Sample output:
```
----------------------------------------
Algorithm: Rabin-Karp
----------------------------------------
Matching phrases: 5
Similarity: 50.0%
Characters compared: 8071
Execution Time: 0.08 ms
----------------------------------------
```

Option 4 runs all three algorithms back-to-back on the same input so you
can directly compare their matching phrases, similarity %, and execution
time — useful for the "compare algorithms" objective and for your
report's results table/graph. Note that the compiled C++ version runs
noticeably faster than an interpreted version of the same logic (sub-
millisecond here for small files) — a good talking point in a viva about
compiled vs. interpreted language performance.

You can replace `assignment1.txt` / `assignment2.txt` with your own
files, or type any two `.txt` file names/paths when prompted.

To rebuild after edits: `make clean && make`

## 6. DAA Concepts Used

| Concept | Where it's used | Time Complexity |
|---|---|---|
| **KMP algorithm** | Exact sentence matching (`kmp.cpp`) | O(n + m) always |
| **Rabin-Karp algorithm** | Exact sentence matching via rolling hash (`rabin_karp.cpp`) | O(n + m) average, O(n·m) worst case |
| **Longest Common Subsequence** | Word-order-aware similarity (`lcs.cpp`) | O(n·m) |
| **Dynamic Programming** | Core technique behind the LCS table | O(n·m) time, O(n·m) space |
| **String Hashing** | Polynomial rolling hash inside Rabin-Karp | O(1) amortized per shift |

`n` and `m` refer to the lengths of the text and pattern (or the two word
sequences, in LCS's case).

## 7. Why three different algorithms?
Each algorithm catches a different *kind* of copying, which is exactly
the point of comparing them in a DAA project:

- **KMP** — fast, deterministic exact matching. Best when phrases are
  copied verbatim. Never degrades below O(n+m), unlike Rabin-Karp.
- **Rabin-Karp** — also finds exact matches, but via hashing. Its real
  strength (not fully shown by single-pattern search) is searching for
  *many* patterns at once cheaply, since each pattern only needs its
  hash precomputed. Worst-case performance can degrade if there are many
  hash collisions.
- **LCS (DP)** — the only one of the three that tolerates **reordering
  and insertions**. If a student copies the same words but changes their
  order or adds a few extra words in between, KMP/Rabin-Karp (which look
  for exact substrings) will miss it, but LCS will still detect the
  shared word sequence. This is why LCS typically reports a higher
  similarity score on reworded content.

## 8. Important limitation (worth mentioning in your report / viva)
All three algorithms here detect **syntactic similarity** — shared words,
phrases, and word order. They do **not** detect **semantic similarity**,
i.e. the same meaning expressed in completely different vocabulary
(e.g., "The student expressed the same meaning using completely different
vocabulary" would NOT be flagged, even though it might be paraphrased
plagiarism). Detecting that kind of similarity needs NLP techniques like
word embeddings or sentence-transformer models — a good "Future Scope"
point to mention, but outside the scope of a pure DAA/string-algorithms
project.

## 9. Implementation notes specific to the C++ version
- All strings are `std::string`; sentence/word splitting is done manually
  with simple character loops rather than regex, to keep the code fast
  and dependency-free.
- The Rabin-Karp rolling hash is implemented over 64-bit integers
  (`int64_t`) modulo a large prime (1,000,000,007), with care taken to
  keep intermediate subtraction results non-negative before applying `%`
  (C++'s modulo can return negative values for negative operands, unlike
  Python's).
- Timing uses `std::chrono::high_resolution_clock` for consistency with
  standard C++ benchmarking practice.

## 10. Possible extensions (Future Scope section for your report)
- Add a Levenshtein / edit-distance module (another classic DP algorithm)
  to catch minor word-level edits within a sentence.
- Use word n-gram "shingles" + Rabin-Karp hashing to catch plagiarism at
  a finer grain than whole sentences.
- Log execution times across increasing input sizes and plot them
  (e.g. export to CSV, then chart in Excel/Python) for the report's
  performance-analysis section.

## 11. Alignment with the syllabus (CS3212 Design and Analysis of Algorithms)

| Syllabus item | Where it appears in this project |
|---|---|
| Unit-I: asymptotic notations, best/average/worst case analysis | Complexity of KMP, Rabin-Karp and LCS (section 6); option 6 measures time growth |
| Unit-I: proving correctness of algorithms | Correctness argument for the LCS recurrence (optimal substructure + induction) |
| Unit-III: Dynamic Programming, longest common subsequence | `lcs.cpp`: bottom-up DP, plus recursion and memoization (option 5) |
| Course Outcomes CO2, CO3 | Design efficient algorithms with a suitable paradigm; analyse their complexity |
| Text Book [1] (CLRS) | Ch. 15.4 (LCS); Ch. 32 (Rabin-Karp and KMP) |

KMP and Rabin-Karp are not listed as separate units in the syllabus. They come
from the prescribed Text Book [1], Chapter 32, and are used as exact-matching
baselines to compare against the dynamic-programming (LCS) approach.

### Option 5: Recursion vs Memoization vs Bottom-up DP
Computes the same LCS length three ways on the first 6, 8, 10, 12 and 14 words
of each document. It prints the number of recursive calls, memoized subproblems
and DP table cells. Plain recursion re-solves the same subproblems and grows
exponentially (about 16.8 million calls at 14 words on the sample files), while
memoization and bottom-up DP solve each subproblem once (at most n*m).

### Option 6: Empirical time growth (input doubled)
Repeats the documents 1, 2, 4, 8 and 16 times and measures KMP and Rabin-Karp
(search of one sentence) and the full LCS DP. When the input doubles, KMP and
Rabin-Karp take about 2x longer (O(n+m)) and LCS about 4x longer (O(n*m)).
Exact times depend on your machine; the growth ratios stay about the same.

## 12. Web UI & Interactive Comparison Charts

A zero-dependency web dashboard (`server.py` + `ui/`) sits on top of the compiled
C++ binary (`--json` mode) to visualize algorithm comparisons with interactive charts:

```bash
python server.py --port 8080
```

Then open `http://127.0.0.1:8080` in your browser to compare:
- **Algorithm Comparison Charts**: Similarity %, Execution Time (ms), Characters Compared, and 5-Axis Radar Profile.
- **Complexity & Scaling Benchmarks (Unit-I & Unit-III)**: Input-doubling runtime scaling (`1x` to `16x`) and Recursion vs Memoization vs Bottom-Up DP charts (`Log10` / `Linear`).
- **Document Diff & Matched Phrases**: Side-by-side sentence and LCS word highlighting.
