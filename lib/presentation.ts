export function sectionStyle(slug: string): {
  color: string;
  short: string;
  note: string;
} {
  if (/english|verbal|^ge$/.test(slug))
    return {
      color: "ge",
      short: "English",
      note: "Vocabulary, grammar, sentence completion, para jumbles and reading comprehension.",
    };
  if (/reason|logical|^lr$/.test(slug))
    return {
      color: "lr",
      short: "Reasoning",
      note: "Puzzles, series, coding, directions, syllogisms and critical reasoning.",
    };
  if (/quant|math|^qa$/.test(slug))
    return {
      color: "qa",
      short: "Quant & DI",
      note: "Arithmetic, algebra, geometry, number systems and data interpretation.",
    };
  if (/ethic|moral|^em$/.test(slug))
    return {
      color: "em",
      short: "Ethics",
      note: "Integrity, business ethics, moral reasoning and workplace dilemmas.",
    };
  return {
    color: "ge",
    short: slug.replaceAll("-", " "),
    note: "Practice questions and detailed solutions.",
  };
}
export function expectedMark(
  remainingOptions: number,
  correct: number,
  wrong: number,
) {
  return correct / remainingOptions + wrong * (1 - 1 / remainingOptions);
}
export function signed(value: number) {
  return (value > 0 ? "+" : "") + Number(value.toFixed(3));
}
