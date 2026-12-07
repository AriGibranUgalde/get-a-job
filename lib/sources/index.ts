import { getonbrd } from "@/lib/sources/getonbrd";
import { greenhouse } from "@/lib/sources/greenhouse";
import { himalayas } from "@/lib/sources/himalayas";
import { jobicy } from "@/lib/sources/jobicy";
import type { Source } from "@/lib/types";

export const sources: Source[] = [getonbrd, greenhouse, himalayas, jobicy];
