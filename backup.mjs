import { METHODS } from './model.mjs';

const isRecord = value => value && typeof value === 'object' && !Array.isArray(value);
const string = (value, max = 120) => typeof value === 'string' && value.length <= max;
const bool = value => typeof value === 'boolean';
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const decimal = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const optional = (value, predicate) => value === null || predicate(value);
const identifier = value => typeof value === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(value);
const list = (value, predicate) => Array.isArray(value) && value.every(predicate);
const fail = () => { throw new Error('이 파일은 MY TRAINING의 올바른 백업 형식이 아닙니다.'); };

function collection(value, predicate) {
  return list(value, item => isRecord(item) && identifier(item.id) && predicate(item)) &&
    new Set(value.map(item => item.id)).size === value.length;
}
function exercise(item) {
  return string(item.name) && Object.hasOwn(METHODS,item.method) && bool(item.unilateral) &&
    bool(item.restricted) && bool(item.archived) &&
    ['english','primary','secondary','equipment','guide','notes'].every(key =>
      item[key] === undefined || string(item[key],4000));
}
function target(item) {
  return identifier(item.exerciseId) && integer(item.sets,1,50) &&
    optional(item.weight, value => decimal(value,0,999)) &&
    ((item.min === null && item.max === null) || (integer(item.min,1,999) && integer(item.max,item.min,999)));
}
function set(item) {
  return optional(item.weight,value => decimal(value,0,999)) && integer(item.reps,1,999) &&
    optional(item.rir,value => integer(value,0,30)) && ['work','warmup'].includes(item.type);
}
function workout(item) {
  return optional(item.routineId,identifier) && string(item.name) && /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
    integer(item.started,0,8640000000000000) && optional(item.ended,value => integer(value,item.started,8640000000000000)) &&
    optional(item.restUntil,value => integer(value,0,8640000000000000)) &&
    optional(item.fatigue,value => integer(value,1,10)) && bool(item.pain) && string(item.note) &&
    collection(item.rows,row => target(row) &&
      (row.plannedSets === undefined || integer(row.plannedSets,0,50)) &&
      (row.unloggedSets === undefined || integer(row.unloggedSets,0,50)) && identifier(row.sourceId) && isRecord(row.exercise) &&
      row.exercise.id === row.exerciseId && exercise(row.exercise) && bool(row.pain) && string(row.condition) &&
      isRecord(row.draft) && Object.entries(row.draft).every(([key,value]) =>
        ['weight','reps','rir','type'].includes(key) && string(value,12)) && collection(row.logs,set));
}
function settings(item) {
  return isRecord(item) && ['dark','light'].includes(item.theme) && integer(item.rest,0,1800) &&
    integer(item.fatigue,1,10) && integer(item.rir,1,10) && integer(item.repeats,2,5) &&
    bool(item.increase) && (item.restSound === undefined || bool(item.restSound)) && optional(item.increment,value => decimal(value,0,50));
}
export async function readBackup(file) {
  if (!file || file.size > 25 * 1024 ** 2) throw new Error('25MB 이하의 백업 JSON 파일을 선택해 주세요.');
  let data;
  try { data = JSON.parse(await file.text()); } catch { fail(); }
  if (!isRecord(data) || data.schema !== 1 || !settings(data.settings) || !collection(data.exercises,exercise) ||
    !collection(data.sessions,workout) || !optional(data.activeId,identifier)) fail();
  const ids = new Set(data.exercises.map(item => item.id));
  if (!collection(data.routines,item => string(item.name) && optional(item.day,value => integer(value,0,6)) &&
    collection(item.rows,row => target(row) && ids.has(row.exerciseId)))) fail();
  const open = data.sessions.filter(item => item.ended === null);
  if (open.length !== Number(data.activeId !== null) || (open[0] && open[0].id !== data.activeId)) fail();
  const allRows = data.sessions.flatMap(item => item.rows);
  if (new Set(allRows.map(row => row.id)).size !== allRows.length) fail();
  const { schema,settings:config,exercises,routines,sessions,activeId } = data;
  return { schema, settings:config, exercises, routines, sessions, activeId };
}
