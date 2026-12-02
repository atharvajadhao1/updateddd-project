// kmp.h
// -----
// Knuth-Morris-Pratt (KMP) exact string matching algorithm.
//
// DAA relevance:
// - Preprocesses the pattern into a "longest proper prefix which is also
//   a suffix" (LPS) array in O(m).
// - Uses the LPS array to avoid re-checking characters already matched,
//   giving an overall O(n + m) search time (n = text length,
//   m = pattern length) -- no backtracking in the text.
//
// Application to plagiarism detection:
// - For every sentence in Document 1, we search whether that exact
//   sentence (as a substring) occurs anywhere inside Document 2 using
//   KMP. A sentence that is found is counted as a "matching phrase".

#ifndef KMP_H
#define KMP_H

#include <string>
#include <vector>
#include <utility>
#include <cstdint>

// Build the Longest Proper Prefix which is also Suffix (LPS) array.
// Time complexity: O(m)
std::vector<int> buildLPS(const std::string &pattern);

// Search for all occurrences of `pattern` inside `text`.
// Returns a list of starting indices where `pattern` is found.
// Time complexity: O(n + m)
std::vector<int> kmpSearch(const std::string &text, const std::string &pattern);

// For each sentence in doc1, check (via KMP) whether it appears as a
// substring inside doc2's full text.
// Returns: {matchedSentences, totalCharsCompared}
std::pair<std::vector<std::string>, int64_t> kmpFindMatchingSentences(
    const std::vector<std::string> &sentencesDoc1,
    const std::string &textDoc2);

#endif // KMP_H
