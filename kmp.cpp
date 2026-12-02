#include "kmp.h"

std::vector<int> buildLPS(const std::string &pattern) {
    int m = static_cast<int>(pattern.size());
    std::vector<int> lps(m, 0);
    int length = 0;
    int i = 1;

    while (i < m) {
        if (pattern[i] == pattern[length]) {
            length++;
            lps[i] = length;
            i++;
        } else {
            if (length != 0) {
                length = lps[length - 1];
            } else {
                lps[i] = 0;
                i++;
            }
        }
    }
    return lps;
}

std::vector<int> kmpSearch(const std::string &text, const std::string &pattern) {
    std::vector<int> matches;
    int n = static_cast<int>(text.size());
    int m = static_cast<int>(pattern.size());

    if (m == 0 || m > n) {
        return matches;
    }

    std::vector<int> lps = buildLPS(pattern);
    int i = 0; // index for text
    int j = 0; // index for pattern

    while (i < n) {
        if (text[i] == pattern[j]) {
            i++;
            j++;
            if (j == m) {
                matches.push_back(i - j);
                j = lps[j - 1];
            }
        } else {
            if (j != 0) {
                j = lps[j - 1];
            } else {
                i++;
            }
        }
    }
    return matches;
}

std::pair<std::vector<std::string>, int64_t> kmpFindMatchingSentences(
    const std::vector<std::string> &sentencesDoc1,
    const std::string &textDoc2) {

    std::vector<std::string> matched;
    int64_t charsCompared = 0;

    for (const auto &sentence : sentencesDoc1) {
        if (sentence.size() < 3) continue; // ignore trivially short fragments
        charsCompared += static_cast<int64_t>(textDoc2.size()) + sentence.size();
        auto occurrences = kmpSearch(textDoc2, sentence);
        if (!occurrences.empty()) {
            matched.push_back(sentence);
        }
    }
    return {matched, charsCompared};
}
