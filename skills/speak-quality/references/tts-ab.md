# TTS A/B 기준

## 화자

- 기본: A 여성, B 남성
- 언어·문화에 더 자연스러운 조합이 있으면 `Doc/language-spec.md`에 이유를 기록한다.
- A/B는 음색이 분명히 달라야 한다.
- 10분 이상 들어도 피로하지 않아야 한다.

참조:

| 언어 | A | B |
|---|---|---|
| 중국어 | `zh-CN-XiaoxiaoNeural` | `zh-CN-YunxiNeural` |
| 일본어 | `ja-JP-NanamiNeural` | `ja-JP-KeitaNeural` |
| 영어 | `en-US-AvaNeural` | `en-US-AndrewNeural` |
| 한국어 뜻 읽기 | `ko-KR-SunHiNeural` | — |
| 베트남어 | `vi-VN-HoaiMyNeural` | `vi-VN-NamMinhNeural` |
| 스페인어 | `es-MX-DaliaNeural` | `es-MX-JorgeNeural` |
| 프랑스어 | `fr-FR-DeniseNeural` | `fr-FR-HenriNeural` |
| 독일어 | `de-DE-KatjaNeural` | `de-DE-ConradNeural` |
| 러시아어 | `ru-RU-SvetlanaNeural` | `ru-RU-DmitryNeural` |
| 아랍어 | `ar-SA-ZariyahNeural` | `ar-SA-HamedNeural` |
| 인도네시아어 | `id-ID-GadisNeural` | `id-ID-ArdiNeural` |
| 태국어 | `th-TH-PremwadeeNeural` | `th-TH-NiwatNeural` |

## 수집 범위

A 매니페스트:

- 기본·응용 대화의 모든 발화
- 주요 단어의 표제어와 예문
- 묶음 단어의 표제어와 예문

B 매니페스트:

- 기본·응용 대화의 B 발화만

단어 음성은 A 화자로 생성한다. 핵심 문장·패턴·역할 연습·회화 노트는 수집하지 않는다.

## 텍스트 처리

- 의미 단위 `/`를 제거하거나 공백으로 바꾼다.
- SSML 특수문자를 이스케이프한다.
- 발화·문장 단위로 생성한다.
- 지나치게 긴 한 덩어리로 읽지 않는다.
- 자연스러운 속도와 억양을 사용한다.
- 과장된 감정·부자연스러운 피치를 피한다.

## 파일

- `msedge-tts`, 24kHz/48kbps mono MP3
- 텍스트 + 음성 리비전 해시 파일명
- 기존 파일이 유효하면 재사용
- 빈 파일·0바이트·잘린 파일 금지
- 매니페스트는 텍스트 → 파일 매핑
- 매니페스트는 원자적으로 저장

## 캐시

- TTS를 precache하지 않는다.
- `tts/*.mp3`는 `CacheFirst` 런타임 캐시(재생용 소량 LRU, 작은 maxEntries).
- 녹음 음원 대량 다운로드는 Cache Storage가 아니라 IndexedDB에 저장한다. Cache Storage에 수천 엔트리가 쌓이면 iOS 부팅이 느려져 흰 화면이 생긴다.
- 오프라인에서 한 번 재생한 음성이 다시 재생되는지 확인한다.

## 음성 설정

- 기기 음성과 녹음 음성을 구분한다.
- A/B 화자별 기기 음성을 각각 선택할 수 있다.
- 분리·단일 토글을 제공하고, 단일이면 B도 A 음성을 쓴다.
- B 음성이 없으면 A 음성으로 폴백한다.
- 화자 성별 라벨을 표시한다.
- 녹음 음성 모드에서도 A/B 분리 설정을 유지한다.
- iPhone은 언어당 기본 음성 1개만 노출될 수 있다. 이 경우 단일 모드와 기기 음성 폴백을 확인한다.

## 재생 안정화

- A/B 매니페스트를 재생 전에 미리 불러온다.
- 모바일에서는 잠금 해제된 공유 audio 요소를 사용한다.
- B 재생은 B 매니페스트 → A 매니페스트 → 기기 음성 순서로 폴백한다.
- 음원 재생성 시 매니페스트 리비전·해시를 바꿔 캐시를 무효화한다.
- 화면 숨김·잠금 시 현재 음성과 예약된 다음 음성을 함께 취소한다.
- 연속 재생 중 멈춤·중복 재생·빈 음성이 없는지 확인한다.

## 검증

- 모든 대상 텍스트에 매니페스트와 파일이 있는가
- B 매니페스트에 B 발화만 있는가
- A/B 파일명 충돌이 없는가
- 원문과 오디오 텍스트가 일치하는가
- 빈 파일이 없는가
- 10분 데일리·편하게 듣기에서 끊김이 없는가
- 오프라인에서 재생되는가
- 앱 업데이트 후 새 음원이 반영되는가

명령:

```text
node scripts/check-tts-coverage.mjs --root <app>
```
