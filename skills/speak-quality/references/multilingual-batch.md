# 다국어 배치 기준

## 확정 이름

| 언어 | 앱·저장소 | 로케일 |
|---|---|---|
| 베트남어 | `SpeakVietnamese` | `vi-VN` |
| 스페인어 | `SpeakSpanish` | `es-419` |
| 프랑스어 | `SpeakFrench` | `fr-FR` |
| 독일어 | `SpeakGerman` | `de-DE` |
| 러시아어 | `SpeakRussian` | `ru-RU` |
| 아랍어 | `SpeakArabic` | `ar-SA` |
| 인도네시아어 | `SpeakIndonesian` | `id-ID` |
| 태국어 | `SpeakThai` | `th-TH` |

## 1차 배치

- 8개 앱 골격
- 각 앱 1권 커리큘럼 20과
- 각 앱 2권 업무 seed 1과
- 실제 seed 콘텐츠: 1권 1과(일상), 2권 1과(업무)
- 나머지 18과는 `준비 중`으로 표시
- 모든 콘텐츠는 `AI 초안 · 원어민 미검증`

## 상태 표시

- 앱 홈 또는 정보 화면에 `AI 초안 · 원어민 미검증` 배너
- `Doc/reports/quality-report.md`에 검증 상태 기록
- `reviewStatus: ai-draft`를 앱 메타데이터에 기록
- 원어민 검수 전에는 “품질 보장”으로 표시하지 않음

## 배치 순서

1. SpeakSpanish
2. SpeakIndonesian
3. SpeakFrench
4. SpeakGerman
5. SpeakVietnamese
6. SpeakRussian
7. SpeakThai
8. SpeakArabic

태국어·아랍어는 RTL·무공백·문자 검증을 위해 마지막에 둔다.

## 공통 seed 주제

- 1권 1과: 카페에서 주문하기
- 2권 1과: 업무 일정 조정하기

## 검증

- 5블록 Markdown 구조
- 사전 커버리지
- TTS A/B 커버리지
- RTL·분절·검색 정규화
- `AI 초안 · 원어민 미검증` 표시
- 빌드·PWA
