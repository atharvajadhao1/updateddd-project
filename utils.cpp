#include "utils.h"

#include <fstream>
#include <sstream>
#include <stdexcept>
#include <cctype>

std::string readFile(const std::string &path) {
    std::ifstream file(path);
    if (!file.is_open()) {
        throw std::runtime_error("File not found: " + path);
    }
    std::ostringstream buffer;
    buffer << file.rdbuf();
    return buffer.str();
}

std::string cleanText(const std::string &text) {
    std::string result;
    result.reserve(text.size());

    bool lastWasSpace = false;
    for (unsigned char ch : text) {
        char lower = static_cast<char>(std::tolower(ch));
        if (std::isspace(static_cast<unsigned char>(lower))) {
            if (!lastWasSpace && !result.empty()) {
                result.push_back(' ');
            }
            lastWasSpace = true;
        } else {
            result.push_back(lower);
            lastWasSpace = false;
        }
    }
    // trim trailing space
    while (!result.empty() && result.back() == ' ') {
        result.pop_back();
    }
    // trim leading space
    size_t start = 0;
    while (start < result.size() && result[start] == ' ') {
        start++;
    }
    return result.substr(start);
}

std::vector<std::string> splitSentences(const std::string &text) {
    std::vector<std::string> sentences;
    std::string current;

    for (char ch : text) {
        if (ch == '.' || ch == '!' || ch == '?') {
            std::string cleaned = cleanText(current);
            if (!cleaned.empty()) {
                sentences.push_back(cleaned);
            }
            current.clear();
        } else {
            current.push_back(ch);
        }
    }
    std::string cleaned = cleanText(current);
    if (!cleaned.empty()) {
        sentences.push_back(cleaned);
    }
    return sentences;
}

std::vector<std::string> splitWords(const std::string &text) {
    std::string cleaned = cleanText(text);
    std::vector<std::string> words;
    std::string current;

    for (unsigned char ch : cleaned) {
        if (std::isalnum(ch)) {
            current.push_back(static_cast<char>(ch));
        } else {
            if (!current.empty()) {
                words.push_back(current);
                current.clear();
            }
        }
    }
    if (!current.empty()) {
        words.push_back(current);
    }
    return words;
}

std::string formatMs(double seconds) {
    char buf[64];
    snprintf(buf, sizeof(buf), "%.2f ms", seconds * 1000.0);
    return std::string(buf);
}
