#include "lcs.h"

#include <algorithm>

std::vector<std::vector<int>> lcsDP(const std::vector<std::string> &words1,
                                     const std::vector<std::string> &words2) {
    int n = static_cast<int>(words1.size());
    int m = static_cast<int>(words2.size());
    std::vector<std::vector<int>> dp(n + 1, std::vector<int>(m + 1, 0));

    for (int i = 1; i <= n; i++) {
        for (int j = 1; j <= m; j++) {
            if (words1[i - 1] == words2[j - 1]) {
                dp[i][j] = dp[i - 1][j - 1] + 1;
            } else {
                dp[i][j] = std::max(dp[i - 1][j], dp[i][j - 1]);
            }
        }
    }
    return dp;
}

std::vector<std::tuple<std::string, int, int>> backtrackLCS(
    const std::vector<std::vector<int>> &dp,
    const std::vector<std::string> &words1,
    const std::vector<std::string> &words2) {

    std::vector<std::tuple<std::string, int, int>> matched;
    int i = static_cast<int>(words1.size());
    int j = static_cast<int>(words2.size());

    while (i > 0 && j > 0) {
        if (words1[i - 1] == words2[j - 1]) {
            matched.push_back({words1[i - 1], i - 1, j - 1});
            i--;
            j--;
        } else if (dp[i - 1][j] >= dp[i][j - 1]) {
            i--;
        } else {
            j--;
        }
    }

    std::reverse(matched.begin(), matched.end());
    return matched;
}

std::vector<std::string> extractPhrases(
    const std::vector<std::tuple<std::string, int, int>> &matched,
    int minPhraseLen) {

    std::vector<std::string> phrases;
    if (matched.empty()) return phrases;

    std::vector<std::string> currentRun;
    currentRun.push_back(std::get<0>(matched[0]));

    for (size_t k = 1; k < matched.size(); k++) {
        const auto &prev = matched[k - 1];
        const auto &curr = matched[k];
        int iPrev = std::get<1>(prev), jPrev = std::get<2>(prev);
        int iCurr = std::get<1>(curr), jCurr = std::get<2>(curr);

        if (iCurr == iPrev + 1 && jCurr == jPrev + 1) {
            currentRun.push_back(std::get<0>(curr));
        } else {
            if (static_cast<int>(currentRun.size()) >= minPhraseLen) {
                std::string joined;
                for (size_t w = 0; w < currentRun.size(); w++) {
                    if (w > 0) joined += " ";
                    joined += currentRun[w];
                }
                phrases.push_back(joined);
            }
            currentRun.clear();
            currentRun.push_back(std::get<0>(curr));
        }
    }

    if (static_cast<int>(currentRun.size()) >= minPhraseLen) {
        std::string joined;
        for (size_t w = 0; w < currentRun.size(); w++) {
            if (w > 0) joined += " ";
            joined += currentRun[w];
        }
        phrases.push_back(joined);
    }

    return phrases;
}

LcsResult lcsSimilarity(const std::vector<std::string> &words1,
                         const std::vector<std::string> &words2) {
    auto dp = lcsDP(words1, words2);
    int lcsLength = dp[words1.size()][words2.size()];

    auto matched = backtrackLCS(dp, words1, words2);
    auto phrases = extractPhrases(matched);

    size_t totalWords = std::max(words1.size(), words2.size());
    double similarityPercent = (totalWords > 0)
        ? (static_cast<double>(lcsLength) / static_cast<double>(totalWords) * 100.0)
        : 0.0;

    return {lcsLength, phrases, similarityPercent};
}

int lcsRecursive(const std::vector<std::string> &a, const std::vector<std::string> &b,
                 int i, int j, long long &calls) {
    if (i == 0 || j == 0) return 0;
    calls++;
    if (a[i - 1] == b[j - 1]) {
        return 1 + lcsRecursive(a, b, i - 1, j - 1, calls);
    }
    return std::max(lcsRecursive(a, b, i - 1, j, calls),
                    lcsRecursive(a, b, i, j - 1, calls));
}

int lcsMemo(const std::vector<std::string> &a, const std::vector<std::string> &b,
            int i, int j, std::vector<std::vector<int>> &memo, long long &calls) {
    if (i == 0 || j == 0) return 0;
    if (memo[i][j] != -1) return memo[i][j];   // reuse a stored subproblem
    calls++;
    int result;
    if (a[i - 1] == b[j - 1]) {
        result = 1 + lcsMemo(a, b, i - 1, j - 1, memo, calls);
    } else {
        result = std::max(lcsMemo(a, b, i - 1, j, memo, calls),
                          lcsMemo(a, b, i, j - 1, memo, calls));
    }
    memo[i][j] = result;
    return result;
}
