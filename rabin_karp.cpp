#include "rabin_karp.h"

namespace {
const int64_t BASE = 256;
const int64_t PRIME = 1000000007LL;
}

std::vector<int> rabinKarpSearch(const std::string &text, const std::string &pattern) {
    std::vector<int> matches;
    int n = static_cast<int>(text.size());
    int m = static_cast<int>(pattern.size());

    if (m == 0 || m > n) {
        return matches;
    }

    // highOrder = BASE^(m-1) % PRIME, used to remove the leading digit
    int64_t highOrder = 1;
    for (int i = 0; i < m - 1; i++) {
        highOrder = (highOrder * BASE) % PRIME;
    }

    int64_t patternHash = 0;
    int64_t windowHash = 0;

    for (int i = 0; i < m; i++) {
        patternHash = (BASE * patternHash + static_cast<unsigned char>(pattern[i])) % PRIME;
        windowHash = (BASE * windowHash + static_cast<unsigned char>(text[i])) % PRIME;
    }

    for (int i = 0; i <= n - m; i++) {
        if (patternHash == windowHash) {
            if (text.compare(i, m, pattern) == 0) {
                matches.push_back(i);
            }
        }

        if (i < n - m) {
            // Remove leading char's contribution, then shift in the trailing char.
            // Keep every intermediate value non-negative before applying %,
            // since C++'s % can return negative results for negative operands.
            int64_t leadContribution = (static_cast<unsigned char>(text[i]) * highOrder) % PRIME;
            int64_t temp = (windowHash - leadContribution + PRIME) % PRIME;
            windowHash = (BASE * temp + static_cast<unsigned char>(text[i + m])) % PRIME;
        }
    }

    return matches;
}

std::pair<std::vector<std::string>, int64_t> rabinKarpFindMatchingSentences(
    const std::vector<std::string> &sentencesDoc1,
    const std::string &textDoc2) {

    std::vector<std::string> matched;
    int64_t charsCompared = 0;

    for (const auto &sentence : sentencesDoc1) {
        if (sentence.size() < 3) continue;
        charsCompared += static_cast<int64_t>(textDoc2.size()) + sentence.size();
        auto occurrences = rabinKarpSearch(textDoc2, sentence);
        if (!occurrences.empty()) {
            matched.push_back(sentence);
        }
    }
    return {matched, charsCompared};
}
