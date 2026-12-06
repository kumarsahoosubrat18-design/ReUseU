const stopWords = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "can", "for", "from",
  "have", "in", "is", "it", "looking", "me", "my", "need", "of", "on",
  "or", "our", "please", "that", "the", "this", "to", "want", "with", "you",
]);

export function matchingWords(value: string): Set<string> {
  return new Set(
    value.toLocaleLowerCase().normalize("NFKD")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2 && !stopWords.has(word)),
  );
}

export function matchingSearchQuery(value: string, limit = 10): string {
  return [...matchingWords(value)].slice(0, limit).join(" OR ");
}
