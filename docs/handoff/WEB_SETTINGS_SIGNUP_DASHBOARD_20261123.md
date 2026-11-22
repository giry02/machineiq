# WEB 설정·탈퇴 확인·가입·범례 정리

2026-11-23 사용자 첨부6개와 개발 진행 전달 요청을 기준으로 기존 WEB 원형을 최소 수정했다. AWS/개발 Vue와 모바일은 별도 대화가 담당하며 이 작업에서 수정·배포하지 않았다.

## 요청별 결과

|요청|원형 확인 및 WEB 적용|
|---|---|
|설정의 연락처/정보수정이 GitHub와 다름|기존 내계정 aae 모달과 진입을 유지. 언어·연락처2열, 이메일전체열. 연락처입력40px/14px, 저장·취소40px/13px·4px라운드가 기준이다. 첨부의 브라우저 기본회색 ‘내 정보 수정’ 버튼은 원형에 없으므로 추가하지 않았다. 실제개발 native의 API편집가능범위와 프로토타입 편집표현은 구분한다.|
|추가 알림 설정 묶음 삭제|현행 canonical/public에는 해당3종 재알림·그 안 마케팅동의/기기안내가 원래 없다. 기존 고객용SMS6개·Email리포트1개와 미노출 PUSH 등 저장값 보존코드는 유지했다. 가입의 선택마케팅/필수법정동의도 삭제하지 않았다.|
|고객사 전체/직원 탈퇴 양식 CSS|기존 내계정 안에 확인용영역을 추가하고 aae-control/check/button/danger/actions/alert를 재사용. 고객대표COMPANY, 고객/딜러직원ACCOUNT, 딜러대표/내부는 미표시. 비밀번호+범위동의 전 비활성, Enter의 기존저장 제출방지, 취소/닫기/재열기/확인 시 민감입력초기화. 실제요청·계정변경·로그아웃·이동·API는 없다. 확인 뒤 미전송/미처리를 명시한다. 긴 외국어 버튼만 해당영역 안에서 줄바꿈/높이확장하고 일반 한글버튼과 기존모달 스타일은 유지했다.|
|좁은화면 가동/유휴 범례2줄|메인2탭의 차량가동 범례만 컨테이너1400px이하에서 점·항목·수치를 같은행에 둠. 가동1행+유휴1행이며 연결범례·카드/도넛크기·넓은화면은 유지.|
|그룹별 비교 빈 게이지|계산JS·관측값은 변경하지 않았다. 아래 원형/실개발 집계기준을 구분하여 기록. 확인불가 값을 더미0/성공값으로 채우지 않았다.|
|가입 국가·전화 정책|최신 사용자 확정에 따라 WEB은 다른나라가입이필요하므로 기존국가select8개·국가별접두어·전화검증·국가/전화2열을 유지한다. 전화는 원래계정정보카드안에있으며 별도빈카드가없다. 국가UI삭제/KRhidden고정은모바일전용이며WEB에적용하지않았다. 기존NICE/PASS/딜러필터/전송계약유지.|

## 파일·ID·실행 경로

- 기존 MHMIQ-AUTH-001, MHMIQ-ACC-001/P01, MHMIQ-DASH-001 및 메인채택2탭 MHMIQ-DASH-007-T01/T02를 유지한다. 새 확인영역은 기존 내계정 내부섹션이며 독립페이지/팝업을 만들지 않았다.
- `registration/web-registration-tobe-v3.html`: 기존국가/전화2열·국가선택과계정정보배치를유지하고관련캐시참조만갱신했다. `_shared/auth-account-enhancements.js`의 initRegistration/populateDealers/countrychange는원형그대로다. initAccount/serialise에만 신규확인영역 제외조건1개를 추가하여 저장dirty/payload와 분리했다.
- `_shared/account-withdrawal-preview.js` 신규 단일확인양식 구현. 실제계정API/저장/이동 없음. 전역/섹션/컨트롤러 가드로중복생성방지. observer는 지속모달의class/aria-hidden2속성만 보고 실제 열림상태가 바뀔때 입력을초기화하며 subtree관찰/폴링/렌더러교체는 하지 않는다.
- `_shared/account-modal-component.js`: 기존 initAccount 이후 확인모듈을1회로드·마운트하고 기존모달open. `My Account/my-account-tobe.html`: 직접진입에도 같은모듈을1회로드. 중첩form없음, 확인입력은name없고 기존가입/계정API에 섞이지 않는다.
- `_shared/auth-account-enhancements.css`: 신규확인영역의 긴다국어버튼에만 줄바꿈/유연높이·actions wrap5줄. 기존외부규칙은 그대로다. `_shared/dashboard-two-tab.css`: 차량가동범례에만 좁은컨테이너3열규칙.
- 신규문구9개는 로컬8언어JSON/key-map/review(draft·DB매핑미확인)에 추가하고 단일원본으로 messages-en.js/locales.json을 생성했다. 공개GitHub는 기존한글고정프로필을 유지한다.
- 새자산 및 변경JS/CSS, 동적accountloader/nav의 해시를 의존순서대로갱신. 로컬활성49HTML, 공개현행44HTML의 관련캐시참조만 수정한다. 공개6공통자산+44HTML, 런타임50파일이며 다른 로컬관리자/가입시안/백업/AS-IS를통째복사하지않았다.

## 게이지 기준 및 실제데이터 한계

1. WEB 메인 `dashboard-two-tab.js`의 원형: 연결원형=연결/전체, 가동원형=가동/연결. 연결분모0이면 비율은—. 그룹별실시간3분할막대는 각상태/전체, 기간사용량은 report-series/vehicle-observations의 합계작업/(작업+대기) 비율이다. 차량별퍼센트를 단순평균하지 않는다. 미수집은null/—이며 가동시간합0이면 운영효율분모가없다. 기존JS는그대로다.
2. 첨부5는 WEB의3분할막대가 아니라 고객모바일 원형홈 `home-view.js`의 `.od-meter`이다(읽기만함). 연결차량 중 작업/대기 모두유한한관측만 시간표본에포함한다. 작업·대기합을 유효표본수로 나눈 대당시간을 쓰며 공통척도=max(60분, 비교그룹별대당가동의최댓값). 주황폭=대당작업/공통척도, 회색폭=대당대기/공통척도. 그룹마다100%를채우는구성비가아니다. 가동/작업탭은 정렬·표시시간이 바뀌고 막대값/척도는같다.
3. 실제개발은 API의 metricKnown/total, 평균시간을 사용한다. metricKnown0이면 시간/평균null을유지하며 등록대수로0시간을합성하지않는다. 개발대화의11/23진단은 현재 연결+시간관측가능표본0대여서 평균NULL→폭0이고 CSS/API필드누락 문제가아니라는것이다. 최신지도 TB_GPS_DATA_LAST와Home캐시원천차이는 개발의기존N01에기록한다. 이WEB작업에서 실제API진단·데이터수정을 수행했다고표시하지않는다.

## 국가 정책

WEB은기존8개국선택과명시된국가문맥을유지한다. 접두어/지역/딜러후보와전화6~15자리검증은선택국가에따라원형대로바뀐다. 한국고정hidden은모바일전용정책이므로WEB에새기본국가나countryId/countryCode강제정책을추가하지않았다. 실제서버가입호출/DTO/DB연결은기존개발계약을그대로따르며이번프로토타입확인을실가입성공으로표시하지않는다.

## 검증

- WEB기존검사325/325, 활성49페이지/런타임191파일·생성원본/8언어2129키구조검사통과.
- 가입 canonical KO/EN/AR 및 게시후보KO: 국가select8개/원형2열·국가별prefix·딜러지역/후보·전화검증유지확인. WEB의강제KRhidden없음, 실제가입/쓰기0. 검증은signup-before/country-restored-verification.json이다.
- 탈퇴확인5역할×직접/동적overlay: 대상3역할만1영역, 필수입력/Enter/취소/확인/닫기재열기초기화·dirty분리·localStorage/URL불변·기존알림유지·쓰기요청/JS오류/404/중복0.
- 통합 canonical8언어×1440/390px 총16캡처. 신규버튼텍스트가테두리안에들어가고 가로넘침없음. 비교CSS는1280/1878px 전후카드기하·연결범례같음, 넓은화면변화없음. 미요청영역스타일은원형기준을유지했다.
- 증거: `.tmp/web-settings-signup-20261123/`의 signup-before/country-restored-verification.json, dashboard-legend-proof.json, canonical-final.json, candidate-final.json, source-tests.log, cache-manifest.json 및캡처. 상세탈퇴검증은 `.tmp/account-withdrawal-1123/proof.json`. ZIP은요청하지않아생성하지않았다.

## 확인 주소

- [내 계정/탈퇴 확인](https://giry02.github.io/machineiq/web/My%20Account/my-account-tobe.html?role=customer_owner&lang=ko)
- [회원가입](https://giry02.github.io/machineiq/web/registration/web-registration-tobe-v3.html?lang=ko)
- [메인 대시보드](https://giry02.github.io/machineiq/web/Dashboard/group-dashboard-tobe-v2.html?role=customer_owner&lang=ko)

GitHub 커밋/Pages/공개실화면 결과는 로컬게시영수증 publication.json/public-final.json에추가한다. 실제탈퇴·가입 API·AWS·모바일·Vue·원격FigJam은이번작업에서미반영이다.
