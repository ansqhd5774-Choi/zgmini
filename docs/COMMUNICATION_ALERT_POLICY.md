# 공급자 통신 이력과 기능 장애 팝업

개별 요청의 404/TIMEOUT/네트워크 오류는 기존 communicationSeen/active/events에 보존한다. 같은 endpoint의 실제 성공 없이 복구로 처리하거나 원장을 지우지 않는다. 개별 요청 실패만으로 사용자 팝업을 생성하지 않는다.

## 팝업의 실제 발생 조건

기존 Writer의 storeLocalApiConnectionHealth가 현재 functional 입력·출력을 저장하고 원격 DB가 아닌 같은 로컬 저장소에서 정확히 재조회한 뒤 기존 summarizeFunctionalProviders 계약을 재사용한다. 완전한 ACTIVE roster의 필수 role에 유효한 FAILED 증거가 있을 때만 새 실패 episode를 알린다. 다른 role이 정상인 PARTIAL 조합에도 실제 FAILED role이 있으면 알린다. UNKNOWN/PARTIAL만 있거나 만료·미검증·과거 audit 증거는 팝업 근거가 아니다.

동일 role의 같은 미복구 episode는 반복 알리지 않는다. 해당 role의 검증된 NORMAL만 알림 상태를 해제한다. 단순 미확인·다른 endpoint 성공은 복구가 아니다. 알림 전달 실패 시 다음 기존 Writer cycle에서 전달만 재시도하며 공급자 재호출·계산 재실행은 하지 않는다. 알림 실패는 기존 게시를 차단하지 않는다.

팝업에는 실패 기능(host/method/role)과 확인 시각을 적는다. 현재 기능 상태는 data-alert-functional-status.txt, 원래 통신 이력은 data-alert-status.txt로 구분한다. 기본 콘솔 모니터와 동일한 기능 증거를 사용한다. 새 서비스·Task·예약·승인 Gate는 추가하지 않는다. 데이터 수집·자동 복구 한도·quota·운영 산식은 변경하지 않는다.

## 관측된 8개 route의 결론

| 요청 | 확인된 내용 | 처리 |
|---|---|---|
| SEC SalesRevenueNet, CY2025 Q2/Q3 및 CY2026 Q2/Q3 | 404 4건. 기존 E1-R4 collector는 여러 매출 tag를 조회하고 사용 가능한 비교쌍을 선택 | 단일 tag 실패를 공급자 전체 실패로 승격하지 않음. 최종 필수 기능의 실제 실패는 별도 증거로 판정 |
| Fed /newsevents/2027-january.htm, 2027-february.htm | 현재/다음 월 일정 수집의 미래 페이지 404. 미게시 가능성이 있으나 개별 페이지의 제공 정책은 단정하지 않음 | 미제공 요청 이력 보존. 최종 일정 기능이 정상인 동안 전체 장애 팝업 없음 |
| Fed /newsevents/2026-april.htm | 과거 월 페이지 404. 그 한 페이지의 미제공이 현재 전체 일정 기능 장애인지는 입증되지 않음 | 미해결 원본 이력 보존. 임의 재조회/복구/삭제 없음 |
| CNN /index/fearandgreed/graphdata | TIMEOUT 이후 같은 route의 실제 성공·복구 관측 | 기존 복구 기록 유지. 과거 생성 팝업의 문자열을 현재 장애로 재사용하지 않음 |

공개 기능 API 14/14·HTTP 22/22 정상은 기능 집계의 증거이며, 위 개별 URL의 모두 복구나 404가 영구적으로 정상이라는 증거는 아니다. 미게시·대체 가능성과 실제 필수 기능 실패를 구분한다.

## 검증과 운영 범위

fixture는 raw transport 기록 보존, 정상 기능 무알림, 필수 role FAILED 알림, 중복 알림 방지, 검증 NORMAL 재무장, 만료/UNKNOWN/과거 audit 무알림, 전달만 재시도, 알림 실패의 게시 격리를 검사한다. 실제 고의 Provider 실패는 만들지 않는다. Main 반영과 불변 Native 운영 적용을 별도로 확인한다. 직접 보호 파일을 수정하지 않고 기존 A preimage/B Native ACTIVATE 경로를 사용한다.
