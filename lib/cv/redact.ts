const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu;
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b(?:linkedin\.com|github\.com|gitlab\.com|behance\.net|t\.me|wa\.me)\/\S*/gi;
const NUMBER_RUN = /\+?\(?\d[\d ().-]{6,}\d/g;
const DATE_RANGES = /^(?:(?:19|20)\d{2}[ .-]*)+$/;

function dropPhone(run: string): string {
  const digits = run.replace(/\D/g, "");
  return digits.length >= 8 && !DATE_RANGES.test(run) ? "" : run;
}

export function redactContacts(text: string): string {
  return text.replace(EMAIL, "").replace(LINK, "").replace(NUMBER_RUN, dropPhone);
}
