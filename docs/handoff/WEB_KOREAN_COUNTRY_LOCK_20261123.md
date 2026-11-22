# WEB 가입 한국어 국가 고정

2026-11-23 사용자 확정: WEB 가입은 화면 언어가 한국어일 때 대한민국(KR)을 기본 설정하고 변경하지 못하게 한다. 다른 언어의 기존 국가 선택은 유지한다. 같은 기준을 개발 진행에 전달했다. 모바일 전용 hidden KR 정책을 WEB에 적용하는 변경은 아니다.

## 최종 동작

- 기존 MHMIQ-AUTH-001 및 국가/전화2열·국가8개·전화6~15자리검증·지역/딜러필터·NICE/PASS·앞선내계정/범례작업을 유지한다. 새화면/ID/색상/문구/카드/국가hidden을 추가하지 않는다.
- 실제 표현언어가ko이면 기존국가select의value=KR, disabled=true, aria-disabled=true다. 값은대한민국, 접두어+82, WEB지역KOREA로동기화한다. 다른언어는disabled해제하며현재선택값은유지하고사용자가기존8개국을선택한다.
- EN 등에서 다른국가를선택한뒤KO로바꾸면KR/+82/KOREA로맞추며국가가실제로바뀔때만딜러선택을초기화한다. 이미KR인경우불필요한초기화를하지않는다. KO에서다시외국어로가면잠금만풀며이전외국국가를임의복원하지않는다.
- 초기진입·국가change·제출검사에서한국어정책을다시적용한다. 외국어에서발생한국가필수오류는한국어KR로정상설정될때정리한다. 한국어잠금은화면언어기준이며국적/브라우저지역/IP/URL문자열을추정하지않는다. APP참고모드는isApp가드로제외한다.

## 수정 위치와 생성 호환

- canonical/public `_shared/auth-account-enhancements.js`의initRegistration안 `koreanCountryLocked`, `syncCountryPolicy`, 기존applyCountry/submit/초기화호출만수정한다. 나머지로그인/내계정/알림/실제가입payload는유지한다.
- canonical의실제언어는MIQI18n이동기화한document.documentElement.lang을읽고, 기존miq:languagechange이벤트에서잠금을갱신한다. 새언어owner/observer/폴링을추가하지않았다.
- GitHub는기존한글고정게시프로필이므로document.lang=ko에서KR잠금이다. lang=en같은URL이나작동하지않는표시용selector값을실제번역언어로오인하지않는다. canonical외국어7개는기존처럼국가를선택한다. 추후다국어게시에서도같은원본정책을쓴다.
- 기존 `scripts/web-korean-release.cjs`가named languagechange리스너1줄을제거하는규칙을재사용한다. 공개본에별도의번역런타임을추가하지않았다.
- 변경authJS→동적account컴포넌트→nav의캐시해시및실제소비HTML만갱신했다. 로컬45HTML·공개40HTML/공통JS3개이며전체다른로컬소스를복사하지않는다. 기존공통입력의disabled스타일을그대로사용한다.

## 전송 및 개발 전달

disabled select는네이티브FormData에서제외된다. actual개발에서는기존모델의countryCode=KR을명시적으로전달해누락되지않게하는기준을전달했다. 개발진행은bootstrap/applyCountry/최종register의KR정책과외국어선택유지를로컬검증했다고회신했으며AWS/CodeCommit배포는하지않았다. 현재WEB프로토타입은원래FormData/countryId전송을사용하지않으며register는기존userId/email/name/company/role시연객체그대로다. 이번UI변경을실가입API연결/서버검증완료로표시하지않는다. 이작업에서는실제가입·계정변경·AWS/Vue·모바일수정/배포를하지않았다.

## 검증 및 근거

- 기존WEB325/325, 활성49페이지·런타임191파일및생성원본검사통과.
- canonical8언어: 한국어KR잠금/접두어, 외국어국가선택/접두어·지역/딜러후보·전화검증, EN↔KO전환/필요할때만딜러초기화, change/submit재동기화확인. 실제가입/쓰기요청없음.
- 공개KO프로필확인과기존2열/치수대조. 검증증거는 `.tmp/web-ko-country-20261123/`의source-tests.log 및verification.json/캡처다. 별도ZIP은없다.
- [GitHub 회원가입](https://giry02.github.io/machineiq/web/registration/web-registration-tobe-v3.html?lang=ko), [로컬 회원가입](http://localhost:8795/registration/web-registration-tobe-v3.html?lang=ko).

게시커밋/Pages/공개확인결과는로컬publication.json에추가한다. Figma/FigJam은사용자요청시일괄반영대기다.
