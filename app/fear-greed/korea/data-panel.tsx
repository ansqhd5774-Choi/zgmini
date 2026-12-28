"use client";
import {KoreanCountryCard} from "../../korea-composite-view";
import KoreaFactorAnalysisR2 from "../korea-factor-analysis-r2";
export default function DataPanel(){
 return <section className="zg-fg-market-panel" aria-label="현재 한국 시장 투자심리">
  <KoreanCountryCard detail/>
  <KoreaFactorAnalysisR2/>
  <p className="zg-fg-pit-notice">과거 점수는 현재 방법론으로 재구성한 이력이며 당시 point-in-time 빈티지는 검증되지 않았습니다. ZGmini 자체 산출 베타 지표입니다.</p>
 </section>;
}
