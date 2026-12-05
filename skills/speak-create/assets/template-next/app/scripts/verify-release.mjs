#!/usr/bin/env node
/**
 * verify:release — 공개 게이트. 전부 통과해야 공개(배포)할 수 있다. 음성은 만들지 않고 검사만 한다.
 *
 *   node scripts/verify-release.mjs
 *
 * 순서: ① 전문가 검증 기록(Doc/review.json) ② 음성 설정(ttsVoice) ③ 교재 검증 ④ 사전 검증(--strict)
 *       ⑤ 화면·설정 parity(--generated --built) ⑥ 음원 전수(verify-tts: 단어·대화 A/B 모두)
 *       ⑦ 동작 회귀 테스트(vitest: 재생 감시·순서, 루비, 따라 말하기 하이라이트)
 * ①이 통과하기 전에는 ②·⑥을 의미 있게 볼 수 없으므로, 한 단계가 실패해도 나머지를 끝까지 돌려 전체 상태를 보여 준다.
 * 전문가 검증 기록은 공개를 막지 않는다. 미검증이면 화면에 "원어민 및 전문가 미검증"으로 표시한 채 공개한다.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOC, course } from './course-config.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const results = [];
const record = (name, ok, detail) => results.push({ name, ok, detail });
const run = (script, args = []) => {
  const r = spawnSync(process.execPath, [join(here, script), ...args], { encoding: 'utf8' });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
};
const tail = (text, n = 3) => text.split('\n').filter(Boolean).slice(-n).join(' | ');

// ① 전문가 검증 기록
const reviewPath = join(DOC, 'review.json');
if (!existsSync(reviewPath)) {
  record('전문가 검증 기록', true, '기록 없음 — 화면에 원어민 및 전문가 미검증으로 표시');
} else {
  const review = JSON.parse(readFileSync(reviewPath, 'utf8'));
  const missing = ['reviewer', 'date', 'scope'].filter((key) => !String(review[key] ?? '').trim());
  const ok = review.status === 'verified' && missing.length === 0;
  record('전문가 검증 기록', true, ok ? `${review.reviewer} · ${review.date} · ${review.scope}` : `미검증(status=${review.status ?? '없음'}${missing.length ? `, 빈 항목: ${missing.join(', ')}` : ''}) — 화면에 원어민 및 전문가 미검증으로 표시`);
}

// ② 음성 설정
record('음성 설정(ttsVoice)', Boolean(course.ttsVoice), course.ttsVoice ? `A=${course.ttsVoice}, B=${course.ttsVoiceB ?? course.ttsVoice}` : 'course.json에 ttsVoice 없음');

// ③~⑥
for (const [name, script, args] of [
  ['교재 검증', 'verify-content.mjs', []],
  ['사전 검증(strict)', 'verify-dict.mjs', ['--strict']],
  ['parity', 'verify-parity.mjs', ['--generated', '--built']],
  ['음원 전수', 'verify-tts.mjs', ['--all']],
]) {
  const r = run(script, args);
  record(name, r.ok, tail(r.out));
}

// ⑦ 동작 회귀 테스트
const vitest = join(here, '..', 'node_modules', 'vitest', 'vitest.mjs');
if (!existsSync(vitest)) record('동작 회귀 테스트', false, 'node_modules/vitest 없음 — npm ci 실행');
else {
  const r = spawnSync(process.execPath, [vitest, 'run'], { cwd: join(here, '..'), encoding: 'utf8', env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' } });
  record('동작 회귀 테스트', r.status === 0, tail(`${r.stdout ?? ''}${r.stderr ?? ''}`, 4));
}

console.log('verify:release');
for (const { name, ok, detail } of results) console.log(`${ok ? '✔' : '■'} ${name}${detail ? ` — ${detail}` : ''}`);
const failed = results.filter((r) => !r.ok);
console.log(failed.length ? `\n⚠ 공개 불가: ${failed.length}개 항목 미충족` : '\n✔ 공개 가능');
process.exit(failed.length ? 1 : 0);
