const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu;
const LINK =
  /\b(?:https?:\/\/|www\.)\S+|\b(?:linkedin\.com|github\.com|gitlab\.com|behance\.net|instagram\.com|facebook\.com|twitter\.com|x\.com|t\.me|wa\.me)\/\S*/gi;
const NUMBER_RUN = /\+?\(?\d[\d ()./ ‐-―-]{6,}\d\)?/g;
const DATE = String.raw`(?:(?:0?[1-9]|1[0-2])[./-])?(?:19|20)\d{2}(?:[./-](?:0[1-9]|1[0-2])(?!\d))?`;
const DATES_ONLY = new RegExp(String.raw`^\(?(?:${DATE}[\s()./‐-―-]*)+$`);

function dropPhone(run: string): string {
  const digits = run.replace(/\D/g, "");
  return digits.length >= 8 && !DATES_ONLY.test(run) ? "" : run;
}

export function redactContacts(text: string): string {
  return text.replace(EMAIL, "").replace(LINK, "").replace(NUMBER_RUN, dropPhone);
}
