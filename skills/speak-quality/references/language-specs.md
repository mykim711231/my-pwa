# Speak 시리즈 언어 사양과 TTS 매핑

각 앱의 `Doc/language-spec.md`는 이 표를 기준으로 작성한다. BCP 47은 식별자이고, 대표 표준은 콘텐츠 정책이다.

## 언어별 편성 기준

| 언어 | 앱 | BCP 47 | 대표 표준 | 문자 | 발음 표기 | 방향 |
|---|---|---|---|---|---|---|
| 영어 | `SpeakEnglish` | `en-US` | 미국 영어 | 라틴 | IPA | LTR |
| 중국어 | `SpeakChinese` | `zh-CN` | 본토 보통화 | 한자 | 병음·성조 | LTR |
| 일본어 | `SpeakJapanese` | `ja-JP` | 표준 일본어 | 한자·가나 | 히라가나 읽기 | LTR |
| 베트남어 | `SpeakVietnamese` | `vi-VN` | 하노이 기준 표준 베트남어 | 라틴 + 성조 | 성조·IPA | LTR |
| 스페인어 | `SpeakSpanish` | `es-419` | 중립 라틴아메리카 스페인어 | 라틴 | 강세·IPA | LTR |
| 프랑스어 | `SpeakFrench` | `fr-FR` | 프랑스 표준 프랑스어 | 라틴 | IPA | LTR |
| 독일어 | `SpeakGerman` | `de-DE` | 독일 표준 독일어 | 라틴 | IPA | LTR |
| 러시아어 | `SpeakRussian` | `ru-RU` | 표준 러시아어 | 키릴 | 강세·IPA | LTR |
| 아랍어 | `SpeakArabic` | `ar-SA` | 현대 표준 아랍어(MSA) | 아랍 | 하라카트·로마자 | RTL |
| 인도네시아어 | `SpeakIndonesian` | `id-ID` | 표준 인도네시아어 | 라틴 | IPA | LTR |
| 태국어 | `SpeakThai` | `th-TH` | 방콕 기준 표준 태국어 | 태국 | 로마자·성조 | LTR |

## 장시간 회화용 TTS 매핑

같은 대화를 여러 기기에서 반복해서 들을 때는 검수하고 다운로드한 **A/B MP3**를 우선 후보로 둔다. 기기 TTS는 앱에서 찾은 음성으로 바로 듣거나 MP3가 빠진 경우 사용한다. 아래 A/B ID는 사전 합성 서비스의 후보이고, 기기에서 고르는 값은 현재 브라우저가 반환한 `voiceURI`다. A/B는 기본적으로 여성·남성 한 쌍을 쓰되 교재의 화자 설정을 우선한다. [Microsoft 음성 카탈로그](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=text-to-speech) · [Web Speech API](https://webaudio.github.io/web-speech-api/#tts-section)

| 언어 | 네 기기 공통 선택 로케일 | A · 사전 합성 후보 | B · 사전 합성 후보 |
|---|---|---|---|
| 영어 | `en-US` | `en-US-AvaNeural` | `en-US-AndrewNeural` |
| 중국어 | `zh-CN` | `zh-CN-XiaoxiaoNeural` | `zh-CN-YunxiNeural` |
| 일본어 | `ja-JP` | `ja-JP-NanamiNeural` | `ja-JP-KeitaNeural` |
| 베트남어 | `vi-VN` | `vi-VN-HoaiMyNeural` | `vi-VN-NamMinhNeural` |
| 스페인어 | `es-419` 우선, 없으면 승인된 대안 `es-MX` | `es-MX-DaliaNeural` | `es-MX-JorgeNeural` |
| 프랑스어 | `fr-FR` | `fr-FR-DeniseNeural` | `fr-FR-HenriNeural` |
| 독일어 | `de-DE` | `de-DE-KatjaNeural` | `de-DE-ConradNeural` |
| 러시아어 | `ru-RU` | `ru-RU-SvetlanaNeural` | `ru-RU-DmitryNeural` |
| 아랍어 | `ar-SA`, MSA 발화 확인 | `ar-SA-ZariyahNeural` | `ar-SA-HamedNeural` |
| 인도네시아어 | `id-ID` | `id-ID-GadisNeural` | `id-ID-ArdiNeural` |
| 태국어 | `th-TH` | `th-TH-PremwadeeNeural` | `th-TH-NiwatNeural` |
| 한국어 뜻 읽기 | `ko-KR` | `ko-KR-SunHiNeural` | — |

### 기기 음성에서 처음 시도할 조합

| 기기 | 장시간 듣기용 우선 선택 | 확인할 점 |
|---|---|---|
| iPhone · Safari·홈 화면 PWA | 손쉬운 사용의 읽기 음성에서 해당 언어·지역 음성을 선택하고, 제공되는 경우 향상된 음성을 내려받는다. | Safari와 설치된 PWA의 앱 음성 목록에서 각각 확인한다. 후보가 한 개면 단일 화자나 A/B MP3를 쓴다. [Apple iPhone 음성 설정](https://support.apple.com/en-ie/guide/iphone/iph96b214f0/ios) · [Apple 향상된 음성](https://support.apple.com/en-us/111798) |
| 삼성 Galaxy · Samsung Internet·Chrome | 일반 관리의 글자 읽기 설정에서 Samsung TTS와 Google 엔진의 같은 로케일 음성을 비교한다. 자연스럽고 끊김 없이 재생되는 쪽의 다운로드 음성을 우선한다. | 엔진마다 언어·음성이 다르다. 엔진을 바꾸면 브라우저와 설치형 PWA에서 다시 선택한다. [Samsung 글자 읽기 설정](https://www.samsung.com/us/support/answer/ANS10003701/) |
| 기타 Android · Chrome | 접근성의 TTS 출력에서 제공되는 Google 또는 제조사 엔진의 해당 언어 음성 데이터를 설치한다. | 엔진의 번호식 음성 이름은 미리 듣기로 비교한다. 다운로드한 음성도 앱에서 비행기 모드로 확인한다. [Google Android TTS 설정](https://support.google.com/accessibility/android/answer/6006983) |
| PC · Windows Edge·Chrome / macOS Safari·Chrome | Windows는 OS 음성 팩, macOS는 손쉬운 사용에서 내려받은 음성을 먼저 확인한다. Windows에서 앱에 노출되면 미국 영어 Jenny/Guy, 일본어 Nanami/Keita, 프랑스어 Denise/Henri를 비교 후보로 쓴다. | Windows 내레이터 목록과 웹 앱의 음성 목록은 따로 확인한다. 원격 음성을 고른 경우 연결 끊김 때 MP3 또는 설치 음성으로 전환되는지 확인한다. [Windows 음성 목록](https://support.microsoft.com/en-au/accessibility/windows/narrator/appendix-a-supported-languages-and-voices) · [macOS 음성 설정](https://support.apple.com/en-mo/guide/mac-help/mchlp2290/mac) |

### Windows 11에서 추가할 언어와 TTS

**설정 → 시간 및 언어 → 언어 및 지역 → 기본 설정 언어 → 언어 추가**에서 아래 이름을 검색한다. Windows와 Microsoft Store 앱을 한국어로 사용하려면 한국어를 기본 설정 언어 맨 위에 두고, 추가하는 언어의 **Windows 표시 언어로 설정** 옵션은 해제한다. 국가 또는 지역은 기존 설정을 유지한다. [Microsoft Windows 언어 설정](https://support.microsoft.com/en-gb/windows/hardware/input-devices/manage-the-language-and-keyboard-input-layout-settings-in-windows)

| 앱 | Windows에서 선택할 언어 | Windows 음성 로케일 |
|---|---|---|
| `SpeakArabic` | 아랍어(사우디아라비아) | `ar-SA` |
| `SpeakChinese` | 중국어 간체(중국) | `zh-CN` |
| `SpeakEnglish` | 영어(미국) | `en-US` |
| `SpeakFrench` | 프랑스어(프랑스) | `fr-FR` |
| `SpeakGerman` | 독일어(독일) | `de-DE` |
| `SpeakIndonesian` | 인도네시아어(인도네시아) | `id-ID` |
| `SpeakJapanese` | 일본어(일본) | `ja-JP` |
| `SpeakRussian` | 러시아어(러시아) | `ru-RU` |
| `SpeakSpanish` | 스페인어(멕시코) | `es-MX` |
| `SpeakThai` | 태국어(태국) | `th-TH` |
| `SpeakVietnamese` | 베트남어(베트남) | `vi-VN` |

- `SpeakSpanish`의 교재 표준은 중립 라틴아메리카 스페인어(`es-419`)다. Windows에서 이 앱의 원문 음성을 설치할 때는 멕시코 음성(`es-MX`)을 사용한다. 한국어 뜻 듣기를 사용할 때는 한국어(`ko-KR`) 음성을 별도로 확인한다. [Microsoft Windows 지원 음성 목록](https://support.microsoft.com/ko-kr/accessibility/windows/narrator/appendix-a-supported-languages-and-voices)
- 언어를 추가할 때 **텍스트 음성 변환** 옵션이 표시되면 함께 설치한다. 이미 추가한 언어의 TTS 설치 상태는 **설정 → 시간 및 언어 → 음성 → 음성 관리**에서 확인하고, 필요한 음성은 **음성 추가**로 내려받는다. [Microsoft TTS 설치 안내](https://support.microsoft.com/ko-kr/accessibility/windows/narrator/appendix-a-supported-languages-and-voices)
- 설치 뒤 Edge 또는 Chrome과 설치형 PWA를 다시 열고 **Speak 앱 → 설정 → 원문 음성 → 미리 듣기**에서 실제 음성을 확인한다. 같은 언어의 음성이 하나만 표시되면 단일 화자 모드나 사전 합성 A/B 음원을 사용한다.

### 선택과 청취 검증

1. 앱에서 `speechSynthesis.getVoices()`를 확인하고 `voiceschanged`로 목록을 갱신한다. 사용자 선택은 `voiceURI`로 저장하고, 다시 열었을 때 로케일과 가용성을 확인한다. 해당 로케일의 선택 음성 → 확인된 기기 음성 → 승인된 지역 대안 순으로 후보를 찾는다. A/B 분리용 음성이 하나뿐이면 단일 화자나 A/B MP3를 제안한다. 대상 언어 음성이 없으면 음원 사용 또는 음성 설치를 안내한다. [Web Speech API 음성 조회 규칙](https://webaudio.github.io/web-speech-api/#dom-speechsynthesis-getvoices)
2. 처음 비교할 때는 피치를 기본값에 두고, 따라 말하기는 **0.85~0.95배**, 자연스러운 연속 듣기는 **0.95~1.0배**에서 시작한다. 이 값은 비교용 시작점이며 기기마다 같은 배속에서도 실제 발화 속도가 다를 수 있다. 일상·직장 대사로 샘플을 맞추고 A/B 음량과 말끝이 장면마다 튀는지 확인한다.
3. `10분 데일리` 1회와 `편하게 듣기` 20~30분을 각각 재생한다. 강세·성조·호칭, A/B 구분, 피로감, 문장 누락·겹침·긴 무음을 기록한다. 한국어 뜻 읽기를 켠 경우 원어와 한국어의 음량 차이도 비교한다.
4. Wi-Fi에서 재생한 뒤 비행기 모드로 바꿔 저장 MP3와 기기 음성을 각각 확인한다. 화면 숨김·잠금에서 정지하고 복귀 후 사용자가 이어 듣기를 시작할 때 같은 항목에서 재개되는지도 본다. 기기·OS·브라우저·음성 이름·로케일·`localService`·재생 결과를 기록한다. 기기별 결과는 실제 청취를 마친 범위에서만 확정한다. [Speak A/B 재생·폴백 기준](tts-ab.md)

## 베트남어

- 로케일: `vi-VN`
- 표준: 하노이 기준
- 발음: 성조 6개, 성조 부호 유지
- 단어장 읽기: `ipa` 또는 `romanization`
- 검색: 성조 부호 정규화
- 위험: 지역 발음 차이, 성조 부호 누락, 폰트 조합

## 스페인어

- 로케일: `es-419` (중립 라틴아메리카)
- 대안: 유럽 중심이면 `es-ES`
- 발음: 강세·IPA
- 단어장 읽기: `ipa` 또는 `stress`
- 검색: 악센트 정규화
- 유럽 표준 교재의 사전 합성 후보는 `es-ES-ElviraNeural` / `es-ES-AlvaroNeural`이다.
- 위험: 지역 어휘·존칭(`tú`/`usted`/`vos`), `es-419`와 `es-ES` 혼용

## 프랑스어

- 로케일: `fr-FR`
- 발음: IPA
- 위험: 연음, 비모음, 묵음, 철자-발음 불일치

## 독일어

- 로케일: `de-DE`
- 발음: IPA
- 위험: 복합어, 격, 움라우트, 장단음

## 러시아어

- 로케일: `ru-RU`
- 발음: 강세·IPA
- 단어장 읽기: `stress` 또는 `ipa`
- 위험: 강세 위치, 격변화, 키릴 입력

## 아랍어

- 로케일: `ar-SA`
- 표준: MSA(현대 표준 아랍어)
- 방향: RTL
- 발음: 하라카트·로마자
- 단어장 읽기: `arabic-harakat` 또는 `romanization`
- 검색: 하라카트 정규화
- 위험: MSA/방언 혼용, 어형·접사, RTL 레이아웃, 문장부호

## 인도네시아어

- 로케일: `id-ID`
- 발음: IPA
- 위험: 격식/비격식, 지역 표현

## 태국어

- 로케일: `th-TH`
- 표준: 방콕 기준
- 발음: 로마자·성조
- 단어장 읽기: `thai-romanization`
- 분절: 공백 없음 → `Intl.Segmenter` 또는 사전 기반
- 위험: 성조, 단어 분절, 줄바꿈, 검색 토큰화

## 공통 검증

- BCP 47 태그와 `Doc/language-spec.md`의 대표 표준이 일치하는가
- TTS A/B 음성이 실제로 제공되는가
- 발음·강세·성조·하라카트가 화면과 사전에 일치하는가
- RTL 언어의 방향·문장부호·정렬이 맞는가
- 무공백 언어의 단어 분절·검색이 동작하는가
- 지역 변형을 혼용하지 않았는가
