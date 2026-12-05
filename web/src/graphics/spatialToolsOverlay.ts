import * as THREE from 'three';

export type Vec3Tuple = readonly [number, number, number];

export interface ProjectedPoint2D {
  readonly x: number;
  readonly y: number;
  readonly visible: boolean;
}

export function projectWorldToViewport(
  worldPos: Vec3Tuple,
  camera: THREE.Camera,
  viewportWidth: number,
  viewportHeight: number,
  scratch: THREE.Vector3,
  marginPx = 24,
): ProjectedPoint2D {
  scratch.set(worldPos[0], worldPos[1], worldPos[2]);
  scratch.project(camera);

  const behindCamera = scratch.z > 1 || scratch.z < -1;
  const x = (scratch.x * 0.5 + 0.5) * viewportWidth;
  const y = (-scratch.y * 0.5 + 0.5) * viewportHeight;
  const visible =
    !behindCamera &&
    x >= -marginPx &&
    x <= viewportWidth + marginPx &&
    y >= -marginPx &&
    y <= viewportHeight + marginPx;

  return { x, y, visible };
}
