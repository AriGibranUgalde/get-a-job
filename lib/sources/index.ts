import { adzuna } from "@/lib/sources/adzuna";
import { ashby } from "@/lib/sources/ashby";
import { getonbrd } from "@/lib/sources/getonbrd";
import { greenhouse } from "@/lib/sources/greenhouse";
import { himalayas } from "@/lib/sources/himalayas";
import { jobicy } from "@/lib/sources/jobicy";
import { jooble } from "@/lib/sources/jooble";
import { lever } from "@/lib/sources/lever";
import { teamtailor } from "@/lib/sources/teamtailor";
import { workable } from "@/lib/sources/workable";
import type { Source } from "@/lib/types";

export const sources: Source[] = [adzuna, jooble, getonbrd, greenhouse, lever, ashby, workable, teamtailor, himalayas, jobicy];
