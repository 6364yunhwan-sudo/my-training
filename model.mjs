export const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
export const METHODS = { dumbbell: '덤벨', body: '맨몸', band: '밴드', other: '기타' };
const names = [
  ['덤벨 벤치프레스', 'dumbbell'], ['오버핸드 그립 풀업', 'body'],
  ['시티드 덤벨 숄더 프레스', 'dumbbell'], ['체스트 서포티드 덤벨 로우', 'dumbbell'],
  ['라잉 덤벨 레터럴 레이즈', 'dumbbell'], ['덤벨 스컬 크러셔', 'dumbbell'],
  ['불가리안 스플릿 스쿼트 · 기본형', 'body', true], ['덤벨 스플릿 스탠드 RDL', 'dumbbell', true, true],
  ['시시 스쿼트', 'body'], ['덤벨 프리처 컬', 'dumbbell'],
  ['인클라인 덤벨 벤치프레스', 'dumbbell'], ['덤벨 플라이', 'dumbbell'],
  ['뉴트럴 그립 풀업', 'body'], ['딥스', 'body'],
  ['라잉 덤벨 리버스 플라이', 'dumbbell'], ['켈소 슈러그', 'dumbbell'],
  ['노르딕 햄스트링 컬', 'body'], ['리버스 하이퍼', 'body', false, true],
  ['사이드 레터럴 레이즈', 'other'],
];
export const id = () => crypto.randomUUID();
export const dateKey = (date = new Date()) => [date.getFullYear(), date.getMonth() + 1, date.getDate()]
  .map(number => String(number).padStart(2, '0')).join('-');
export const fresh = () => ({
  schema: 1,
  revision: 0,
  exercises: names.map(([name, method, unilateral = false, restricted = false], index) => ({
    id: 'exercise-' + index, name, method, unilateral, restricted, archived: false,
  })),
  routines: [
    ['Day A · 상체', 5, [[0,3],[1,3],[2,3],[3,3],[4,3],[5,3]]],
    ['Day B · 하체', 6, [[6,3],[7,3],[8,3],[9,3]]],
    ['Day C · 상체', 0, [[10,3],[11,2],[12,5],[13,3],[14,3],[15,2]]],
    ['Day D · 하체', 1, [[6,3],[16,3],[17,3],[18,4]]],
  ].map(([name, day, rows], index) => ({
    id: 'routine-' + index, name, day, rows: rows.map(([index, sets]) => ({
      id: id(), exerciseId: 'exercise-' + index, sets, min: null, max: null, weight: null,
    })),
  })),
  sessions: [], activeId: null,
  settings: { theme: 'dark', rest: 120, restSound: true, fatigue: 8, rir: 2, repeats: 2, increase: false, increment: null },
});

export const plannedSets = row => row.plannedSets ?? row.sets;
export const workCount = row => work(row).length + (row.unloggedSets ?? 0);

export function comparable(state, session, row) {
  return state.sessions.filter(item => item.ended && item.id !== session.id && item.routineId === session.routineId)
    .toSorted((a, b) => b.started - a.started)
    .flatMap(item => item.rows.filter(old => old.exerciseId === row.exerciseId &&
      (!session.routineId || old.sourceId === row.sourceId) && old.exercise.method === row.exercise.method &&
      old.exercise.unilateral === row.exercise.unilateral && old.condition === row.condition)
      .map(old => ({ session: item, row: old })))
    .filter(item => workCount(item.row) || item.row.pain || item.session.pain);
}

const work = row => row.logs.filter(set => set.type !== 'warmup');
const uniformLoad = sets => sets.length && sets.every(set => set.weight === sets[0].weight);
const totalReps = sets => sets.reduce((total, set) => total + set.reps, 0);

export function recommend(state, session, row) {
  const history = comparable(state, session, row);
  const latest = history[0];
  const sets = latest ? work(latest.row) : [];
  const evidence = sets.length ? sets.map(set =>
    `${set.weight == null ? '무게 미입력' : set.weight + 'kg'} · ${set.reps}회 · RIR ${set.rir ?? '미입력'}`).join(' / ') : '';
  const result = (title, reason, target = null) => ({ title, reason, evidence, target });
  if (row.pain || session.pain || latest?.row.pain || latest?.session.pain) {
    return result('운동 중단 · 증량 보류', '통증이 있는 동작은 중단하세요. 의료진에게 안내받은 운동 제한을 우선하세요.');
  }
  if (session.fatigue >= state.settings.fatigue) {
    return result('운동량 감소 또는 휴식', `오늘 피로도 ${session.fatigue}/10이 설정 기준에 도달했습니다.`);
  }
  if (plannedSets(row) === 0) return result('오늘은 건너뛰기', '오늘 계획을 0세트로 설정했습니다.');
  if (latest?.row.unloggedSets) {
    return result('증량 판단 보류', '세트 수만 입력한 기록에는 반복 횟수와 여유 반복이 없어 강도 비교에서 제외합니다.');
  }
  if (!sets.length) return result('기준 기록 남기기', '같은 종목과 동작 조건에서 본운동을 먼저 기록해 주세요.');
  if (!row.min || !row.max) return result('목표 범위 미설정', '직전 작업세트는 아래에서 확인할 수 있습니다. 목표 반복 범위를 설정하면 진행 수준을 비교할 수 있습니다.');
  const prior = history.slice(0, 3).map(item => work(item.row));
  const sameEffort = prior.length === 3 && !history.slice(0,3).some(item => item.row.unloggedSets) && prior.every(attempt =>
    attempt.length === plannedSets(row) && uniformLoad(attempt) &&
    attempt[0].weight === sets[0].weight && attempt.every((set, i) => set.rir != null && sets[i].rir === set.rir));
  if (sameEffort && totalReps(prior[0]) < totalReps(prior[1]) && totalReps(prior[1]) < totalReps(prior[2])) {
    return result('운동량 감소 또는 휴식 검토', '같은 기록 조건에서 최근 세 번의 전체 반복 합계가 연속으로 감소했습니다. 회복 상태를 확인하세요.');
  }
  if (sets.length !== plannedSets(row) || sets.some(set => set.rir == null || set.weight == null) || !uniformLoad(sets)) {
    return result('현재 목표 유지 · 근거 부족', '계획된 작업세트 수, 동일한 중량, 세트별 RIR이 모두 갖춰지면 진행을 평가할 수 있습니다.');
  }
  if (sets.some(set => set.reps < row.min || set.rir < state.settings.rir)) {
    return result('현재 강도 유지', '목표 하한에 못 미쳤거나 여유가 적은 작업세트가 있습니다.');
  }
  if (sets.some(set => set.reps < row.max)) {
    return result('같은 강도에서 반복 증가 검토', '여유가 있고 상한에 도달하지 않은 세트의 반복을 한 회씩 늘려볼 수 있습니다.');
  }
  const eligible = history.slice(0, state.settings.repeats);
  const confirmed = eligible.length === state.settings.repeats && eligible.every(item => {
    const attempt = work(item.row);
    return !item.session.pain && !item.row.pain && !item.row.unloggedSets && item.session.fatigue != null &&
      item.session.fatigue < state.settings.fatigue && attempt.length === plannedSets(row) &&
      attempt.every(set => set.weight === sets[0].weight && set.reps >= row.max &&
        set.rir != null && set.rir >= state.settings.rir);
  });
  if (confirmed && session.fatigue != null && row.exercise.method === 'dumbbell' && !row.exercise.restricted &&
    !state.exercises.find(exercise => exercise.id === row.exerciseId)?.restricted &&
    state.settings.increase && state.settings.increment > 0 && sets[0].weight > 0 &&
    state.settings.increment / sets[0].weight <= 0.1) {
    const next = Math.round((sets[0].weight + state.settings.increment) * 1000) / 1000;
    return result('중량 증가 검토 · 추정', '설정 횟수만큼 모든 작업세트에서 상한과 RIR 기준을 충족했습니다. 한 손당 최소 증량 단위를 적용한 제안입니다.', next);
  }
  return result('현재 강도 유지', row.exercise.method === 'body'
    ? '현재 동작에서 목표 상한을 달성했습니다. 같은 난도에서 재현되는지 확인하세요.'
    : '목표 상한에 도달했습니다. 증량 설정, 비교 기록, 피로 입력, 종목 제한과 증량 폭을 확인한 뒤 제안합니다.');
}
