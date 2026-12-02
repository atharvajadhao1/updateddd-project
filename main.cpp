// main.cpp
// --------
// Plagiarism Detection using String Algorithms (DAA Mini Project)
//
// Pure command-line tool -- no GUI. Run it, enter two file names, pick an
// algorithm, and it prints matching phrases, similarity %, characters
// compared, and execution time.
//
// Build:  g++ -std=c++17 -O2 -o plagiarism_detector main.cpp utils.cpp kmp.cpp rabin_karp.cpp lcs.cpp
// Run:    ./plagiarism_detector

#include <iostream>
#include <chrono>
#include <string>
#include <vector>
#include <algorithm>
#include <cstdio>
#include <iomanip>
#include <sstream>
#include <unordered_set>

#include "utils.h"
#include "kmp.h"
#include "rabin_karp.h"
#include "lcs.h"

// Trim leading/trailing whitespace so accidental spaces (common when
// typing or pasting into the console) don't cause "file not found" errors.
static std::string trim(const std::string &s) {
    size_t start = s.find_first_not_of(" \t\r\n");
    if (start == std::string::npos) return "";
    size_t end = s.find_last_not_of(" \t\r\n");
    return s.substr(start, end - start + 1);
}

struct Document {
    std::string text1, text2;
    std::vector<std::string> sentences1, sentences2;
    std::vector<std::string> words1, words2;
    int64_t totalChars;
};

static void printReport(const std::string &algoName,
                         const std::vector<std::string> &matchedItems,
                         double similarity,
                         int64_t charsCompared,
                         double elapsedSeconds,
                         const std::string &extra = "") {
    std::cout << "\n----------------------------------------\n";
    std::cout << "Algorithm: " << algoName << "\n";
    std::cout << "----------------------------------------\n";
    std::cout << "Matching phrases: " << matchedItems.size() << "\n";
    printf("Similarity: %.1f%%\n", similarity);
    std::cout << "Characters compared: " << charsCompared << "\n";
    if (!extra.empty()) {
        std::cout << extra << "\n";
    }
    std::cout << "Execution Time: " << formatMs(elapsedSeconds) << "\n";
    std::cout << "----------------------------------------\n";

    if (!matchedItems.empty()) {
        size_t showCount = std::min<size_t>(5, matchedItems.size());
        std::cout << "\nSample matched phrases (showing up to 5 of "
                  << matchedItems.size() << "):\n";
        for (size_t i = 0; i < showCount; i++) {
            std::string snippet = matchedItems[i];
            if (snippet.size() > 80) {
                snippet = snippet.substr(0, 77) + "...";
            }
            std::cout << "  " << (i + 1) << ". " << snippet << "\n";
        }
    }
    std::cout << std::endl;
}

static void runKMP(const Document &doc) {
    auto start = std::chrono::high_resolution_clock::now();
    auto result = kmpFindMatchingSentences(doc.sentences1, doc.text2);
    std::vector<std::string> matched = result.first;
    int64_t charsCompared = result.second;
    auto end = std::chrono::high_resolution_clock::now();
    double elapsed = std::chrono::duration<double>(end - start).count();

    double similarity = doc.sentences1.empty()
        ? 0.0
        : (static_cast<double>(matched.size()) / doc.sentences1.size() * 100.0);

    printReport("KMP", matched, similarity, charsCompared, elapsed);
}

static void runRabinKarp(const Document &doc) {
    auto start = std::chrono::high_resolution_clock::now();
    auto result = rabinKarpFindMatchingSentences(doc.sentences1, doc.text2);
    std::vector<std::string> matched = result.first;
    int64_t charsCompared = result.second;
    auto end = std::chrono::high_resolution_clock::now();
    double elapsed = std::chrono::duration<double>(end - start).count();

    double similarity = doc.sentences1.empty()
        ? 0.0
        : (static_cast<double>(matched.size()) / doc.sentences1.size() * 100.0);

    printReport("Rabin-Karp", matched, similarity, charsCompared, elapsed);
}

static void runLCS(const Document &doc) {
    auto start = std::chrono::high_resolution_clock::now();
    LcsResult result = lcsSimilarity(doc.words1, doc.words2);
    int lcsLength = std::get<0>(result);
    std::vector<std::string> phrases = std::get<1>(result);
    double similarity = std::get<2>(result);
    auto end = std::chrono::high_resolution_clock::now();
    double elapsed = std::chrono::duration<double>(end - start).count();

    std::string extra = "LCS Length (words): " + std::to_string(lcsLength);
    printReport("LCS (Dynamic Programming)", phrases, similarity, doc.totalChars, elapsed, extra);
}

static Document loadDocuments(const std::string &file1, const std::string &file2) {
    Document doc;
    std::string raw1 = readFile(file1);
    std::string raw2 = readFile(file2);

    doc.text1 = cleanText(raw1);
    doc.text2 = cleanText(raw2);

    doc.sentences1 = splitSentences(raw1);
    doc.sentences2 = splitSentences(raw2);

    doc.words1 = splitWords(raw1);
    doc.words2 = splitWords(raw2);

    doc.totalChars = static_cast<int64_t>(doc.text1.size()) + static_cast<int64_t>(doc.text2.size());

    return doc;
}

static void compareAll(const Document &doc) {
    std::cout << "\n========== RUNNING ALL ALGORITHMS FOR COMPARISON ==========\n";
    runKMP(doc);
    runRabinKarp(doc);
    runLCS(doc);
}


// ---------------------------------------------------------------
// Syllabus analysis 1 (Unit-III): recursion vs memoization vs DP
// ---------------------------------------------------------------
static void runSyllabusAnalysis(const Document &doc) {
    std::cout << "\n=== Unit-III: LCS by Recursion vs Memoization vs Bottom-up DP ===\n";
    std::cout << "Same answer every time; the work done is very different.\n\n";
    printf("%-6s %-16s %-10s %-14s %-10s %-10s %-10s\n",
           "Words", "Recursion calls", "Time(ms)", "Memo subprobs", "Time(ms)", "DP cells", "Time(ms)");

    const int sizes[] = {6, 8, 10, 12, 14};
    bool allSame = true;
    for (int k : sizes) {
        int n = std::min<int>(k, (int)doc.words1.size());
        int m = std::min<int>(k, (int)doc.words2.size());
        std::vector<std::string> a(doc.words1.begin(), doc.words1.begin() + n);
        std::vector<std::string> b(doc.words2.begin(), doc.words2.begin() + m);

        long long recCalls = 0;
        auto t0 = std::chrono::high_resolution_clock::now();
        int r1 = lcsRecursive(a, b, n, m, recCalls);
        auto t1 = std::chrono::high_resolution_clock::now();

        long long memoCalls = 0;
        std::vector<std::vector<int>> memo(n + 1, std::vector<int>(m + 1, -1));
        int r2 = lcsMemo(a, b, n, m, memo, memoCalls);
        auto t2 = std::chrono::high_resolution_clock::now();

        auto dp = lcsDP(a, b);
        int r3 = dp[n][m];
        auto t3 = std::chrono::high_resolution_clock::now();

        if (r1 != r2 || r2 != r3) allSame = false;
        printf("%-6d %-16lld %-10.3f %-14lld %-10.3f %-10d %-10.3f\n", n, recCalls,
               std::chrono::duration<double>(t1 - t0).count() * 1000.0, memoCalls,
               std::chrono::duration<double>(t2 - t1).count() * 1000.0, n * m,
               std::chrono::duration<double>(t3 - t2).count() * 1000.0);
    }
    std::cout << "\n" << (allSame ? "All three methods gave the same LCS length." : "WARNING: results differ!") << "\n";
    std::cout << "Recursion re-solves the same subproblems (overlapping subproblems).\n";
    std::cout << "DP solves each subproblem once: O(n*m) instead of exponential.\n\n";
}

// ---------------------------------------------------------------
// Syllabus analysis 2 (Unit-I): empirical time growth when input doubles
// ---------------------------------------------------------------
static std::string repeatText(const std::string &t, int times) {
    std::string r;
    for (int i = 0; i < times; i++) { if (i) r += ' '; r += t; }
    return r;
}

static void runTimingAnalysis(const Document &doc) {
    std::cout << "\n=== Unit-I: Empirical time analysis (input doubled each row) ===\n";
    std::cout << "KMP / Rabin-Karp: time to search ONE sentence in the text (average of 500 runs).\n";
    std::cout << "LCS: time to run the full word-level DP on both documents.\n\n";
    printf("%-6s %-11s %-8s %-12s %-14s %-10s\n", "Scale", "Text chars", "Words", "KMP(ms)", "RabinKarp(ms)", "LCS(ms)");

    if (doc.sentences1.empty()) { std::cout << "No sentences to search.\n"; return; }
    const std::string pattern = doc.sentences1[0];
    const int scales[] = {1, 2, 4, 8, 16};
    const int R = 500;
    volatile size_t sink = 0;
    double tk[5], tr[5], tl[5];
    int idx = 0;

    // warm-up so the first timed row is not distorted by cold caches
    {
        std::string warm = repeatText(doc.text2, 4);
        for (int i = 0; i < 3000; i++) { sink += kmpSearch(warm, pattern).size(); sink += rabinKarpSearch(warm, pattern).size(); }
    }

    for (int sc : scales) {
        std::string text = repeatText(doc.text2, sc);
        std::vector<std::string> w1, w2;
        for (int i = 0; i < sc; i++) {
            w1.insert(w1.end(), doc.words1.begin(), doc.words1.end());
            w2.insert(w2.end(), doc.words2.begin(), doc.words2.end());
        }

        auto a0 = std::chrono::high_resolution_clock::now();
        for (int i = 0; i < R; i++) sink += kmpSearch(text, pattern).size();
        auto a1 = std::chrono::high_resolution_clock::now();
        for (int i = 0; i < R; i++) sink += rabinKarpSearch(text, pattern).size();
        auto a2 = std::chrono::high_resolution_clock::now();
        int reps = std::max(1, 64 / (sc * sc));
        for (int i = 0; i < reps; i++) sink += lcsDP(w1, w2).size();
        auto a3 = std::chrono::high_resolution_clock::now();

        tk[idx] = std::chrono::duration<double>(a1 - a0).count() * 1000.0 / R;
        tr[idx] = std::chrono::duration<double>(a2 - a1).count() * 1000.0 / R;
        tl[idx] = std::chrono::duration<double>(a3 - a2).count() * 1000.0 / reps;
        printf("%-6d %-11d %-8d %-12.4f %-14.4f %-10.3f\n", sc, (int)text.size(), (int)w1.size(), tk[idx], tr[idx], tl[idx]);
        idx++;
    }
    double gk = 0, gr = 0, gl = 0;
    for (int i = 1; i < 5; i++) { gk += tk[i] / tk[i - 1]; gr += tr[i] / tr[i - 1]; gl += tl[i] / tl[i - 1]; }
    printf("\nAverage growth each time the input doubles:\n");
    printf("  KMP: x%.2f   Rabin-Karp: x%.2f   LCS: x%.2f\n", gk / 4, gr / 4, gl / 4);
    std::cout << "Theory: about x2 for O(n+m) and about x4 for O(n*m).\n\n";
}

static std::string jsonEscape(const std::string &s) {
    std::ostringstream oss;
    for (unsigned char c : s) {
        switch (c) {
            case '"':  oss << "\\\""; break;
            case '\\': oss << "\\\\"; break;
            case '\b': oss << "\\b"; break;
            case '\f': oss << "\\f"; break;
            case '\n': oss << "\\n"; break;
            case '\r': oss << "\\r"; break;
            case '\t': oss << "\\t"; break;
            default:
                if (c < 0x20) {
                    oss << "\\u00" << std::hex << std::setw(2) << std::setfill('0') << static_cast<int>(c) << std::dec;
                } else {
                    oss << static_cast<char>(c);
                }
        }
    }
    return oss.str();
}

static void writeJsonStringArray(std::ostream &os, const std::vector<std::string> &items) {
    os << "[";
    for (size_t i = 0; i < items.size(); i++) {
        if (i > 0) os << ",";
        os << "\"" << jsonEscape(items[i]) << "\"";
    }
    os << "]";
}

static void writeJsonIntArray(std::ostream &os, const std::vector<int> &items) {
    os << "[";
    for (size_t i = 0; i < items.size(); i++) {
        if (i > 0) os << ",";
        os << items[i];
    }
    os << "]";
}

static int runJsonMode(const std::string &file1, const std::string &file2, const std::string &task) {
    Document doc;
    std::string raw1, raw2;
    try {
        raw1 = readFile(file1);
        raw2 = readFile(file2);
        doc.text1 = cleanText(raw1);
        doc.text2 = cleanText(raw2);
        doc.sentences1 = splitSentences(raw1);
        doc.sentences2 = splitSentences(raw2);
        doc.words1 = splitWords(raw1);
        doc.words2 = splitWords(raw2);
        doc.totalChars = static_cast<int64_t>(doc.text1.size()) + static_cast<int64_t>(doc.text2.size());
    } catch (const std::exception &e) {
        std::cout << "{\"error\":\"" << jsonEscape(e.what()) << "\"}\n";
        return 1;
    }

    if (doc.sentences1.empty()) {
        std::cout << "{\"error\":\"Document 1 has no detectable sentences. Check the file content.\"}\n";
        return 1;
    }

    bool doCompare = (task == "compare" || task == "all" || task == "benchmarks");
    bool doUnit3 = (task == "unit3" || task == "all" || task == "benchmarks");
    bool doUnit1 = (task == "unit1" || task == "all" || task == "benchmarks");

    std::cout << std::fixed << std::setprecision(6);
    std::cout << "{\n";
    std::cout << "  \"doc1\": {\n"
              << "    \"chars\": " << raw1.size() << ",\n"
              << "    \"cleanedChars\": " << doc.text1.size() << ",\n"
              << "    \"wordsCount\": " << doc.words1.size() << ",\n"
              << "    \"sentencesCount\": " << doc.sentences1.size() << ",\n"
              << "    \"sentences\": ";
    writeJsonStringArray(std::cout, doc.sentences1);
    std::cout << ",\n    \"words\": ";
    writeJsonStringArray(std::cout, doc.words1);
    std::cout << "\n  },\n";

    std::cout << "  \"doc2\": {\n"
              << "    \"chars\": " << raw2.size() << ",\n"
              << "    \"cleanedChars\": " << doc.text2.size() << ",\n"
              << "    \"wordsCount\": " << doc.words2.size() << ",\n"
              << "    \"sentencesCount\": " << doc.sentences2.size() << ",\n"
              << "    \"sentences\": ";
    writeJsonStringArray(std::cout, doc.sentences2);
    std::cout << ",\n    \"words\": ";
    writeJsonStringArray(std::cout, doc.words2);
    std::cout << "\n  }";

    if (doCompare) {
        volatile size_t sink = 0;

        // --- KMP ---
        auto kmpStart = std::chrono::high_resolution_clock::now();
        auto kmpRes = kmpFindMatchingSentences(doc.sentences1, doc.text2);
        auto kmpEnd = std::chrono::high_resolution_clock::now();
        double kmpMs = std::chrono::duration<double>(kmpEnd - kmpStart).count() * 1000.0;

        const int exactReps = 200;
        auto kmpAvgStart = std::chrono::high_resolution_clock::now();
        for (int r = 0; r < exactReps; r++) {
            sink += kmpFindMatchingSentences(doc.sentences1, doc.text2).first.size();
        }
        auto kmpAvgEnd = std::chrono::high_resolution_clock::now();
        double kmpAvgMs = std::chrono::duration<double>(kmpAvgEnd - kmpAvgStart).count() * 1000.0 / exactReps;

        double kmpSim = doc.sentences1.empty()
            ? 0.0
            : (static_cast<double>(kmpRes.first.size()) / doc.sentences1.size() * 100.0);

        std::unordered_set<std::string> kmpMatchedSet(kmpRes.first.begin(), kmpRes.first.end());
        std::vector<int> kmpIdx1, kmpIdx2;
        for (size_t i = 0; i < doc.sentences1.size(); i++) {
            if (kmpMatchedSet.count(doc.sentences1[i])) kmpIdx1.push_back(static_cast<int>(i));
        }
        for (size_t i = 0; i < doc.sentences2.size(); i++) {
            for (const auto &phrase : kmpRes.first) {
                if (!kmpSearch(doc.sentences2[i], phrase).empty() || !kmpSearch(phrase, doc.sentences2[i]).empty()) {
                    if (doc.sentences2[i].size() >= 3) {
                        kmpIdx2.push_back(static_cast<int>(i));
                        break;
                    }
                }
            }
        }

        // --- Rabin-Karp ---
        auto rkStart = std::chrono::high_resolution_clock::now();
        auto rkRes = rabinKarpFindMatchingSentences(doc.sentences1, doc.text2);
        auto rkEnd = std::chrono::high_resolution_clock::now();
        double rkMs = std::chrono::duration<double>(rkEnd - rkStart).count() * 1000.0;

        auto rkAvgStart = std::chrono::high_resolution_clock::now();
        for (int r = 0; r < exactReps; r++) {
            sink += rabinKarpFindMatchingSentences(doc.sentences1, doc.text2).first.size();
        }
        auto rkAvgEnd = std::chrono::high_resolution_clock::now();
        double rkAvgMs = std::chrono::duration<double>(rkAvgEnd - rkAvgStart).count() * 1000.0 / exactReps;

        double rkSim = doc.sentences1.empty()
            ? 0.0
            : (static_cast<double>(rkRes.first.size()) / doc.sentences1.size() * 100.0);

        std::unordered_set<std::string> rkMatchedSet(rkRes.first.begin(), rkRes.first.end());
        std::vector<int> rkIdx1, rkIdx2;
        for (size_t i = 0; i < doc.sentences1.size(); i++) {
            if (rkMatchedSet.count(doc.sentences1[i])) rkIdx1.push_back(static_cast<int>(i));
        }
        for (size_t i = 0; i < doc.sentences2.size(); i++) {
            for (const auto &phrase : rkRes.first) {
                if (!rabinKarpSearch(doc.sentences2[i], phrase).empty() || !rabinKarpSearch(phrase, doc.sentences2[i]).empty()) {
                    if (doc.sentences2[i].size() >= 3) {
                        rkIdx2.push_back(static_cast<int>(i));
                        break;
                    }
                }
            }
        }

        // --- LCS ---
        auto lcsStart = std::chrono::high_resolution_clock::now();
        LcsResult lcsRes = lcsSimilarity(doc.words1, doc.words2);
        auto lcsEnd = std::chrono::high_resolution_clock::now();
        double lcsMs = std::chrono::duration<double>(lcsEnd - lcsStart).count() * 1000.0;

        int lcsReps = (doc.words1.size() * doc.words2.size() > 250000) ? 5 : 20;
        auto lcsAvgStart = std::chrono::high_resolution_clock::now();
        for (int r = 0; r < lcsReps; r++) {
            sink += std::get<0>(lcsSimilarity(doc.words1, doc.words2));
        }
        auto lcsAvgEnd = std::chrono::high_resolution_clock::now();
        double lcsAvgMs = std::chrono::duration<double>(lcsAvgEnd - lcsAvgStart).count() * 1000.0 / lcsReps;

        int lcsLength = std::get<0>(lcsRes);
        std::vector<std::string> lcsPhrases = std::get<1>(lcsRes);
        double lcsSim = std::get<2>(lcsRes);

        auto dpTable = lcsDP(doc.words1, doc.words2);
        auto backtracked = backtrackLCS(dpTable, doc.words1, doc.words2);
        std::vector<int> lcsWordIdx1, lcsWordIdx2;
        lcsWordIdx1.reserve(backtracked.size());
        lcsWordIdx2.reserve(backtracked.size());
        for (const auto &t : backtracked) {
            lcsWordIdx1.push_back(std::get<1>(t));
            lcsWordIdx2.push_back(std::get<2>(t));
        }
        (void)sink;

        std::cout << ",\n  \"kmp\": {\n"
                  << "    \"algorithm\": \"KMP\",\n"
                  << "    \"matchedCount\": " << kmpRes.first.size() << ",\n"
                  << "    \"totalSentences\": " << doc.sentences1.size() << ",\n"
                  << "    \"similarity\": " << kmpSim << ",\n"
                  << "    \"charsCompared\": " << kmpRes.second << ",\n"
                  << "    \"executionMs\": " << kmpMs << ",\n"
                  << "    \"avgExecutionMs\": " << kmpAvgMs << ",\n"
                  << "    \"matchedPhrases\": ";
        writeJsonStringArray(std::cout, kmpRes.first);
        std::cout << ",\n    \"matchedSentenceIndicesDoc1\": ";
        writeJsonIntArray(std::cout, kmpIdx1);
        std::cout << ",\n    \"matchedSentenceIndicesDoc2\": ";
        writeJsonIntArray(std::cout, kmpIdx2);
        std::cout << "\n  }";

        std::cout << ",\n  \"rabinKarp\": {\n"
                  << "    \"algorithm\": \"Rabin-Karp\",\n"
                  << "    \"matchedCount\": " << rkRes.first.size() << ",\n"
                  << "    \"totalSentences\": " << doc.sentences1.size() << ",\n"
                  << "    \"similarity\": " << rkSim << ",\n"
                  << "    \"charsCompared\": " << rkRes.second << ",\n"
                  << "    \"executionMs\": " << rkMs << ",\n"
                  << "    \"avgExecutionMs\": " << rkAvgMs << ",\n"
                  << "    \"matchedPhrases\": ";
        writeJsonStringArray(std::cout, rkRes.first);
        std::cout << ",\n    \"matchedSentenceIndicesDoc1\": ";
        writeJsonIntArray(std::cout, rkIdx1);
        std::cout << ",\n    \"matchedSentenceIndicesDoc2\": ";
        writeJsonIntArray(std::cout, rkIdx2);
        std::cout << "\n  }";

        std::cout << ",\n  \"lcs\": {\n"
                  << "    \"algorithm\": \"LCS (Dynamic Programming)\",\n"
                  << "    \"lcsLength\": " << lcsLength << ",\n"
                  << "    \"matchedCount\": " << lcsPhrases.size() << ",\n"
                  << "    \"similarity\": " << lcsSim << ",\n"
                  << "    \"charsCompared\": " << doc.totalChars << ",\n"
                  << "    \"executionMs\": " << lcsMs << ",\n"
                  << "    \"avgExecutionMs\": " << lcsAvgMs << ",\n"
                  << "    \"matchedPhrases\": ";
        writeJsonStringArray(std::cout, lcsPhrases);
        std::cout << ",\n    \"matchedWordIndicesDoc1\": ";
        writeJsonIntArray(std::cout, lcsWordIdx1);
        std::cout << ",\n    \"matchedWordIndicesDoc2\": ";
        writeJsonIntArray(std::cout, lcsWordIdx2);
        std::cout << "\n  }";
    }

    if (doUnit3) {
        const int sizes[] = {6, 8, 10, 12, 14};
        bool allSame = true;
        std::cout << ",\n  \"unit3\": {\n    \"rows\": [\n";
        for (size_t idx = 0; idx < 5; idx++) {
            int k = sizes[idx];
            int n = std::min<int>(k, static_cast<int>(doc.words1.size()));
            int m = std::min<int>(k, static_cast<int>(doc.words2.size()));
            std::vector<std::string> a(doc.words1.begin(), doc.words1.begin() + n);
            std::vector<std::string> b(doc.words2.begin(), doc.words2.begin() + m);

            long long recCalls = 0;
            auto t0 = std::chrono::high_resolution_clock::now();
            int r1 = lcsRecursive(a, b, n, m, recCalls);
            auto t1 = std::chrono::high_resolution_clock::now();

            long long memoCalls = 0;
            std::vector<std::vector<int>> memo(n + 1, std::vector<int>(m + 1, -1));
            int r2 = lcsMemo(a, b, n, m, memo, memoCalls);
            auto t2 = std::chrono::high_resolution_clock::now();

            auto dp = lcsDP(a, b);
            int r3 = dp[n][m];
            auto t3 = std::chrono::high_resolution_clock::now();

            if (r1 != r2 || r2 != r3) allSame = false;
            double recMs = std::chrono::duration<double>(t1 - t0).count() * 1000.0;
            double memoMs = std::chrono::duration<double>(t2 - t1).count() * 1000.0;
            double dpMs = std::chrono::duration<double>(t3 - t2).count() * 1000.0;

            if (idx > 0) std::cout << ",\n";
            std::cout << "      {\"words\":" << k
                      << ",\"words1\":" << n
                      << ",\"words2\":" << m
                      << ",\"lcsLength\":" << r3
                      << ",\"recursionCalls\":" << recCalls
                      << ",\"recursionMs\":" << recMs
                      << ",\"memoSubproblems\":" << memoCalls
                      << ",\"memoMs\":" << memoMs
                      << ",\"dpCells\":" << (n * m)
                      << ",\"dpMs\":" << dpMs << "}";
        }
        std::cout << "\n    ],\n    \"allSame\": " << (allSame ? "true" : "false") << "\n  }";
    }

    if (doUnit1) {
        const std::string pattern = doc.sentences1[0];
        const int scales[] = {1, 2, 4, 8, 16};
        const int R = 500;
        volatile size_t sink = 0;
        double tk[5], tr[5], tl[5];

        // Cap base word count for scaling benchmark so 16x stays fast and memory-safe
        size_t maxBaseWords = 250;
        std::vector<std::string> baseW1(doc.words1.begin(), doc.words1.begin() + std::min(doc.words1.size(), maxBaseWords));
        std::vector<std::string> baseW2(doc.words2.begin(), doc.words2.begin() + std::min(doc.words2.size(), maxBaseWords));

        {
            std::string warm = repeatText(doc.text2, 4);
            for (int i = 0; i < 3000; i++) {
                sink += kmpSearch(warm, pattern).size();
                sink += rabinKarpSearch(warm, pattern).size();
            }
        }

        std::cout << ",\n  \"unit1\": {\n    \"rows\": [\n";
        for (int idx = 0; idx < 5; idx++) {
            int sc = scales[idx];
            std::string text = repeatText(doc.text2, sc);
            std::vector<std::string> w1, w2;
            w1.reserve(baseW1.size() * sc);
            w2.reserve(baseW2.size() * sc);
            for (int i = 0; i < sc; i++) {
                w1.insert(w1.end(), baseW1.begin(), baseW1.end());
                w2.insert(w2.end(), baseW2.begin(), baseW2.end());
            }

            auto a0 = std::chrono::high_resolution_clock::now();
            for (int i = 0; i < R; i++) sink += kmpSearch(text, pattern).size();
            auto a1 = std::chrono::high_resolution_clock::now();
            for (int i = 0; i < R; i++) sink += rabinKarpSearch(text, pattern).size();
            auto a2 = std::chrono::high_resolution_clock::now();
            int reps = std::max(1, 64 / (sc * sc));
            for (int i = 0; i < reps; i++) sink += lcsDP(w1, w2).size();
            auto a3 = std::chrono::high_resolution_clock::now();

            tk[idx] = std::chrono::duration<double>(a1 - a0).count() * 1000.0 / R;
            tr[idx] = std::chrono::duration<double>(a2 - a1).count() * 1000.0 / R;
            tl[idx] = std::chrono::duration<double>(a3 - a2).count() * 1000.0 / reps;

            if (idx > 0) std::cout << ",\n";
            std::cout << "      {\"scale\":" << sc
                      << ",\"textChars\":" << text.size()
                      << ",\"words\":" << w1.size()
                      << ",\"kmpMs\":" << tk[idx]
                      << ",\"rabinKarpMs\":" << tr[idx]
                      << ",\"lcsMs\":" << tl[idx] << "}";
        }
        (void)sink;

        double gk = 0, gr = 0, gl = 0;
        for (int i = 1; i < 5; i++) {
            gk += (tk[i - 1] > 0) ? (tk[i] / tk[i - 1]) : 0.0;
            gr += (tr[i - 1] > 0) ? (tr[i] / tr[i - 1]) : 0.0;
            gl += (tl[i - 1] > 0) ? (tl[i] / tl[i - 1]) : 0.0;
        }
        std::cout << "\n    ],\n    \"avgGrowth\": {"
                  << "\"kmp\":" << (gk / 4.0)
                  << ",\"rabinKarp\":" << (gr / 4.0)
                  << ",\"lcs\":" << (gl / 4.0) << "}\n  }";
    }

    std::cout << "\n}\n";
    return 0;
}

int main(int argc, char *argv[]) {
    if (argc >= 4 && std::string(argv[1]) == "--json") {
        std::string task = (argc >= 5) ? argv[4] : "all";
        return runJsonMode(argv[2], argv[3], task);
    }
    std::cout << "==================================================\n";
    std::cout << " PLAGIARISM DETECTION USING STRING ALGORITHMS\n";
    std::cout << " (DAA Mini Project - C++)\n";
    std::cout << "==================================================\n";

    std::string file1, file2;
    std::cout << "Enter file 1 (e.g. assignment1.txt): ";
    std::getline(std::cin, file1);
    file1 = trim(file1);
    std::cout << "Enter file 2 (e.g. assignment2.txt): ";
    std::getline(std::cin, file2);
    file2 = trim(file2);

    Document doc;
    try {
        doc = loadDocuments(file1, file2);
    } catch (const std::exception &e) {
        std::cerr << "\nError: " << e.what() << std::endl;
        return 1;
    }

    if (doc.sentences1.empty()) {
        std::cerr << "\nDocument 1 has no detectable sentences. Check the file content.\n";
        return 1;
    }

    std::cout << "\nChoose algorithm:\n";
    std::cout << "1. KMP\n";
    std::cout << "2. Rabin-Karp\n";
    std::cout << "3. LCS (Dynamic Programming)\n";
    std::cout << "4. Compare all three\n";
    std::cout << "5. Syllabus analysis: Recursion vs Memoization vs DP (Unit-III)\n";
    std::cout << "6. Syllabus analysis: Time growth when input doubles (Unit-I)\n";
    std::cout << "Enter choice (1-6): ";

    std::string choice;
    std::getline(std::cin, choice);
    choice = trim(choice);

    if (choice == "1") {
        runKMP(doc);
    } else if (choice == "2") {
        runRabinKarp(doc);
    } else if (choice == "3") {
        runLCS(doc);
    } else if (choice == "4") {
        compareAll(doc);
    } else if (choice == "5") {
        runSyllabusAnalysis(doc);
    } else if (choice == "6") {
        runTimingAnalysis(doc);
    } else {
        std::cerr << "Invalid choice. Please run the program again and enter 1-6.\n";
        return 1;
    }

    return 0;
}
