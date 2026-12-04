# R3 최종 연구 검토 인계 — #1910

## 확인된 결과
- #5701: 원자료 단회 읽기 및 3,750점 확보, source ea976ff401785aa0e9e98c5b0d5787fb54b058ee, SHA-256 f5e867faf6c9d636bfb2efc3ca52c015da976348f2f6745b9e4420a42945a86f.
- #5713 / #5717: 완료 결과 재사용 계약 Main 병합 및 실제 운영 갱신 HEALTHY_AFTER_RELEASE.
- #5718: 동일 보호 결과의 후속 평가 실제 PASS, 63개 요인쌍 구조 확인. 결과 SHA-256 dee8ab6d05c01c7eb20ed4288bcb940805070cea56b71fa0fdf80b8a3c6df568. source fce687d8845a61ded5102b5dddf299c469879737. 원자료 재계산, 운영 쓰기, 공개 0.
- 공개 결과는 기술 검사 메타데이터만 포함한다. 산식 추천값이나 상세 분석값 확인으로 간주하지 않는다.

## 남은 단일 작업
기존 인증 로컬 Codex 환경에서 기존 보호 영수증 research-result-5718.json을 읽고, 바이트 SHA-256과 wrapper schema/requestId/sourceSha/status를 확인한다. requestId는 pc-w06-r3-review-20261204-01, status COMPLETED, schema ZGMINI_RESEARCH_PRIVATE_RESULT_V1이다. 이미 저장된 value.reports의 3개 시장별 recommendation/reason과 다음 항목을 내부 검토한다. 재계산 및 운영 설치는 불필요하다.

- 개발/검증 표본수, stress/riskOn 유효 표본수 및 표본 부족 여부
- A~E 구간 평균, 극단 검출률, 분리도, 전체 분포와 편향/MAE/일변화
- 21개 요인 상관계수의 실값 (유한값 개수와 혼동 금지), 상관 중복 및 변동성 trade-off
- 독립 진실값이 아닌 동일 데이터 시간순 proxy 평가라는 한계 및 추천 근거

기존 허용된 비공개 환경에서 시장별 권고안과 근거를 확인한다. 공개 GitHub/Actions에는 보호 점수·분석값 또는 미승인 파생 추천을 게시하지 않는다. 승인된 반환 경로 없이는 현재 공개 산식 A를 유지하며 B~E 중 어느 것이 최적인지 추정하지 않는다. 연구 단계 4/5 유지. 이 문서는 실제 평가 결과를 읽었다거나 최종 선택을 완료했다는 영수증이 아니다.
