// 1장에서 쓰는 자리들. 집 좌표(m). 안방은 거실 동쪽 벽 뒤의 빈 곳에 새로 짓는다
export const DOOR = { x0: 10.2, x1: 11.0, zo: -5.2, zi: -5.08, h: 2.05 };
export const ROOM = { x0: 9.78, x1: 13.2, z0: -5.08, z1: -1.3 };
export const BED = { x0: 11.55, x1: 13.12, z0: -3.45, z1: -1.36, h: 0.24 };
export const TENT = { x0: 4.84, x1: 6.94, z0: -6.5, z1: -5.3, g0: -6.2, g1: -5.62, gh: 0.17 };
export const DOCK = { x: 12.88, z: -6.22, h: -Math.PI / 2 };
export const CHAIR = { x: 7.45, z: -6.55, y: 0.46 }; // 옮겨 놓은 의자
export const CATBED = { x: 7.15, z: -3.5, y: 0.06 }; // 사장님 방석
// 화장실: 복도 남쪽 벽의 문 뒤. 충전대 바로 옆이다
export const BDOOR = { x0: 11.9, x1: 12.7, zo: -6.5, zi: -6.62, h: 2.05 };
export const BATH = { x0: 10.9, x1: 13.1, z0: -8.05, z1: -6.62 };
export const TABLE = { x: 5.95, z: -3.62, w: 0.95, d: 0.58, h: 0.3 }; // 저녁 상
export const BOX = { x: 12.1, z: -2.2 }; // 침대 밑 상자
export const CARD = { x: 13.13, z: -2.35 }; // 뜯긴 조각이 기댄 벽
export const KID = { x: 5.42, z: -5.9 }; // 이불 밑에서 건우가 앉은 자리
export const inTent = (x, z) => x > TENT.x0 && x < TENT.x1 - 0.06 && z > TENT.z0 && z < TENT.z1;
export const inRoom = (x, z) => x > ROOM.x0 && x < ROOM.x1 && z > DOOR.zi && z < ROOM.z1;
// 안방 문 앞 (복도 쪽 바닥)
export const atDoor = (x, z) => x > DOOR.x0 - 0.2 && x < DOOR.x1 + 0.2 && z < DOOR.zo + 0.04 && z > -6.12;
export const nearDoor = (x, z, d = 0.95) => z < DOOR.zo + 0.1 && Math.hypot(x - 10.6, z + 5.3) < d;
export const P = {
  desk: [11.2, -4.2],
  inDoor: [10.62, -4.62],
  sill: [10.62, -5.14],
  outDoor: [10.52, -5.72],
  mouth: [9.35, -5.86],
  kit: [8.55, -6.55],
  sink: [7.95, -7.12],
  mid: [8.76, -4.35],
  low: [8.1, -2.95],
  sofa: [5.62, -2.35],
  hall: [12.2, -5.75],
  kidDoor: [4.3, -2.85],
  kidIn: [3.2, -2.85],
  wipe: [7.04, -4.95],
  bath: [12.25, -6.05],
  bathIn: [12.25, -7.1],
  gap: [7.4, -5.9],
};
export const inBath = (x, z) => x > BATH.x0 && x < BATH.x1 && z > BATH.z0 && z < BDOOR.zi;
export const inKid = (x, z) => x < 3.7 && z > -3.6;
