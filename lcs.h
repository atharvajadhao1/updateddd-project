// lcs.h
// -----
// Longest Common Subsequence (LCS) computed via Dynamic Programming,
// applied at the WORD level (not character level) since plagiarism is
// more meaningfully measured on words/phrases than individual characters.
//
// DAA relevance:
// - Classic 2D DP: dp[i][j] = LCS length of words1[0..i-1], words2[0..j-1]
// - Recurrence:
//     dp[i][j] = dp[i-1][j-1] + 1              if words1[i-1]==words2[j-1]
//     dp[i][j] = max(dp[i-1][j], dp[i][j-1])   otherwise
// - Time and space complexity: O(n * m)
//
// Application to plagiarism detection:
// - LCS length shows how much WORD ORDER is shared even with extra or
//   reordered words in between -- catches cases KMP/Rabin-Karp (exact
//   substring matchers) miss.

#ifndef LCS_H
#define LCS_H

#include <string>
#include <vector>
#include <tuple>

using LcsResult = std::tuple<int, std::vector<std::string>, double>;
// tuple contents: lcsLength, matchingPhrases, similarityPercent

std::vector<std::vector<int>> lcsDP(const std::vector<std::string> &words1,
                                     const std::vector<std::string> &words2);

// Backtrack the DP table to recover matched (word, indexInDoc1, indexInDoc2)
// triples, in order.
std::vector<std::tuple<std::string, int, int>> backtrackLCS(
    const std::vector<std::vector<int>> &dp,
    const std::vector<std::string> &words1,
    const std::vector<std::string> &words2);

// Group backtracked matched words into contiguous phrases (runs where
// consecutive words are adjacent in BOTH documents). Only phrases with
// at least minPhraseLen words are reported.
std::vector<std::string> extractPhrases(
    const std::vector<std::tuple<std::string, int, int>> &matched,
    int minPhraseLen = 3);

// Run the full LCS pipeline.
LcsResult lcsSimilarity(const std::vector<std::string> &words1,
                         const std::vector<std::string> &words2);

// --- Unit-III: three ways to compute the same LCS length ---
// 1) Plain recursion (exponential time). `calls` counts every call made.
int lcsRecursive(const std::vector<std::string> &a, const std::vector<std::string> &b,
                 int i, int j, long long &calls);

// 2) Top-down dynamic programming (memoization), O(n*m).
//    `calls` counts the distinct subproblems actually solved.
int lcsMemo(const std::vector<std::string> &a, const std::vector<std::string> &b,
            int i, int j, std::vector<std::vector<int>> &memo, long long &calls);

// 3) Bottom-up dynamic programming is lcsDP() above, O(n*m).

#endif // LCS_H
