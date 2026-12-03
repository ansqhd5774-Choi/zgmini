# 수집 복구

Core PCE는 FRED·BEA의 고정 실패 분류와 HTTP 상태를 PC 진단 입력에 저장한다. 인증정보·URL·공급자 오류 본문은 기록하지 않는다. 네트워크·429·5xx에만 2초 후 1회 재시도하며 정상 원자료·출력은 실패 시 보존한다. BEA PCE 요청은 최대 45초 대기한다.

Alpaca는 2026-12-02 사용자 사용 금지로 신규 호출·수집·재시도·복구·설치·quota 진단에서 제외한다. 2026-10 당시 55그룹 IEX·20시간 성공 캐시·120요청 상한의 보호와 수집 증거는 [과거 예약 계약](ALPACA_SHARED_QUOTA_R1.md) 및 [개정 전 원문](https://github.com/ansqhd5774-Choi/zgmini/blob/7fc88e768b19d86da1c2ba752aa8d4c3085a0ecd/docs/COLLECTION_RECOVERY.md)에 보존한다. 기존 Core 및 다른 활성 공급자의 정상 결과를 변경하지 않는다.

2026-10-11 실응답: FRED 200 정상, BEA 시간 초과 후 재확인 503, Alpaca 55그룹·55요청 저장 검증 성공. BEA 외부 장애는 정상으로 위장하지 않는다.
