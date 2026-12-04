# Speak 시리즈 품질 보고서

## 대상

- 앱:
- 언어:
- 로케일:
- 권·과:
- 참조 앱:

## Gate 결과

| Gate | 결과 | 근거 |
|---|---|---|
| 0 참조 감사 |  |  |
| 1 프로필·언어 사양 |  |  |
| 2 Markdown |  |  |
| 3 사전 |  |  |
| 4 전수 검사·수정 |  |  |
| 5 TTS A/B |  |  |
| 6 기능 재매핑·빌드 |  |  |
| 7 화면 패리티 |  |  |
| 8 기기 검증 |  |  |

## 콘텐츠

- 상황 수:
- 기본 서브 상황:
- 응용 서브 상황:
- 주요 단어:
- 묶음 단어:
- 사전 커버리지:
- 대상 / 검수 완료 원고 수:
- 대상 / 검수 완료 사전 항목 수:
- 분할 파일 수 / 27:
- 수정 후 구조·사전 재검증 결과:
- 미검사·미확인 항목과 다음 확인 방법:
- 역할 기반 검토 범위 / 실제 전문가 검수 범위:
- TTS A/B 커버리지:

## 제외 항목

- [ ] 핵심 문장 없음
- [ ] 문장 구조 없음
- [ ] 발음 포인트 없음
- [ ] 저작 복습 없음
- [ ] 듣고 답하기 없음
- [ ] 회화 노트 없음
- [ ] 학습 소스 선택 없음

## 검증 명령

```text
node scripts/check-markdown-structure.mjs --root <app>
node scripts/check-dictionary-coverage.mjs --root <app>
node scripts/check-tts-coverage.mjs --root <app>
node scripts/check-screen-consumption.mjs --root <app>
node scripts/check-feature-remap.mjs --root <app>
```

## 기기·브라우저

- 콜드 스타트:
- 웜 스타트:
- 오프라인:
- 업데이트:
- iPhone PWA:
- A/B 음성:
- 단어 시트:
- 검색 딥링크:
- 화면 숨김 정지:
- 백업·복원:

## 남은 위험

- 

## 결론

- 품질 보장 여부:
- 미검증 항목:
