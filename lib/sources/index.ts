import { getonbrd } from "@/lib/sources/getonbrd";
import { greenhouse } from "@/lib/sources/greenhouse";
import type { Source } from "@/lib/types";

export const sources: Source[] = [getonbrd, greenhouse];
