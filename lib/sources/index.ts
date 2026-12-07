import { adzuna } from "@/lib/sources/adzuna";
import { getonbrd } from "@/lib/sources/getonbrd";
import { greenhouse } from "@/lib/sources/greenhouse";
import { himalayas } from "@/lib/sources/himalayas";
import { jobicy } from "@/lib/sources/jobicy";
import { jooble } from "@/lib/sources/jooble";
import type { Source } from "@/lib/types";

export const sources: Source[] = [adzuna, jooble, getonbrd, greenhouse, himalayas, jobicy];
