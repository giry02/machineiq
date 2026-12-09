# Fleet 고객·포털 WEB 검토본 충격 일시 제외 — 2026-12-09

- GitHub Pages의 Fleet 고객 대표·직원에게도 기존 포털 내부사용자 방식으로 월별 운영 흐름·기간 운영 실적·그룹 사용량(MHMIQ-DASH-001/T01/T02), 운행이력 메뉴·요약 지표·정렬·펼침(MHMIQ-OPS-001/T01), 리포트 지표·탭·비교 열(MHMIQ-RPT-001/002/003), 차량 상세 요약·그래프(MHMIQ-OPS-002)의 충격 표시와 진입을 일시 중단한다.
- 기존 충격 URL(MHMIQ-OPS-005)은 역할·언어·그룹·기간을 유지해 요약정보로 돌아간다. 비충격 문구, 카드·표 스타일, 화면 ID, 원본 데이터는 유지한다. 딜러·관리자와 요청 외 지도·관심차량 본문의 기준을 변경하지 않는다. 포털의 기존 제외 정책은 그대로 적용한다.
- `web/_shared/common-logic.js`의 `canShowOperationsShock`가 기본 동작을 결정한다. 기존 충격 템플릿을 보존했고, Fleet은 `// fleetCustomerShowsShock = true;`, Portal은 `// portalShowsShock = true;`의 해당 주석으로 각자 복구할 수 있다.
- 회귀 확인: 고객 대표·직원과 포털의 한·영 정책, 딜러·관리자 유지, 역할별 독립 복구. GitHub Pages 검토본 변경이며 개발 AWS·운영·모바일·데이터는 이 변경으로 배포하지 않는다.
