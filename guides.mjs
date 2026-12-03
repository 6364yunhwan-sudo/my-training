import { workCount } from './model.mjs';

export const volumeReference = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/';
export const rirReference = 'https://pubmed.ncbi.nlm.nih.gov/34542869/';

const strengthLog = (slug, label = 'StrengthLog 자세 이미지') =>
  [label, 'https://www.strengthlog.com/' + slug + '/'];

const defaults = [
  {
    muscles: ['가슴'], gear: '평벤치, 덤벨',
    steps: '발을 바닥에 두고 벤치에 누워 덤벨을 가슴 위에 듭니다. 손목이 팔꿈치 위에 오게 무게를 천천히 내린 뒤, 발과 몸통을 안정시킨 상태에서 밀어 올립니다.',
    caution: '어깨가 불편한 깊이까지 내리거나 허리를 과하게 꺾지 마세요. 덤벨을 시작 위치로 옮길 때도 무게를 제어할 수 있어야 합니다.',
    links: [strengthLog('dumbbell-chest-press')],
  },
  {
    muscles: ['등'], gear: '철봉',
    steps: '손바닥이 앞을 보게 철봉을 잡습니다. 다리 반동 없이 팔꿈치를 아래로 당겨 몸을 올리고, 고개를 내밀지 않고 가능한 높이까지 오른 뒤 천천히 내립니다.',
    caution: '그립이 미끄러지거나 어깨·팔꿈치에 통증이 생기면 중단하세요. 보조 밴드를 쓰면 같은 조건끼리 비교할 수 있도록 기록하세요.',
    links: [strengthLog('pull-up')],
  },
  {
    muscles: ['앞어깨'], gear: '등받이 벤치, 덤벨',
    steps: '발을 바닥에 두고 덤벨을 어깨 높이에 놓습니다. 몸통을 세운 채 덤벨을 위로 밀고, 양쪽을 제어하며 출발 높이로 내립니다.',
    caution: '위로 밀 때 갈비뼈가 들리고 허리가 크게 꺾이면 중량이나 범위를 줄이세요.',
    links: [strengthLog('seated-dumbbell-shoulder-press')],
  },
  {
    muscles: ['등'], gear: '인클라인 벤치, 덤벨',
    steps: '경사 벤치에 가슴을 대고 발을 고정합니다. 팔이 아래로 늘어진 상태에서 팔꿈치를 뒤로 당기고, 가슴을 벤치에 댄 채 덤벨을 내립니다.',
    caution: '가슴을 벤치에서 떼거나 어깨를 귀 쪽으로 끌어올려 무게를 들지 마세요.',
    links: [strengthLog('chest-supported-dumbbell-row')],
  },
  {
    muscles: ['옆어깨'], gear: '벤치, 덤벨',
    steps: '벤치에 옆으로 누워 위쪽 손의 덤벨을 허벅지 옆에 둡니다. 팔꿈치를 살짝 굽힌 상태로 윗팔을 옆으로 들어 올리고 천천히 되돌립니다.',
    caution: '가벼운 덤벨로 움직임을 익히고, 몸통을 뒤로 굴리거나 어깨를 으쓱해 들어 올리지 마세요.',
    links: [['Hawkes Physiotherapy 동작 영상', 'https://hawkesphysiotherapy.co.uk/exercise/lying-lateral-raise/']],
  },
  {
    muscles: ['삼두'], gear: '평벤치, 덤벨',
    steps: '벤치에 누워 덤벨을 어깨 위에 듭니다. 윗팔의 위치를 크게 바꾸지 않고 팔꿈치를 굽혀 덤벨을 머리 양옆 또는 뒤쪽으로 내린 뒤 팔꿈치를 폅니다.',
    caution: '얼굴 가까이에서 무게를 제어할 수 있게 가볍게 시작하세요. 팔꿈치가 아프거나 무게가 흔들리면 중단하세요.',
    links: [strengthLog('dumbbell-lying-triceps-extension')],
  },
  {
    muscles: ['허벅지 앞', '둔근'], gear: '안정적인 벤치 또는 받침',
    steps: '한 발을 뒤 받침에 올리고 앞발 전체를 바닥에 둡니다. 앞쪽 다리의 무릎과 엉덩이를 굽혀 내려갔다가 앞발로 바닥을 밀고 일어섭니다.',
    caution: '받침이 밀리지 않게 하고, 앞무릎이 안쪽으로 무너지거나 골반이 크게 돌아가는 깊이를 피하세요.',
    links: [strengthLog('bulgarian-split-squat')],
  },
  {
    muscles: ['햄스트링', '둔근'], gear: '덤벨',
    steps: '한쪽 발을 앞에 두고 뒷발은 발끝으로 가볍게 지지합니다. 앞무릎을 약간 굽힌 채 엉덩이를 뒤로 보내고 덤벨을 다리 가까이 내립니다. 앞발을 누르며 일어납니다.',
    caution: '덤벨을 바닥까지 내릴 필요는 없습니다. 허리가 말리거나 아픈 범위는 피하고, 의료진의 중량 제한을 우선하세요.',
    links: [['Champion Physical Therapy & Performance 시범', 'https://www.youtube.com/watch?v=kJX3GTJ8TOc']],
  },
  {
    muscles: ['허벅지 앞'], gear: '몸을 지지할 고정물',
    steps: '고정물을 잡고 균형을 맞춥니다. 뒤꿈치가 들리도록 두면서 무릎이 앞으로 가게 하고, 엉덩이를 크게 접지 않은 채 몸을 뒤로 기울입니다. 제어할 수 있는 범위에서 무릎을 펴며 돌아옵니다.',
    caution: '처음부터 깊게 내려가거나 반동을 쓰지 마세요. 무릎에 불편함이 생기면 범위를 억지로 늘리지 말고 중단하세요.',
    links: [['BarBend 동작 설명과 시범', 'https://barbend.com/sissy-squat/']],
  },
  {
    muscles: ['이두'], gear: '프리처 패드 또는 안정적인 경사 벤치, 덤벨',
    steps: '윗팔을 패드에 올리고 손바닥이 위로 향하게 덤벨을 잡습니다. 윗팔을 지지한 채 팔꿈치를 굽혔다가 천천히 되돌립니다.',
    caution: '바닥 구간에서 무게를 떨어뜨리거나 팔꿈치를 억지로 펴지 마세요. 패드가 움직이면 먼저 고정하세요.',
    links: [strengthLog('dumbbell-preacher-curl')],
  },
  {
    muscles: ['가슴'], gear: '인클라인 벤치, 덤벨',
    steps: '경사 벤치에 기대고 발을 바닥에 둡니다. 덤벨을 윗가슴 옆으로 내리면서 손목과 팔꿈치를 정렬한 뒤 위로 밀어 올립니다.',
    caution: '허리를 크게 꺾어 각도를 보상하지 마세요. 어깨 앞쪽이 불편하면 깊이나 벤치 각도를 억지로 늘리지 마세요.',
    links: [strengthLog('dumbbell-incline-press')],
  },
  {
    muscles: ['가슴'], gear: '평벤치, 덤벨',
    steps: '누워서 덤벨을 가슴 위로 들고 팔꿈치를 약간 굽힙니다. 팔꿈치 각도를 대체로 유지하며 양팔을 활 모양으로 벌렸다가 가슴 위로 모읍니다.',
    caution: '가벼운 무게를 사용하고, 어깨 앞쪽이 당기거나 관절이 불편한 깊이까지 내리지 마세요.',
    links: [strengthLog('dumbbell-chest-fly')],
  },
  {
    muscles: ['등'], gear: '평행 손잡이가 있는 철봉',
    steps: '손바닥이 서로 마주 보게 손잡이를 잡습니다. 몸을 흔들지 않고 팔꿈치를 옆구리 쪽으로 당겨 올라간 뒤, 같은 경로로 천천히 내립니다.',
    caution: '턱을 높이려고 목을 꺾거나 다리 반동을 쓰지 마세요. 오버핸드 풀업과는 별개로 기록하세요.',
    links: [['Catalyst Athletics 동작 영상', 'https://www.catalystathletics.com/exercise/864/Neutral-Grip-Pull-Up/']],
  },
  {
    muscles: ['가슴', '삼두'], gear: '흔들리지 않는 평행봉',
    steps: '평행봉을 잡고 팔로 몸을 지지합니다. 팔꿈치를 굽혀 몸을 제어하며 내린 뒤, 봉을 밀어 다시 올라옵니다.',
    caution: '어깨 깊이를 강제로 맞추지 마세요. 어깨 앞쪽에 통증이 생기거나 반동이 필요할 정도면 그 세트를 중단하세요.',
    links: [strengthLog('bar-dip')],
  },
  {
    muscles: ['뒤어깨'], gear: '벤치, 가벼운 덤벨',
    steps: '가슴을 벤치에 대는 버전은 팔을 아래로 늘어뜨린 뒤, 팔꿈치를 약간 굽혀 양팔을 옆으로 펼칩니다. 팔꿈치 각도를 유지하며 천천히 내립니다.',
    caution: '몸통 반동이나 허리 젖힘으로 덤벨을 올리지 마세요. 루틴에서 옆으로 눕는 버전을 사용한다면 아래 옆으로 눕는 시범을 확인하고 동작 조건을 구분해 기록하세요.',
    links: [
      ['ACE 가슴 지지 버전 자세 이미지', 'https://www.acefitness.org/resources/everyone/exercise-library/34/incline-reverse-fly/'],
      ['옆으로 눕는 버전 시범', 'https://weighttraining.guide/exercises/side-lying-dumbbell-rear-delt-raise/'],
    ],
  },
  {
    muscles: ['등'], gear: '인클라인 벤치, 덤벨',
    steps: '가슴을 경사 벤치에 대고 팔을 아래로 늘어뜨립니다. 팔꿈치 각도를 유지한 채 견갑골을 등 가운데로 모았다가 천천히 놓습니다.',
    caution: '팔꿈치를 굽혀 덤벨 로우가 되거나 어깨를 귀 쪽으로 으쓱하지 않도록 작은 범위로 움직입니다.',
    links: [['덤벨 켈소 슈러그 시범', 'https://www.youtube.com/watch?v=zX0c-WIIilk']],
  },
  {
    muscles: ['햄스트링'], gear: '고정 가능한 발목 지지대, 무릎 패드',
    steps: '발목을 단단히 고정하고 무릎을 댑니다. 골반과 몸통의 정렬을 유지하면서 무릎을 축으로 천천히 앞으로 기울입니다. 손으로 바닥을 받아 보조하며 돌아올 수 있습니다.',
    caution: '발목 고정부가 들리거나 밀리면 시작하지 마세요. 낙하 속도를 제어할 수 있는 범위에서 하고, 튕겨 올라오지 마세요.',
    links: [['E3 Rehab 동작 영상 · 2분 03초', 'https://www.youtube.com/watch?v=_e9vFU9-tkc&t=123s']],
  },
  {
    muscles: ['둔근', '햄스트링'], gear: '골반을 지지하고 손잡이를 잡을 수 있는 안정적인 전용 장비',
    steps: '상체와 골반을 받침에 두고 손잡이를 잡습니다. 허리를 꺾기보다 엉덩이 관절에서 다리를 뒤로 들어 올리고, 반동 없이 천천히 내립니다.',
    caution: '허리를 과하게 젖히거나 다리를 휘두르지 마세요. 집에서 안정적으로 고정할 장비가 없거나 허리 불편감이 생기면 해당 종목을 건너뛰세요. 출처는 전용 장비 설명이며 중량 처방은 적용하지 않습니다.',
    links: [['Westside Barbell 전용 장비 설명', 'https://www.westside-barbell.com/blogs/the-blog/louie-simmons-reverse-hyper']],
  },
  {
    muscles: ['옆어깨'], gear: '영상은 덤벨 기준',
    steps: '덤벨 버전은 팔꿈치를 약간 굽힌 채 양팔을 옆으로 들어 올렸다가 제어하며 내립니다. 어깨가 편한 높이까지만 올립니다.',
    caution: '몸통을 흔들거나 어깨를 으쓱해 들어 올리지 마세요. 밴드 등 다른 장비를 사용하면 동작 조건을 함께 기록하세요.',
    links: [strengthLog('dumbbell-lateral-raise')],
  },
];

export function exerciseGuide(exerciseId) {
  if (!/^exercise-\d+$/.test(exerciseId)) return null;
  return defaults[Number(exerciseId.slice(9))] ?? null;
}

export function weeklyMuscleSets(routines, sessions) {
  const totals = new Map();
  function add(rows, key, getSets) {
    for (const row of rows) {
      const sets = getSets(row);
      if (!sets) continue;
      const muscles = exerciseGuide(row.exerciseId)?.muscles ?? ['미분류 종목'];
      for (const muscle of muscles) {
        if (!totals.has(muscle)) totals.set(muscle, { muscle, planned:0, actual:0 });
        totals.get(muscle)[key] += sets;
      }
    }
  }
  routines.filter(routine => routine.day != null).forEach(routine => add(routine.rows, 'planned', row => row.sets));
  sessions.forEach(session => add(session.rows, 'actual', workCount));
  return [...totals.values()].sort((left,right) => right.actual - left.actual ||
    right.planned - left.planned || left.muscle.localeCompare(right.muscle,'ko'));
}
