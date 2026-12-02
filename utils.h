// utils.h
// -------
// Common helper functions used across all algorithms:
// - reading files
// - cleaning / normalizing text
// - splitting text into sentences and words
// - small formatting helpers

#ifndef UTILS_H
#define UTILS_H

#include <string>
#include <vector>

// Read a text file and return its raw content as a string.
// Throws std::runtime_error if the file cannot be opened.
std::string readFile(const std::string &path);

// Normalize text: lowercase, collapse whitespace/newlines into single
// spaces, and trim leading/trailing whitespace.
std::string cleanText(const std::string &text);

// Split raw text into cleaned sentences using '.', '!', '?' as
// terminators. Empty fragments are discarded.
std::vector<std::string> splitSentences(const std::string &text);

// Split cleaned text into lowercase alphanumeric word tokens.
std::vector<std::string> splitWords(const std::string &text);

// Convert seconds (double) into a formatted millisecond string,
// e.g. "2.41 ms".
std::string formatMs(double seconds);

#endif // UTILS_H
