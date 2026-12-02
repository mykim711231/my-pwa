# 신규 언어 파일럿 기준

8개 언어를 한 번에 만들지 않는다. 서로 다른 위험을 드러내는 3개를 먼저 1권씩 검증한다.

## 파일럿 순서

1. 스페인어 — 라틴 문자·강세·지역 변형
2. 태국어 — 무공백·성조·단어 분절
3. 아랍어 — RTL·문어체/방언·하라카트

통과 후:

4. 프랑스어
5. 독일어
6. 베트남어
7. 러시아어
8. 인도네시아어

## 언어별 위험

| 언어 | 문자 | 발음 표기 | 주요 위험 | TTS 후보 |
|---|---|---|---|---|
| 베트남어 | 라틴 + 성조 | 성조·IPA | 성조 부호·지역 발음·폰트 | `vi-VN-HoaiMyNeural` / `vi-VN-NamMinhNeural` |
| 스페인어 | 라틴 | 강세·IPA | 중립 라틴아메리카(`es-419`) 기준 | `es-MX-DaliaNeural` / `es-MX-JorgeNeural` |
| 프랑스어 | 라틴 | IPA | 연음·비모음·묵음 | `fr-FR-DeniseNeural` / `fr-FR-HenriNeural` |
| 독일어 | 라틴 | IPA | 복합어·격·움라우트 | `de-DE-KatjaNeural` / `de-DE-ConradNeural` |
| 러시아어 | 키릴 | 강세·IPA | 강세·격변화·문자 입력 | `ru-RU-SvetlanaNeural` / `ru-RU-DmitryNeural` |
| 아랍어 | 아랍 문자 | 하라카트·로마자 | RTL·MSA/방언·어형 | `ar-SA-ZariyahNeural` / `ar-SA-HamedNeural` |
| 인도네시아어 | 라틴 | IPA | 격식/비격식·지역 표현 | `id-ID-GadisNeural` / `id-ID-ArdiNeural` |
| 태국어 | 태국 문자 | 로마자·성조 | 무공백·성조·분절 | `th-TH-PremwadeeNeural` / `th-TH-NiwatNeural` |

## 파일럿 체크

- 1권 20과만 만든다.
- A/B 음성 존재와 성별을 실제 `msedge-tts`로 확인한다.
- 원문·발음·한국어가 모든 발화에 있는지 확인한다.
- 사전 표제어·읽기·뜻·출처·음성이 있는지 확인한다.
- 검색이 성조·악센트·하라카트를 정규화하는지 확인한다.
- RTL 언어는 화면 방향·문장부호·정렬을 확인한다.
- 무공백 언어는 단어 클릭·사전 조회·검색 분절을 확인한다.
- 원어민 또는 역할 기반 검토 결과를 남긴다.
- `speak-quality` Gate 0~8을 모두 통과한다.
