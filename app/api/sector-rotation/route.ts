import {env} from "cloudflare:workers";
import {readSectorRotationR2} from "../../../worker/sector-rotation-r2-public.mjs";

export async function GET(){
  return readSectorRotationR2(env.DB);
}
