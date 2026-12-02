// rabin_karp.h
// ------------
// Rabin-Karp string matching algorithm using polynomial rolling hashing.
//
// DAA relevance:
// - Computes a hash of the pattern and of every window of the text.
// - Uses a "rolling hash" so each new window's hash is computed in O(1)
//   from the previous one, instead of recomputing from scratch.
// - Average-case time complexity: O(n + m)
// - Worst-case (many hash collisions): O(n * m) -- this is one of the
//   key points of comparison against KMP, which is always O(n + m).
//
// Application to plagiarism detection:
// - Same sentence-matching idea as KMP, but the substring search is done
//   using hashing instead of prefix-function backtracking.

#ifndef RABIN_KARP_H
#define RABIN_KARP_H

#include <string>
#include <vector>
#include <utility>
#include <cstdint>

// Search for all occurrences of `pattern` inside `text` using the
// Rabin-Karp rolling hash technique.
std::vector<int> rabinKarpSearch(const std::string &text, const std::string &pattern);

// For each sentence in doc1, check (via Rabin-Karp) whether it appears
// as a substring inside doc2's full text.
// Returns: {matchedSentences, totalCharsCompared}
std::pair<std::vector<std::string>, int64_t> rabinKarpFindMatchingSentences(
    const std::vector<std::string> &sentencesDoc1,
    const std::string &textDoc2);

#endif // RABIN_KARP_H
