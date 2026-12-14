const HEADINGS = [
  /Requirements|REQUIREMENTS|Requisitos|REQUISITOS|Qualifications|QUALIFICATIONS|Required Skills|What [Ww]e(?:['’]re| [Aa]re) [Ll]ooking [Ff]or/,
  /Responsibilities|RESPONSIBILITIES|Responsabilidades|RESPONSABILIDADES|What [Yy]ou(?:['’]ll| [Ww]ill) [Dd]o/,
];

export function excerpt(description: string): string {
  const start = HEADINGS.map((heading) => description.search(heading)).find((index) => index >= 0) ?? 0;
  return description.slice(start, start + 600);
}
