/** "Nov/Dec 2023", "2023", "Nov/Dec" or null when the paper is undated. */
export function paperDate(paper: {
  year: number | null;
  session: string | null;
}): string | null {
  return [paper.session, paper.year].filter(Boolean).join(" ") || null;
}
