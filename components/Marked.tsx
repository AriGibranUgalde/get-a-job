import { highlight } from "@/lib/client/match";

export function Marked({ text, skills }: { text: string; skills: string[] }) {
  return highlight(text, skills).map((part, index) => (part.hit ? <mark key={index}>{part.text}</mark> : part.text));
}
