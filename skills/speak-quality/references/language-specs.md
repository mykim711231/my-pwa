# 8개 언어 표준 사양

각 앱의 `Doc/language-spec.md`는 이 표를 기준으로 작성한다. BCP 47은 식별자이고, 대표 표준은 콘텐츠 정책이다.

| 언어 | 앱 | BCP 47 | 대표 표준 | 문자 | 발음 표기 | 방향 |
|---|---|---|---|---|---|---|
| 베트남어 | `SpeakVietnamese` | `vi-VN` | 하노이 기준 표준 베트남어 | 라틴 + 성조 | 성조·IPA | LTR |
| 스페인어 | `SpeakSpanish` | `es-419` | 중립 라틴아메리카 스페인어 | 라틴 | 강세·IPA | LTR |
| 프랑스어 | `SpeakFrench` | `fr-FR` | 프랑스 표준 프랑스어 | 라틴 | IPA | LTR |
| 독일어 | `SpeakGerman` | `de-DE` | 독일 표준 독일어 | 라틴 | IPA | LTR |
| 러시아어 | `SpeakRussian` | `ru-RU` | 표준 러시아어 | 키릴 | 강세·IPA | LTR |
| 아랍어 | `SpeakArabic` | `ar-SA` | 현대 표준 아랍어(MSA) | 아랍 | 하라카트·로마자 | RTL |
| 인도네시아어 | `SpeakIndonesian` | `id-ID` | 표준 인도네시아어 | 라틴 | IPA | LTR |
| 태국어 | `SpeakThai` | `th-TH` | 방콕 기준 표준 태국어 | 태국 | 로마자·성조 | LTR |

## 베트남어

- 로케일: `vi-VN`
- 표준: 하노이 기준
- 발음: 성조 6개, 성조 부호 유지
- 단어장 읽기: `ipa` 또는 `romanization`
- 검색: 성조 부호 정규화
- TTS 후보: `vi-VN-HoaiMyNeural`(A), `vi-VN-NamMinhNeural`(B)
- 위험: 지역 발음 차이, 성조 부호 누락, 폰트 조합

## 스페인어

- 로케일: `es-419` (중립 라틴아메리카)
- 대안: 유럽 중심이면 `es-ES`
- 발음: 강세·IPA
- 단어장 읽기: `ipa` 또는 `stress`
- 검색: 악센트 정규화
- TTS 후보: `es-MX-DaliaNeural`(A), `es-MX-JorgeNeural`(B)
  - 유럽 표준을 쓰면 `es-ES-ElviraNeural` / `es-ES-AlvaroNeural`
- 위험: 지역 어휘·존칭(`tú`/`usted`/`vos`), `es-419`와 `es-ES` 혼용

## 프랑스어

- 로케일: `fr-FR`
- 발음: IPA
- 위험: 연음, 비모음, 묵음, 철자-발음 불일치
- TTS 후보: `fr-FR-DeniseNeural`(A), `fr-FR-HenriNeural`(B)

## 독일어

- 로케일: `de-DE`
- 발음: IPA
- 위험: 복합어, 격, 움라우트, 장단음
- TTS 후보: `de-DE-KatjaNeural`(A), `de-DE-ConradNeural`(B)

## 러시아어

- 로케일: `ru-RU`
- 발음: 강세·IPA
- 단어장 읽기: `stress` 또는 `ipa`
- 위험: 강세 위치, 격변화, 키릴 입력
- TTS 후보: `ru-RU-SvetlanaNeural`(A), `ru-RU-DmitryNeural`(B)

## 아랍어

- 로케일: `ar-SA`
- 표준: MSA(현대 표준 아랍어)
- 방향: RTL
- 발음: 하라카트·로마자
- 단어장 읽기: `arabic-harakat` 또는 `romanization`
- 검색: 하라카트 정규화
- TTS 후보: `ar-SA-ZariyahNeural`(A), `ar-SA-HamedNeural`(B)
- 위험: MSA/방언 혼용, 어형·접사, RTL 레이아웃, 문장부호

## 인도네시아어

- 로케일: `id-ID`
- 발음: IPA
- 위험: 격식/비격식, 지역 표현
- TTS 후보: `id-ID-GadisNeural`(A), `id-ID-ArdiNeural`(B)

## 태국어

- 로케일: `th-TH`
- 표준: 방콕 기준
- 발음: 로마자·성조
- 단어장 읽기: `thai-romanization`
- 분절: 공백 없음 → `Intl.Segmenter` 또는 사전 기반
- TTS 후보: `th-TH-PremwadeeNeural`(A), `th-TH-NiwatNeural`(B)
- 위험: 성조, 단어 분절, 줄바꿈, 검색 토큰화

## 공통 검증

- BCP 47 태그와 `Doc/language-spec.md`의 대표 표준이 일치하는가
- TTS A/B 음성이 실제로 제공되는가
- 발음·강세·성조·하라카트가 화면과 사전에 일치하는가
- RTL 언어의 방향·문장부호·정렬이 맞는가
- 무공백 언어의 단어 분절·검색이 동작하는가
- 지역 변형을 혼용하지 않았는가
