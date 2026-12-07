import { caffeinePlan, caffeineQuery, defaultCaffeine, restoreCaffeine } from './caffeine.js'
import { napPlan, napQuery, restoreNap } from './nap.js'
import { debtQuery, restoreDebt, sleepDebtPlan } from './debt.js'
import { allnighterPlan, allnighterQuery, restoreAllnighter } from './allnighter.js'
import { shiftPlan, restoreShift, shiftQuery } from './shift.js'
import { hetjePlan, hetjeQuery, restoreHetje } from './hetje.js'

const sleepGuides = [
  { title: '시차 적응법', text: '도착지 시간에 맞춰 식사와 수면 시간을 정해 보세요. 이동 전부터 일정에 맞춰 잠드는 시각을 조금씩 옮기면 한 번에 바꿔야 하는 폭을 줄일 수 있어요.', source: 'https://www.cdc.gov/yellow-book/hcp/travel-air-sea/jet-lag-disorder.html', credit: 'CDC' },
  { title: '귀국 후 첫 주 루틴', text: '한국 시간으로 기상 시각을 정하고 식사와 가벼운 활동도 그 시간표에 맞춰 보세요. 밤에 잠들기 어렵다면 낮에 길게 자는 일을 피하고, 필요할 때는 짧게 쉬세요.', source: 'https://www.nhs.uk/conditions/jet-lag/', credit: 'NHS' },
  { title: '아침 햇빛', text: '기상한 뒤 해가 떠 있다면 잠깐 밖에 나가 보세요. 아직 어두우면 해가 뜬 뒤로 산책을 잡아도 좋아요. 실제 여행에서는 이동 방향과 시차에 따라 빛을 쬐기 좋은 시간이 달라져요.', source: 'https://www.cdc.gov/yellow-book/hcp/travel-air-sea/jet-lag-disorder.html', credit: 'CDC' },
  { title: '수면 위생', text: '일어나는 시간을 일정하게 유지해 보세요. 잠자기 전에는 화면 밝기와 실내 조명을 낮추고, 저녁에는 카페인을 피하세요. 침실은 조용하고 어둡게 유지하세요.', source: 'https://www.cdc.gov/sleep/about/index.html', credit: 'CDC' },
]

export const series = {
  body: {
    no: '01', name: '수면시차 계산기', icon: '✦', sub: '내 몸 시차 판독 · 복귀 플랜',
    code: ['ICN', '↗', 'KST'], kicker: 'BODY · JET LAG',
    blurb: '내 몸은 지금 어느 시간대에 있을까?',
    guideTitle: '수면시차 가이드',
    guides: sleepGuides,
  },
  travel: {
    no: '02', name: '여행 시차 준비', icon: '↗', sub: '23개 도시 · 출국 전 플랜',
    code: ['ICN', '↗', 'OUT'], kicker: 'TRAVEL · JET LAG',
    blurb: '가고 싶은 도시의 현지 리듬을 한국 시간으로 미리 맞춰 보세요.',
    guideTitle: '수면시차 가이드',
    guides: sleepGuides,
  },
  caffeine: {
    no: '03', name: '카페인 컷오프', icon: '◑', sub: '반감기 5시간 · 마지막 커피 마지노선',
    code: ['T½', '·', '5H'], kicker: 'CAFFEINE · CUTOFF',
    blurb: '오늘 밤 잠들려면 몇 시까지 마셔야 할까?',
    disclaimer: '반감기 5시간 기준의 생활 계산입니다. 카페인 대사 속도는 사람마다 달라 의학적 진단이 아닙니다.',
    guides: [
      { title: '카페인 반감기', text: '카페인은 몸에서 절반이 빠져나가는 데 평균 5시간 안팎이 걸리고, 사람에 따라 2~10시간까지 차이가 납니다. 그래서 오후에 마신 커피도 자정 무렵까지 남습니다.', source: 'https://www.bhf.org.uk/informationsupport/heart-matters-magazine/nutrition/ask-the-expert/how-much-caffeine', credit: 'British Heart Foundation' },
      { title: '잠들기 전 카페인', text: '카페인 100mg 한 번만으로도 잠자기 가까운 시간에 마시면 수면 시간과 양상이 달라질 수 있다고 평가됩니다. 잠이 얕다고 느낀다면 마지막 섭취 시각을 먼저 앞당겨 보세요.', source: 'https://www.efsa.europa.eu/en/topics/topic/caffeine', credit: 'EFSA' },
    ],
  },
  nap: {
    no: '04', name: '낮잠 골든타임', icon: '☾', sub: '수면 관성 회피 · 최적 기상 알람',
    code: ['NAP', '·', '25M'], kicker: 'NAP · GOLDEN WINDOW',
    blurb: '얕게 자고 개운하게 깨는 낮잠 시간을 계산해요.',
    disclaimer: '수면 단계는 일반적인 한 사이클을 가정한 참고 값입니다. 실제 단계와 관성은 개인차가 큽니다.',
    guides: [
      { title: '20분 파워냅', text: '20분 안팎의 짧은 낮잠은 깊은 잠에 들어가기 전에 깨기 때문에 일어난 뒤 몽롱함이 적고 각성에 도움이 됩니다.', source: 'https://www.sleepfoundation.org/napping', credit: 'Sleep Foundation' },
      { title: '수면 관성', text: '깊은 잠에서 갑자기 깨면 15~30분쯤 멍하고 판단이 느려집니다. 90분 낮잠은 한 사이클을 끝내 그 구간을 피하는 방법이에요.', source: 'https://www.sleepfoundation.org/how-sleep-works/sleep-inertia', credit: 'Sleep Foundation' },
    ],
  },
  debt: {
    no: '05', name: '수면 빚 계산기', icon: '≡', sub: '누적 피로 정산 · 주말 복구 플랜',
    code: ['DEBT', '·', 'Σ'], kicker: 'SLEEP · DEBT',
    blurb: '이번 주에 몸이 빌려 쓴 잠을 정산해요.',
    disclaimer: '평일 부족분을 단순 합산한 생활 계산입니다. 실제 회복 속도는 나이·건강 상태에 따라 다릅니다.',
    guides: [
      { title: '수면 부족은 쌓인다', text: '며칠 이어서 부족하게 자면 반응 속도와 집중력이 계속 떨어집니다. 하루 몰아자기로 하루치를 갚을 수는 있어도 누적분 전체가 한 번에 사라지지는 않습니다.', source: 'https://www.nhlbi.nih.gov/health/sleep-deprivation', credit: 'NHLBI' },
      { title: '주말 보충의 한계', text: '주말에 늦잠을 자면 부족분을 일부 갚을 수 있지만, 기상 시각을 크게 늦추면 월요일 리듬이 밀립니다. 하루 1~2시간 안쪽의 보충이 무난해요.', source: 'https://www.cdc.gov/sleep/about/index.html', credit: 'CDC' },
    ],
  },
  allnighter: {
    no: '06', name: '밤샘 생존 계산기', icon: '◉', sub: '각성 한계 판독 · 최소 회복 수면',
    code: ['⏱', '·', 'LIMIT'], kicker: 'ALL-NIGHTER · LIMIT',
    blurb: '얼마나 버티는지, 어디가 위험한지 미리 봐요.',
    disclaimer: '각성 시간과 수행 저하의 참고 지표입니다. 운전·기계 조작 같은 위험한 일은 계산과 무관하게 피하세요.',
    guides: [
      { title: '17시간 ≈ 알코올 0.05%', text: '밤을 새워 17시간 넘게 깨어 있으면 혈중알코올 0.05% 정도와 비슷한 수행 저하가 나타났다는 소규모 연구가 있습니다. 24시간이면 0.10% 수준으로 봅니다.', source: 'https://www.nature.com/articles/40775', credit: 'Nature' },
      { title: '미세수면', text: '오래 깨어 있으면 몇 초씩 순간적으로 잠드는 미세수면이 생깁니다. 새벽 3~5시처럼 몸이 가장 처지는 시간대에는 특히 조심해야 해요.', source: 'https://www.cdc.gov/niosh/work-hour-training-for-nurses/longshifts.html', credit: 'NIOSH' },
    ],
  },
  shift: {
    no: '07', name: '교대·야간 적응', icon: '⇄', sub: '야간 근무·알바 · 낮 수면 시간표',
    code: ['☾', '·', '8H'], kicker: 'SHIFT · NIGHT',
    blurb: '밤에 일하는 동안 낮에 언제 자야 할지 정리해요.',
    disclaimer: '일반적인 교대근무 수면 위생을 바탕으로 한 시간표입니다. 근무 형태와 건강 상태에 따라 조정하세요.',
    guides: [
      { title: '퇴근길 빛 관리', text: '야간 근무 후 아침 햇빛을 많이 쬐면 몸이 낮으로 넘어가 낮잠이 얕아집니다. 퇴근길 선글라스와 암막 커튼이 도움이 됩니다.', source: 'https://www.cdc.gov/niosh/work-hour-training-for-nurses/longshifts.html', credit: 'NIOSH' },
      { title: '낮 수면은 나눠서', text: '낮잠은 소음·빛 때문에 짧아지기 쉽습니다. 퇴근 직후 긴 블록을 자고, 출근 전에 짧게 한 번 더 자는 쪽이 총 수면을 채우기 좋아요.', source: 'https://www.sleepfoundation.org/shift-work-disorder', credit: 'Sleep Foundation' },
    ],
  },
}

series.hetje = {
  no: '08', name: '했제와 그랬제', icon: '⇅', sub: '롱·숏 레버리지 · 했제 그랬제 판독',
  code: ['±', '·', 'X100'], kicker: 'HETJE · GEURAETJE',
  blurb: '과자집까지 갈 수 있을까? 롱·숏 레버리지로 오늘의 숲을 판독해요.',
  guideTitle: '했제와 그랬제 가이드',
  disclaimer: '레버리지 손익을 단순 계산한 참고용 도구입니다. 유지증거금·수수료·펀딩비·슬리피지는 반영하지 않으며, 투자 권유가 아닙니다.',
  guides: [
    { title: '레버리지는 손실도 같은 배수', text: '10배 레버리지는 가격이 10% 오르면 원금의 100%를 벌지만, 10% 내리면 원금 전부를 잃습니다. 방향이 반대로 가면 이익과 손실이 똑같은 속도로 커져요.', source: 'https://www.investor.gov/introduction-investing/investing-basics/glossary/margin', credit: 'Investor.gov' },
    { title: '청산과 마진콜', text: '담보가 일정 수준 아래로 내려가면 거래소가 추가 입금을 요구하거나 포지션을 강제로 정리합니다. 빵가루를 다 잃기 전에 오븐 문이 닫히는 셈이에요.', source: 'https://www.finra.org/investors/insights/margin-calls', credit: 'FINRA' },
  ],
}

export const toolKeys = Object.keys(series)

export function restoreToolKey(search) {
  const key = new URLSearchParams(search).get('tool')
  return key && Object.hasOwn(series, key) ? key : 'body'
}

export const calculators = {
  caffeine: {
    defaults: defaultCaffeine,
    restore: restoreCaffeine,
    query: caffeineQuery,
    compute: caffeinePlan,
  },
  nap: { restore: restoreNap, query: napQuery, compute: napPlan },
  debt: { restore: restoreDebt, query: debtQuery, compute: sleepDebtPlan },
  allnighter: { restore: restoreAllnighter, query: allnighterQuery, compute: allnighterPlan },
  shift: { restore: restoreShift, query: shiftQuery, compute: shiftPlan },
  hetje: { restore: restoreHetje, query: hetjeQuery, compute: hetjePlan },
}

export const calcKeys = Object.keys(calculators)

export function restoreCalcs(search) {
  return Object.fromEntries(calcKeys.map((key) => [key, calculators[key].restore(search)]))
}
