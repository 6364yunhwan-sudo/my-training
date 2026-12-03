import { DAYS, METHODS, comparable, dateKey, id, plannedSets, recommend, workCount } from './model.mjs';
import { load, save } from './store.mjs';
import { readBackup } from './backup.mjs';
import { exerciseGuide, rirReference, volumeReference, weeklyMuscleSets } from './guides.mjs';

const main = document.querySelector('main');
const nav = document.querySelector('nav');
const notice = document.querySelector('#notice');
const pages = { home:'홈', workout:'오늘의 운동', routines:'운동 루틴', journal:'운동일지',
  analysis:'성장 분석', exercises:'운동 종목', settings:'설정 · 백업' };
const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
const active = () => state.sessions.find(session => session.id === state.activeId);
const sessionRows = (routine, data) => routine.rows.map(row => snapshot(row, data));
const snapshot = (row, data) => ({
  ...row, id: id(), sourceId: row.id, exercise: { ...data.exercises.find(exercise => exercise.id === row.exerciseId) },
  pain: false, condition: '', logs: [], draft: {},
});
const button = (label, action, key = '', classes = '') =>
  `<button type="button" data-action="${action}" data-key="${escape(key)}" class="${classes}">${label}</button>`;
const link = (label, url, classes = '') => `<a class="button ${classes}" href="#${url}">${label}</a>`;
const number = (label, name, value, min = 0, max = 999, step = 1) =>
  `<label>${label}<input type="number" name="${name}" value="${escape(value)}" min="${min}" max="${max}" step="${step}" inputmode="${step === 1 ? 'numeric' : 'decimal'}"></label>`;
const text = (label, name, value, optional = false) =>
  `<label>${label}<input name="${name}" value="${escape(value)}" maxlength="120" ${optional ? '' : 'required'}></label>`;
const check = (label, name, value) =>
  `<label class="check"><input type="checkbox" name="${name}" ${value ? 'checked' : ''}>${label}</label>`;
const options = (entries, selected) => entries.map(([value, label]) =>
  `<option value="${escape(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${escape(label)}</option>`).join('');
const exerciseOptions = () => state.exercises.filter(item => !item.archived).map(item => [item.id, item.name]);
const heading = (title, content = '') => `<header class="heading"><h1>${title}</h1>${content}</header>`;
const qty = (session) => session.rows.reduce((sum, row) => sum + workCount(row), 0);
const nullableNumber = value => value === '' || value == null ? null : Number(value);
const duration = session => Math.round((session.ended - session.started) / 60000);
const dates = new Intl.DateTimeFormat('ko-KR', {year:'numeric',month:'long',day:'numeric',weekday:'long'});
let state;
let selectedRow;
let selectedRoutine;
let selectedExercise;
let selectedJournal;
let analysisExercise;
let pending = Promise.resolve();
let updateWorker;
let timer;
let restAudio;
let notifiedRestUntil = 0;
let messageTimer;

function announce(message, error = false) {
  clearTimeout(messageTimer);
  notice.hidden = false;
  notice.textContent = message;
  notice.toggleAttribute('data-error', error);
  if (!error) messageTimer = setTimeout(() => { notice.hidden = true; }, 2600);
}
function change(mutate, { refresh = true, message = '' } = {}) {
  if (!state) return Promise.resolve();
  pending = pending.then(async () => {
    const next = structuredClone(state);
    mutate(next);
    next.revision = state.revision + 1;
    await save(next, state.revision);
    state = next;
    if (refresh) render();
    if (message) announce(message);
  }).catch(error => announce(error.message, true));
  return pending;
}

function home() {
  const today = new Date();
  const scheduled = state.routines.find(routine => routine.day === today.getDay() && routine.rows.length);
  const current = active();
  const completed = state.sessions.filter(session => session.ended).toSorted((a,b) => b.started-a.started);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (today.getDay() + 2) % 7);
  const week = completed.filter(session => session.date >= dateKey(start) && session.date <= dateKey(today));
  return heading('운동 대시보드', `<span class="muted">${escape(dates.format(today))}</span>`) +
    `<section class="panel hero"><p class="eyebrow muted">${current ? '진행 중인 운동' : '오늘의 일정'}</p>
    <h2>${escape(current?.name ?? scheduled?.name ?? '휴식일')}</h2>
    <p class="muted">${current ? `본운동 세트 ${qty(current)}개 기록됨` : scheduled
      ? `${scheduled.rows.length}개 종목 · ${scheduled.rows.reduce((sum, row) => sum + row.sets, 0)}세트 예정`
      : '다른 루틴을 선택하거나 자유 운동을 시작할 수 있어요.'}</p>
    <div class="row">${current ? link('진행 중인 운동 이어하기','workout','primary') : scheduled
      ? button('오늘 루틴 시작','start',scheduled.id,'primary') : link('운동 선택','workout','primary')}</div></section>
    <section class="panel stack"><h2>주간 루틴</h2><div class="week">${state.routines.toSorted((a,b) =>
      ((a.day ?? 11) + 2) % 7 - ((b.day ?? 11) + 2) % 7).map(routine =>
      `<a class="panel day ${routine.day === today.getDay() ? 'now' : ''}" href="#routines/${escape(routine.id)}">
      <small>${routine.day == null ? '요일 미지정' : DAYS[routine.day] + '요일'}</small><strong>${escape(routine.name)}</strong></a>`).join('')}</div></section>
    <div class="grid"><section class="panel stack"><h2>이번 운동 주간</h2><p>${week.length}회 운동 · 본운동 세트 ${week.reduce((sum, item) => sum + qty(item), 0)}개</p><small>금요일 기준</small></section>
    <section class="panel stack"><h2>최근 운동</h2><p>${completed[0] ? escape(completed[0].date + ' · ' + completed[0].name) : '아직 완료한 운동이 없어요.'}</p>${link('운동일지 보기','journal')}</section></div>`;
}

function sourceLink(label, url, classes = '') {
  return `<a class="${classes}" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)}</a>`;
}

function guideCard(exercise) {
  const guide = exerciseGuide(exercise.id);
  if (!guide && !exercise.guide?.trim() && !exercise.notes?.trim()) return '';
  return `<details class="panel"><summary>운동 방법 · 주의사항</summary><div class="stack">
    ${guide ? `<p class="muted">${escape(exercise.equipment?.trim() || guide.gear)} · ${escape(guide.muscles.join('·'))}</p>` : ''}
    <p>${escape(exercise.guide?.trim() || guide?.steps || '')}</p>
    <p>${escape(exercise.notes?.trim() || guide?.caution || '')}</p>
    ${guide ? `<div class="row">${guide.links.map(([label,url]) => sourceLink(label,url,'button')).join('')}</div>
    <small>시범을 열려면 인터넷이 필요합니다. 통증이나 이상 증상이 생기면 동작을 중단하세요.</small>` : ''}</div></details>`;
}

const setLine = set => `${set.type === 'warmup' ? '워밍업 · ' : ''}${set.weight == null ? '' : set.weight + 'kg · '}${set.reps}회 · RIR ${set.rir ?? '—'}`;
function setForm(row, set = null) {
  const values = set ?? row.draft;
  const unit = row.exercise.method === 'dumbbell' ? '한 손당 kg' : row.exercise.method === 'body' ? '추가 중량 kg' : '중량 kg';
  return `<form class="stack" data-form="${set ? 'edit-set' : 'set'}" data-row="${escape(row.id)}" data-set="${escape(set?.id)}">
    <div class="fields">${number(unit,'weight',values.weight ?? (set ? null : row.weight),0,999,.001)}
    ${number(row.exercise.unilateral ? '한쪽 반복' : '반복','reps',values.reps,1,999)}
    ${number('남은 반복 (RIR)','rir',values.rir,0,30)}
    <label>세트 구분<select name="type">${options([['work','본운동'],['warmup','준비운동']],values.type ?? 'work')}</select></label></div>
    ${set ? '' : `<details><summary>본운동 세트와 RIR이란?</summary>
    <p>본운동 세트는 몸을 풀기 위한 준비운동 이후 실제 운동으로 기록하는 세트입니다.</p>
    <p>RIR은 같은 자세로 몇 번 더 할 수 있었을지에 대한 추정입니다. 12회를 끝내고 2회 더 할 수 있을 것 같으면 2를 적으세요. 잘 모르겠으면 비워두세요.</p>
    ${sourceLink('RIR 참고 연구',rirReference,'text-link')}</details>`}
    <button class="${set ? '' : 'primary complete'}">${set ? '세트 수정 저장' : '세트 완료'}</button></form>`;
}
function workout() {
  const session = active();
  if (!session) return heading('오늘의 운동') + `<section class="panel stack"><h2>운동 시작</h2>
    <div class="row">${state.routines.filter(routine => routine.rows.length).map(routine =>
      button(escape(routine.name),'start',routine.id)).join('')}${button('자유 운동','start','','primary')}</div></section>`;
  const row = session.rows.find(item => item.id === selectedRow) ?? session.rows[0];

  return heading(escape(session.name), `<div class="row">${button('운동 종료','finish','','primary')}</div>`) +
    `<section class="panel stack"><div class="row between"><strong>${escape(session.date)} · 본운동 세트 ${qty(session)}개</strong>
    <span id="timer" class="timer" aria-label="휴식 타이머"></span>${session.restUntil ? button('타이머 끄기','stop-rest') : ''}</div>
    <form data-form="session" class="fields">${number('운동 전 피로도 (1~10)','fatigue',session.fatigue,1,10)}
    ${text('운동 메모','note',session.note,true)}${check('운동 중 통증·이상 증상','pain',session.pain)}</form>
    ${session.pain ? '<p class="danger" role="alert">통증이 발생한 운동을 중단하세요.</p>' : ''}</section>
    <section class="panel stack"><label>현재 운동<select data-select="workout-row">${options(session.rows.length
      ? session.rows.map(item => [item.id, item.exercise.name]) : [['','종목을 먼저 추가하세요']],row?.id)}</select></label>
    ${session.routineId ? '' : `<form data-form="free-exercise" class="fields"><label>종목 추가<select name="exercise">${options(exerciseOptions())}</select></label><button>추가</button></form>`}</section>
    ${row ? `<div class="grid"><section class="panel stack"><h2>${escape(row.exercise.name)}</h2>
    <div class="fields set-overview"><div><small>루틴 기준</small><strong>${session.routineId ? row.sets + '세트' : '자유 운동'}</strong></div>
    <div><small>오늘 계획</small><strong>${plannedSets(row)}세트</strong></div>
    <div><small>실제 완료 · 본운동</small><strong>${workCount(row)}세트</strong></div></div>
    ${row.min || row.exercise.unilateral ? `<p class="muted">${[row.min ? `목표 ${row.min}~${row.max}회` : '',row.exercise.unilateral ? '한쪽 기준' : ''].filter(Boolean).join(' · ')}</p>` : ''}
    <details><summary>오늘 계획 변경 · 세트 수만 기록</summary>
    <form data-form="session-volume" data-row="${escape(row.id)}" class="stack">
    <div class="fields">${number('오늘 계획 세트','plannedSets',plannedSets(row),0,50)}
    ${number('상세 기록 없이 추가로 완료한 세트','unloggedSets',row.unloggedSets ?? 0,0,50)}</div>
    <p class="muted">계획은 참고용입니다. 예를 들어 4세트가 계획이어도 3세트에서 마칠 수 있어요. 이미 세트 완료로 입력한 세트는 추가 숫자에 넣지 마세요.</p>
    <button>오늘 기록에 반영</button></form></details>
    <form data-form="row-context" data-row="${escape(row.id)}" class="fields">${text('동작 조건 (예: 밴드 보조)','condition',row.condition,true)}
    ${check('이 종목 통증','pain',row.pain)}</form>
    ${row.pain ? '<p class="danger" role="alert">이 종목을 중단하세요.</p>' : ''}
    ${setForm(row)}${row.logs.map((set,index) => `<details class="list-item"><summary>${index + 1}세트 · ${setLine(set)}</summary>
    ${setForm(row,set)}${button('세트 삭제','delete-set',row.id + ':' + set.id,'danger')}</details>`).join('')}</section>
    <div class="stack">${guideCard(row.exercise)}<div id="workout-context" class="stack">${workoutContext(session,row)}</div></div></div>` : ''}`;
}

function workoutContext(session,row) {
  const advice = recommend(state,session,row);
  const previous = comparable(state,session,row)[0];
  return `<section class="panel stack"><h2>다음 목표 제안</h2><strong>${advice.title}</strong><p>${advice.reason}</p>
    ${advice.evidence ? `<small>${advice.evidence}</small>` : ''}
    ${advice.target == null ? '' : button(advice.target + 'kg을 다음 입력에 사용','apply',row.id,'primary')}</section>
    <section class="panel stack"><h2>이전 운동</h2>${previous ? `<small>${escape(previous.session.date)}</small>
    ${previous.row.logs.map(set => `<p>${setLine(set)}</p>`).join('')}` : '<p class="muted">비교할 동일 조건의 기록이 없어요.</p>'}</section>`;
}

function routines() {
  const routine = state.routines.find(item => item.id === selectedRoutine) ?? state.routines[0];
  return heading('운동 루틴',button('새 루틴','new-routine','','primary')) +
    `<section class="panel stack"><label>편집할 루틴<select data-select="routine">${options(state.routines.map(item => [item.id,item.name]),routine?.id)}</select></label>
    ${routine ? `<form data-form="routine" data-key="${escape(routine.id)}" class="fields">${text('루틴 이름','name',routine.name)}
    <label>운동 요일<select name="day">${options([['','요일 미지정'],...DAYS.map((name,index) => [index,name+'요일'])],routine.day ?? '')}</select></label>
    <button>루틴 저장</button></form><div class="row">${button('복제','copy-routine',routine.id)}${button('루틴 삭제','delete-routine',routine.id,'danger')}</div></section>
    <section class="panel stack"><h2>종목과 목표</h2>
    ${routine.rows.map((row,index) => `<div class="list-item stack"><div class="row between">
    <strong>${index+1}. ${escape(state.exercises.find(item => item.id === row.exerciseId)?.name)}</strong><div class="row">
    ${index ? button('위로','up',row.id) : ''}${index < routine.rows.length - 1 ? button('아래로','down',row.id) : ''}
    ${button('제거','remove-row',row.id,'danger')}</div></div>
    <form class="fields" data-form="target" data-key="${escape(row.id)}">${number('목표 세트','sets',row.sets,1,50)}
    ${number('반복 하한','min',row.min,1)}${number('반복 상한','max',row.max,1)}
    ${number('목표 중량 kg','weight',row.weight,0,999,.001)}<button>목표 저장</button></form></div>`).join('')}
    <form class="fields list-item" data-form="routine-exercise"><label>종목 추가<select name="exercise">${options(exerciseOptions())}</select></label><button>추가</button></form>` : '<p>루틴을 만들어 주세요.</p>'}</section>`;
}

function exercises() {
  const exercise = state.exercises.find(item => item.id === selectedExercise && !item.archived);
  return heading('운동 종목',button('새 종목','new-exercise','','primary')) +
    `<section class="panel stack"><label>종목 선택<select data-select="exercise">${options([['','종목을 선택하세요'],...exerciseOptions()],exercise?.id ?? '')}</select></label>
    ${exercise ? `${guideCard(exercise)}<form data-form="exercise" data-key="${escape(exercise.id)}" class="stack">
    <div class="fields">${text('한국어 이름','name',exercise.name)}${text('영어 이름','english',exercise.english,true)}
    <label>운동 방식<select name="method">${options(Object.entries(METHODS),exercise.method)}</select></label>
    ${text('주요 근육','primary',exercise.primary,true)}${text('보조 근육','secondary',exercise.secondary,true)}
    ${text('장비','equipment',exercise.equipment,true)}</div>
    <div class="fields">${check('한쪽 기준 기록','unilateral',exercise.unilateral)}${check('자동 증량 제한','restricted',exercise.restricted)}</div>
    <label>운동 방법<textarea name="guide" maxlength="4000">${escape(exercise.guide?.trim() || exerciseGuide(exercise.id)?.steps)}</textarea></label>
    <label>주의사항<textarea name="notes" maxlength="4000">${escape(exercise.notes?.trim() || exerciseGuide(exercise.id)?.caution)}</textarea></label>
    <div class="row"><button class="primary">종목 저장</button>${button('종목 보관 처리','archive-exercise',exercise.id,'danger')}</div></form>` : ''}</section>`;
}

function journal() {
  const history = state.sessions.filter(item => item.ended).toSorted((a,b) => b.date.localeCompare(a.date) || b.started-a.started);
  const session = history.find(item => item.id === selectedJournal);
  return heading('운동일지') + `<div class="grid"><section class="panel stack"><h2>완료한 운동</h2>
    ${history.length ? history.map(item => button(escape(`${item.date} · ${item.name} · ${qty(item)}세트`),'journal',item.id)).join('')
    : '<p class="muted">아직 완료한 운동이 없어요.</p>'}</section>
    ${session ? `<section class="panel stack"><h2>${escape(session.name)}</h2>
    <p class="muted">${escape(session.date)} · ${duration(session)}분 · 피로도 ${session.fatigue ?? '—'}</p>
    ${session.note ? `<p>${escape(session.note)}</p>` : ''}${session.pain ? '<p class="danger">통증 기록 있음</p>' : ''}
    ${session.rows.map(row => `<div class="list-item stack"><h3>${escape(row.exercise.name)}</h3>
    <p class="muted">오늘 계획 ${plannedSets(row)}세트 · 실제 완료 ${workCount(row)}세트${row.unloggedSets ? ` · 세트 수만 기록 ${row.unloggedSets}개` : ''}</p>
    ${row.logs.map((set,index) => `<details><summary>${index + 1}세트 · ${setLine(set)}</summary>
    ${setForm(row,set)}${button('세트 삭제','delete-set',row.id + ':' + set.id,'danger')}</details>`).join('')}</div>`).join('')}
    ${button('운동 삭제','delete-session',session.id,'danger')}</section>` : ''}</div>`;
}

function analysis() {
  const exercises = state.exercises.map(item => [item.id,item.name]);
  const exercise = state.exercises.find(item => item.id === analysisExercise);
  const history = state.sessions.filter(item => item.ended);
  const today = new Date();
  const month = history.filter(item => item.date.startsWith(dateKey(today).slice(0,7)));
  const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (today.getDay() + 2) % 7);
  const weekly = state.sessions.filter(item => item.date >= dateKey(weekStart) && item.date <= dateKey(today));
  const muscleSets = weeklyMuscleSets(state.routines,weekly);
  const sessions = history.flatMap(item => item.rows.filter(row => row.exerciseId === exercise?.id)
    .map(row => ({ item, row, sets: row.logs.filter(set => set.type === 'work') }))).filter(item => item.sets.length)
    .toSorted((a,b) => a.item.started - b.item.started);
  const conditions = [...new Set(sessions.map(item => item.row.condition))];
  return heading('성장 분석') + `<div class="grid"><section class="panel stack"><h2>이번 주</h2><p>${weekly.filter(item => item.ended).length}회 완료 · 본운동 세트 ${weekly.reduce((sum,item) => sum+qty(item),0)}개</p></section>
    <section class="panel stack"><h2>이번 달</h2><p>${month.length}회 · ${month.reduce((sum,item) => sum+duration(item),0)}분</p></section></div>
    <section class="panel stack"><h2>근육별 주간 세트</h2>
    <p class="muted">${dateKey(weekStart)}부터 금~목 기준 · 주동근만 집계 · 준비운동 제외</p>
    <table class="volume-table"><thead><tr><th scope="col">근육</th><th scope="col">루틴 계획</th><th scope="col">실제 완료</th></tr></thead>
    <tbody>${muscleSets.length ? muscleSets.map(item => `<tr><th scope="row">${escape(item.muscle)}</th>
    <td>${item.planned}세트</td><td>${item.actual}세트</td></tr>`).join('') : '<tr><td colspan="3">아직 집계할 기록이 없어요.</td></tr>'}</tbody></table>
    <details><summary>근육별 주간 10세트는 무슨 뜻인가요?</summary>
    <p>ACSM 2026 자료에서 근육을 키우려는 건강한 성인은 근육군당 주 10세트 이상에서 더 큰 근비대가 관찰됐습니다. 개인별 최소 의무량은 아니며, 통증과 회복 상태를 우선하세요.</p>
    <p>이 표는 앱의 종목별 주동근 기준입니다. 주동근이 두 곳인 운동은 양쪽 근육 항목에 각각 포함되고, 보조근은 제외됩니다. 미분류 종목은 별도로 표시합니다.</p>
    ${sourceLink('ACSM 2026 저항운동 입장문',volumeReference,'text-link')}</details></section>
    <section class="panel stack"><label>종목별 추세<select data-select="analysis">${options([['','종목을 선택하세요'],...exercises],analysisExercise ?? '')}</select></label>
    ${exercise && !conditions.length ? '<p>비교할 본운동 세트가 없어요.</p>' : ''}
    ${conditions.map(condition => {
      const comparable = sessions.filter(item => item.row.condition === condition);
      const best = Math.max(...comparable.flatMap(item => item.sets.map(set => set.reps)));
      const weights = comparable.flatMap(item => item.sets.map(set => set.weight)).filter(value => value != null);
      const topWeight = weights.length && Math.max(...weights);
      return `<div class="stack list-item"><h3>${escape(condition || '동작 조건 미기록')}</h3>
      <p>최고 반복 ${best}회 · ${exercise.method === 'body' ? '추가 중량' : '최대 중량'} ${weights.length ? topWeight + 'kg' : '—'}</p>
      ${comparable.slice(-12).map(item => {
        const reps = Math.max(...item.sets.map(set => set.reps));
        return `<label>${escape(item.item.date)} · 최고 ${reps}회 · ${item.sets.length}세트 · 피로도 ${item.item.fatigue ?? '—'}
        <meter value="${reps}" max="${best}">${reps}회</meter></label>`;
      }).join('')}</div>`;
    }).join('')}</section>`;
}

function settings() {
  const config = state.settings;
  return heading('설정 · 백업') + `<section class="panel stack"><h2>운동 설정</h2><form data-form="settings" class="stack">
    <div class="fields"><label>화면 테마<select name="theme">${options([['dark','다크'],['light','라이트']],config.theme)}</select></label>
    ${number('휴식 (초)','rest',config.rest,0,1800)}${number('높은 피로 기준','fatigue',config.fatigue,1,10)}
    ${number('증량 검토 최소 RIR','rir',config.rir,1,10)}${number('증량 확인 세션 수','repeats',config.repeats,2,5)}
    ${number('덤벨 최소 증량 (한 손 kg)','increment',config.increment,0,50,.001)}</div>
    <div class="row">${check('휴식 종료음','restSound',config.restSound !== false)}
    ${button('종료음 미리 듣기','preview-rest-sound')}</div>
    <small>미디어 음량을 사용합니다. 화면 잠금이나 다른 앱 사용 중에는 소리가 나지 않을 수 있습니다.</small>
    ${check('제한 없는 덤벨 종목에 증량 제안 허용','increase',config.increase)}
    <p class="muted">통증 기록과 종목별 증량 제한을 우선합니다. 제안으로 루틴을 자동 수정하지 않습니다.</p><button class="primary">설정 저장</button></form></section>
    <section class="panel stack"><h2>데이터 백업</h2><p>브라우저 데이터를 삭제하면 기록이 사라질 수 있습니다. 내려받은 백업을 기기 밖에도 보관하세요.</p>
    ${button('JSON 백업 다운로드','export')}
    <form data-form="import" class="stack"><label>백업 파일 선택<input type="file" name="backup" accept=".json,application/json" required></label><button>백업 확인 및 복원</button></form></section>
    ${updateWorker ? `<section class="panel stack"><h2>앱 업데이트</h2>${button('새 버전 적용','update')}</section>` : ''}`;
}

const renderers = { home, workout, routines, journal, analysis, exercises, settings };
function render() {
  const [hash, sub] = location.hash.slice(1).split('/');
  const page = Object.hasOwn(renderers, hash) ? hash : 'home';
  if (page === 'routines' && sub) selectedRoutine = sub;
  document.documentElement.dataset.theme = state.settings.theme;
  nav.innerHTML = Object.entries(pages).map(([key,name]) =>
    `<a href="#${key}" ${key === page ? 'aria-current="page"' : ''}>${name}</a>`).join('');
  main.innerHTML = `<div class="page">${renderers[page]()}</div>`;
  updateTimer();
}
async function prepareRestSound() {
  try {
    restAudio ??= new AudioContext();
    if (restAudio.state !== 'running') await restAudio.resume();
  } catch {
    // The countdown still works when the browser blocks or cannot play audio.
  }
}

function playRestSound() {
  if (restAudio?.state !== 'running') return false;
  const start = restAudio.currentTime;
  [660,880].forEach((frequency,index) => {
    const tone = restAudio.createOscillator();
    const volume = restAudio.createGain();
    const time = start + index * .22;
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0,time);
    volume.gain.linearRampToValueAtTime(.14,time + .035);
    volume.gain.exponentialRampToValueAtTime(.001,time + .18);
    tone.connect(volume).connect(restAudio.destination);
    tone.start(time);
    tone.stop(time + .19);
  });
  return true;
}

function updateTimer() {
  const until = active()?.restUntil;
  const remaining = until ? until - Date.now() : 0;
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  const done = Boolean(until && !seconds);
  if (done && notifiedRestUntil !== until) {
    notifiedRestUntil = until;
    if (remaining > -5000 && state.settings.restSound !== false) playRestSound();
  }
  const element = document.querySelector('#timer');
  if (!element) return;
  const label = !until ? '' : done ? '휴식 완료' :
    `휴식 ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2,'0')}`;
  if (element.textContent !== label) element.textContent = label;
  element.toggleAttribute('data-complete',done);
}

function targetRoutine(data) {
  return data.routines.find(item => item.id === selectedRoutine) ?? data.routines[0];
}
function findSession(data, rowId) {
  return data.sessions.find(item => item.rows.some(row => row.id === rowId));
}
function findRow(data, rowId) {
  return findSession(data, rowId)?.rows.find(item => item.id === rowId);
}
const refresh = () => render();
function start(key) {
  return change(data => {
    if (data.activeId) return;
    const routine = data.routines.find(item => item.id === key);
    const session = { id:id(), routineId:routine?.id ?? null, name:routine?.name ?? '자유 운동', date:dateKey(),
      started:Date.now(), ended:null, fatigue:null, pain:false, note:'', restUntil:null,
      rows:routine ? sessionRows(routine,data) : [] };
    data.sessions.push(session);
    data.activeId = session.id;
    selectedRow = null;
  }, { refresh:false }).then(() => {
    if (active()) {
      location.hash = 'workout';
      if (location.hash === '#workout') refresh();
    }
  });
}
function download() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
  const anchor = Object.assign(document.createElement('a'), { href:url, download:`my-training-${dateKey()}.json` });
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const actions = {
  start,
  finish: () => {
    const session = active();
    if (!session || !confirm('현재 운동을 종료하고 일지에 남길까요?')) return;
    return change(data => {
      const workout = data.sessions.find(item => item.id === data.activeId);
      workout.ended = Date.now();
      workout.restUntil = null;
      data.activeId = null;
      selectedJournal = workout.id;
    },{ refresh:false }).then(() => {
      if (!active()) location.hash = 'journal';
    });
  },
  'preview-rest-sound': () => {
    if (!playRestSound()) announce('종료음을 재생할 수 없습니다. 미디어 음량과 브라우저 설정을 확인해 주세요.',true);
  },
  'stop-rest': () => change(data => { data.sessions.find(item => item.id === data.activeId).restUntil = null; }),
  'delete-set': key => {
    if (!confirm('이 세트 기록을 삭제할까요?')) return;
    const [rowId,setId] = key.split(':');
    return change(data => {
      const row = findRow(data,rowId);
      row.logs = row.logs.filter(set => set.id !== setId);
    },{ message:'세트가 삭제되었습니다.' });
  },
  'delete-session': key => {
    if (!confirm('이 운동일지와 모든 세트 기록을 삭제할까요?')) return;
    return change(data => { data.sessions = data.sessions.filter(item => item.id !== key); },{message:'일지가 삭제되었습니다.'});
  },
  'new-routine': () => change(data => {
    selectedRoutine = id();
    data.routines.push({ id:selectedRoutine,name:'새 루틴',day:null,rows:[] });
    history.replaceState(null,'','#routines');
  }),
  'copy-routine': key => change(data => {
    const routine = structuredClone(data.routines.find(item => item.id === key));
    routine.id = id();
    routine.name = (routine.name.slice(0,116) + ' 복제');
    routine.day = null;
    routine.rows.forEach(row => { row.id = id(); });
    data.routines.push(routine);
    selectedRoutine = routine.id;
    history.replaceState(null,'','#routines');
  }),
  'delete-routine': key => {
    if (!confirm('이 루틴을 삭제할까요? 지난 운동일지는 유지됩니다.')) return;
    return change(data => {
      data.routines = data.routines.filter(item => item.id !== key);
      selectedRoutine = null;
      history.replaceState(null,'','#routines');
    });
  },
  'remove-row': key => {
    if (!confirm('루틴에서 이 종목을 제거할까요?')) return;
    return change(data => { const routine = targetRoutine(data); routine.rows = routine.rows.filter(item => item.id !== key); });
  },
  up: key => moveRow(key,-1),
  down: key => moveRow(key,1),
  'new-exercise': () => change(data => {
    selectedExercise = id();
    data.exercises.push({id:selectedExercise,name:'새 운동',method:'other',archived:false,unilateral:false,restricted:true});
  }),
  'archive-exercise': key => {
    if (state.routines.some(item => item.rows.some(row => row.exerciseId === key))) {
      return announce('루틴에서 이 종목을 먼저 제거해 주세요.',true);
    }
    if (!confirm('선택 목록에서 이 종목을 숨길까요? 지난 기록은 유지됩니다.')) return;
    return change(data => { data.exercises.find(item => item.id === key).archived = true; selectedExercise = null; });
  },
  journal: key => { selectedJournal = key; render(); },
  apply: key => {
    const target = recommend(state,active(),findRow(state,key)).target;
    if (target != null) return change(data => { findRow(data,key).draft.weight = String(target); });
  },
  export: async () => { await pending; download(); },
  update: async () => {
    if (active()) return announce('운동을 종료한 뒤 업데이트해 주세요.',true);
    await pending;
    updateWorker?.postMessage('activate');
  },
};
function moveRow(key, offset) {
  return change(data => {
    const rows = targetRoutine(data).rows;
    const index = rows.findIndex(row => row.id === key);
    const next = index + offset;
    if (index >= 0 && next >= 0 && next < rows.length) [rows[index],rows[next]] = [rows[next],rows[index]];
  });
}

function saveSet(form, fields) {
  const reps = nullableNumber(fields.reps);
  if (reps == null) throw new Error('반복 횟수를 입력해 주세요.');
  const { row:rowId, set:setId } = form.dataset;
  return change(data => {
    const row = findRow(data,rowId);
    const set = { id:setId || id(), weight:nullableNumber(fields.weight) ?? (row.exercise.method === "body" ? 0 : null), reps, rir:nullableNumber(fields.rir), type:fields.type };
    if (setId) row.logs.splice(row.logs.findIndex(item => item.id === setId),1,set);
    else {
      row.logs.push(set);
      row.draft = { weight:fields.weight, reps:fields.reps, type:fields.type };
      const session = findSession(data,rowId);
      session.restUntil = data.settings.rest ? Date.now() + data.settings.rest * 1000 : null;
    }
  },{ message:setId ? '세트가 수정되었습니다.' : '세트가 저장되었습니다.' });
}

const forms = {
  set: saveSet,
  'edit-set':saveSet,
  'session-volume':(form,fields) => change(data => {
    const row = findRow(data,form.dataset.row);
    row.plannedSets = nullableNumber(fields.plannedSets) ?? row.sets;
    row.unloggedSets = nullableNumber(fields.unloggedSets) ?? 0;
  },{message:'오늘 세트 기록을 반영했습니다.'}),
  routine:(form,fields) => change(data => {
    const routine = data.routines.find(item => item.id === form.dataset.key);
    const day = nullableNumber(fields.day);
    if (!fields.name.trim()) throw new Error('루틴 이름을 입력해 주세요.');
    if (day != null && data.routines.some(item => item.id !== routine.id && item.day === day)) {
      throw new Error('해당 요일에 다른 루틴이 있습니다. 먼저 기존 배치를 변경해 주세요.');
    }
    Object.assign(routine,{ name:fields.name.trim(),day });
  },{ message:'루틴을 저장했습니다.' }),
  target:(form,fields) => change(data => {
    const row = targetRoutine(data).rows.find(item => item.id === form.dataset.key);
    const min = nullableNumber(fields.min);
    const max = nullableNumber(fields.max);
    const sets = nullableNumber(fields.sets);
    if (!sets || (min == null) !== (max == null) || min > max) throw new Error('세트 수와 목표 반복 범위를 확인해 주세요.');
    Object.assign(row,{ sets,min,max,weight:nullableNumber(fields.weight) });
  },{message:'목표를 저장했습니다.'}),
  'routine-exercise':(_,fields) => change(data => {
    if (!fields.exercise) throw new Error('추가할 종목이 없습니다.');
    targetRoutine(data).rows.push({id:id(),exerciseId:fields.exercise,sets:1,min:null,max:null,weight:null});
  }),
  'free-exercise':(_,fields) => change(data => {
    if (!fields.exercise) throw new Error('추가할 종목이 없습니다.');
    const row = snapshot({id:id(),exerciseId:fields.exercise,sets:1,min:null,max:null,weight:null},data);
    data.sessions.find(item => item.id === data.activeId).rows.push(row);
    selectedRow = row.id;
  }),
  exercise:(form,fields) => change(data => {
    if (!fields.name.trim()) throw new Error('종목 이름을 입력해 주세요.');
    Object.assign(data.exercises.find(item => item.id === form.dataset.key),fields,{
      name:fields.name.trim(), unilateral:fields.unilateral === 'on', restricted:fields.restricted === 'on',
    });
  },{message:'종목을 저장했습니다.'}),
  settings:(_,fields) => change(data => {
    for (const name of ['rest','fatigue','rir','repeats']) {
      if (fields[name] === '') throw new Error('휴식, 피로 기준, RIR 및 세션 수를 입력해 주세요.');
    }
    data.settings = { theme:fields.theme,rest:Number(fields.rest),fatigue:Number(fields.fatigue),
      rir:Number(fields.rir),repeats:Number(fields.repeats),increment:nullableNumber(fields.increment),
      increase:fields.increase === 'on',restSound:fields.restSound === 'on' };
  },{message:'설정을 저장했습니다.'}),
  import:async (_,fields) => {
    const imported = await readBackup(fields.backup);
    await pending;
    if (!confirm(`백업에 운동 ${imported.sessions.length}개, 루틴 ${imported.routines.length}개가 있습니다. 현재 기록을 교체할까요?`)) return;
    download();
    await change(data => Object.assign(data,imported),{message:'백업을 복원했습니다.'});
  },
};

document.addEventListener('click', event => {
  const target = event.target.closest('[data-action]');
  const action = target?.dataset.action;
  if (action === 'preview-rest-sound' && !target.disabled) {
    target.disabled = true;
    prepareRestSound().then(actions[action]).finally(() => { target.disabled = false; });
    return;
  }
  if (state && state.settings.restSound !== false && (active() || action === 'start')) prepareRestSound();
  if (!target || target.disabled) return;
  target.disabled = true;
  Promise.resolve().then(() => actions[target.dataset.action]?.(target.dataset.key))
    .catch(error => announce(error.message,true)).finally(() => { target.disabled = false; });
});
document.addEventListener('submit', event => {
  const form = event.target;
  event.preventDefault();
  const handler = forms[form.dataset.form];
  if (!handler) return;
  if (form.dataset.form === 'set' && state.settings.restSound !== false) prepareRestSound();
  const submit = event.submitter;
  if (submit?.disabled) return;
  if (submit) submit.disabled = true;
  const fields = Object.fromEntries(new FormData(form));
  Promise.resolve().then(() => handler(form,fields)).catch(error => announce(error.message,true))
    .finally(() => { if (submit) submit.disabled = false; });
});
document.addEventListener('input', event => {
  const input = event.target;
  const form = input.form;
  if (!form || !input.validity.valid) return;
  if (form.dataset.form === 'set') {
    change(data => { findRow(data,form.dataset.row).draft[input.name] = input.value; },{refresh:false});
  } else if (form.dataset.form === 'session' || form.dataset.form === 'row-context') {
    const value = input.type === 'checkbox' ? input.checked : input.name === 'fatigue'
      ? nullableNumber(input.value) : input.value;
    change(data => {
      const target = form.dataset.form === 'session' ? data.sessions.find(item => item.id === data.activeId)
        : findRow(data,form.dataset.row);
      target[input.name] = value;
    },{refresh:input.name === 'pain'});
  }
});
document.addEventListener('change', event => {
  const input = event.target;
  const key = input.dataset.select;
  if (key === 'routine') { selectedRoutine = input.value; history.replaceState(null,'','#routines'); }
  if (key === 'workout-row') selectedRow = input.value;
  if (key === 'exercise') selectedExercise = input.value;
  if (key === 'analysis') analysisExercise = input.value;
  if (key) pending.then(render);
  else if ((input.name === 'fatigue' || input.name === 'condition') && input.validity.valid) {
    pending.then(() => {
      const context = document.querySelector('#workout-context');
      const session = active();
      const row = session?.rows.find(item => item.id === selectedRow) ?? session?.rows[0];
      if (context && row) context.innerHTML = workoutContext(session,row);
    });
  }
});
addEventListener('hashchange', () => { pending.then(() => { render(); main.focus(); }); });
try {
  state = await load();
  if (state.revision === 0) {
    state.revision = 1;
    try { await save(state,0); } catch { state = await load(); }
  }
  const until = active()?.restUntil;
  if (until && until <= Date.now()) notifiedRestUntil = until;
  render();
  timer = setInterval(updateTimer,250);
} catch {
  main.textContent = '기록 저장소를 열지 못했습니다. 브라우저 저장 공간과 설정을 확인하고 다시 열어 주세요.';
}
addEventListener('pagehide', () => clearInterval(timer));
addEventListener('pageshow', event => {
  if (event.persisted && state) {
    updateTimer();
    timer = setInterval(updateTimer,250);
  }
});

if (state && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(registration => {
    function showUpdate(worker) {
      updateWorker = worker;
      announce('앱 업데이트가 준비되었습니다. 설정에서 적용할 수 있습니다.');
      if (location.hash === '#settings') render();
    }
    if (registration.waiting) showUpdate(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate(worker);
      });
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (updateWorker) location.reload();
    });
  }).catch(() => announce('오프라인 준비에 실패했습니다. 인터넷 연결 후 다시 열어 주세요.',true));
}
