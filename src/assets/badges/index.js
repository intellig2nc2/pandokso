// 08 했제와 그랬제 — 7종 등급 배지.
// 배지 PNG는 #0D1117 사각 배경을 투명하게 뺀 512×512 파일이고,
// 여기 적힌 육각형 좌표로 프레임 바깥 장식만 잘라 낸다(웹은 CSS clip-path, 스토리는 Canvas clip).
import humanSrc from './human-indicator.png'
import antSrc from './ant.png'
import citizenSrc from './citizen.png'
import beastSrc from './beast.png'
import whaleSrc from './whale.png'
import forcesSrc from './forces.png'
import godSrc from './god.png'

// [x, y] 0~1 정규화 좌표. 위 꼭짓점 → 오른쪽 위 → 오른쪽 아래 → 아래 꼭짓점 → 왼쪽 아래 → 왼쪽 위.
export const badges = {
  human: {
    src: humanSrc,
    hex: [[0.5008, 0.034], [0.8995, 0.2642], [0.8995, 0.7246], [0.5008, 0.9548], [0.1021, 0.7246], [0.1021, 0.2642]],
  },
  ant: {
    src: antSrc,
    hex: [[0.5012, 0.0659], [0.874, 0.2812], [0.874, 0.7117], [0.5012, 0.9269], [0.1284, 0.7117], [0.1284, 0.2812]],
  },
  citizen: {
    src: citizenSrc,
    hex: [[0.5, 0.0624], [0.8644, 0.2728], [0.8644, 0.6937], [0.5, 0.9041], [0.1356, 0.6937], [0.1356, 0.2728]],
  },
  beast: {
    src: beastSrc,
    hex: [[0.5008, 0.0529], [0.9011, 0.284], [0.9011, 0.7463], [0.5008, 0.9774], [0.1005, 0.7463], [0.1005, 0.284]],
  },
  whale: {
    src: whaleSrc,
    hex: [[0.4996, 0.0381], [0.9027, 0.2709], [0.9027, 0.7363], [0.4996, 0.9691], [0.0965, 0.7363], [0.0965, 0.2709]],
  },
  force: {
    src: forcesSrc,
    hex: [[0.4996, 0.0445], [0.8947, 0.2727], [0.8947, 0.7289], [0.4996, 0.9571], [0.1045, 0.7289], [0.1045, 0.2727]],
  },
  god: {
    src: godSrc,
    hex: [[0.4996, 0.0386], [0.8995, 0.2695], [0.8995, 0.7313], [0.4996, 0.9622], [0.0997, 0.7313], [0.0997, 0.2695]],
  },
}

export function badgeFor(id) {
  return badges[id] ?? badges.citizen
}

export function hexClipPath(hex) {
  const points = hex.map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`)
  return `polygon(${points.join(', ')})`
}
