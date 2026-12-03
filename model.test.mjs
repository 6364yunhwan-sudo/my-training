import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fresh, recommend } from './model.mjs';
import { readBackup } from './backup.mjs';

test('초기 루틴의 요일과 세트 수', () => {
  const data = fresh();
  assert.deepEqual(data.routines.map(row => row.day),[5,6,0,1]);
  assert.deepEqual(data.routines.map(routine => routine.rows.reduce((sum,row) => sum + row.sets,0)),[18,12,18,13]);
  assert.ok(data.routines.every(routine => routine.rows.every(row => row.min === null && row.max === null)));
});
function fixture() {
  const data = fresh();
  data.settings.increase = true;
  data.settings.increment = .5;
  const row = {exerciseId:'exercise-0', sourceId:'target', exercise:data.exercises[0], sets:3,min:10,max:12,condition:'기본'};
  const session = {id:'current',routineId:'a',fatigue:4};
  const record = (started,reps,rir = 2,pain = false) => data.sessions.push({
    id:String(started),routineId:'a',started,ended:started+1,fatigue:4,
    rows:[{...row,pain,logs:reps.map(rep => ({weight:10,reps:rep,rir,type:'work'}))}],
  });
  return {data,row,session,record};
}
test('최고 한 세트로 증량하지 않고 전체 작업세트와 RIR을 평가', () => {
  const {data,row,session,record} = fixture();
  record(1,[12,12,11]);
  assert.match(recommend(data,session,row).title,/반복 증가/);
  record(3,[12,12,12],1);
  assert.equal(recommend(data,session,row).target,null);
  record(5,[12,12,12]);
  record(7,[12,12,12]);
  assert.equal(recommend(data,session,row).target,10.5);
});
test('통증·높은 피로·허리 제한·맨몸·동작 조건이 증량보다 우선', () => {
  const {data,row,session,record} = fixture();
  record(1,[12,12,12]);
  record(3,[12,12,12]);
  assert.match(recommend(data,{...session,fatigue:8},row).title,/휴식/);
  assert.match(recommend(data,session,{...row,pain:true}).title,/중단/);
  assert.equal(recommend(data,session,{...row,exercise:{...row.exercise,restricted:true}}).target,null);
  assert.equal(recommend(data,session,{...row,exercise:{...row.exercise,method:'body'}}).target,null);
  assert.match(recommend(data,session,{...row,condition:'밴드'}).title,/기준 기록/);
  record(5,[12,12,12],2,true);
  assert.match(recommend(data,session,row).title,/중단/);
});
test('동일한 작업세트에서 반복 저하가 연속되면 회복 검토', () => {
  const {data,row,session,record} = fixture();
  record(1,[12,12,12]);
  record(3,[12,12,11]);
  record(5,[11,11,11]);
  assert.match(recommend(data,session,row).title,/감소 또는 휴식/);
});
test('정상 JSON 왕복 및 손상된 백업 거부', async () => {
  const source = fresh();
  const decoded = await readBackup(new Blob([JSON.stringify(source)]));
  assert.deepEqual(decoded.routines,source.routines);
  source.routines[0].rows[0].sets = -1;
  await assert.rejects(readBackup(new Blob([JSON.stringify(source)])),/올바른 백업/);
});

test('세트 수만 남긴 기록은 주간 집계에 포함하고 워밍업은 제외', async () => {
  const { weeklyMuscleSets, exerciseGuide } = await import('./guides.mjs');
  const data = fresh();
  const bench = data.routines[0].rows[0];
  const session = { rows:[{ ...bench, plannedSets:1, unloggedSets:2, logs:[{type:'work'},{type:'warmup'}] }] };
  const totals = weeklyMuscleSets(data.routines,[session]);
  assert.equal(totals.find(item => item.muscle === '가슴').actual,3);
  assert.equal(totals.find(item => item.muscle === '가슴').planned,11);
  assert.ok(data.exercises.every(exercise => exerciseGuide(exercise.id)?.links.length));
});

test('세션별 세트 목표와 간편 기록은 증량 판단에 반영', () => {
  const {data,row,session,record} = fixture();
  record(1,[12,12,12]);
  record(3,[12,12,12]);
  assert.equal(recommend(data,session,{...row,plannedSets:0}).title,'오늘은 건너뛰기');
  assert.equal(recommend(data,session,{...row,plannedSets:2}).target,null);
  data.sessions[1].rows[0].unloggedSets = 1;
  assert.equal(recommend(data,session,row).title,'증량 판단 보류');
});
