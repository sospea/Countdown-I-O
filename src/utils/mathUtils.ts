import * as THREE from 'three';

export function isInSevenShape(x: number, y: number): boolean {
  // Translate grid coordinates to relative bounding boxes for a "7"
  // Top bar: wide horizontal
  if (y > 3 && y <= 5 && x >= -4 && x <= 4) return true;
  // Diagonal segment
  const diagonalCenter = (y - 4) * 0.5 + 3; // Approx slope
  if (y >= -5 && y <= 3) {
    if (x > diagonalCenter - 1.5 && x < diagonalCenter + 1.5) {
      return true;
    }
  }
  return false;
}

export function generateThreePoints(count: number): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const isTop = Math.random() > 0.5;
    
    let angle, r, x, y;
    
    if (isTop) {
      // Top curve from -Math.PI/2 (bottom center) to Math.PI * 0.85 (top left)
      angle = -Math.PI / 2 + Math.random() * (Math.PI * 1.35); 
      r = 3.0 + Math.random() * 0.8;
      x = Math.cos(angle) * r;
      y = Math.sin(angle) * r;
      y += 3.0; // Top center
    } else {
      // Bottom curve from Math.PI/2 (top center) down to -Math.PI * 0.85 (bottom left)
      angle = Math.PI / 2 - Math.random() * (Math.PI * 1.35);
      r = 3.0 + Math.random() * 0.8;
      x = Math.cos(angle) * r;
      y = Math.sin(angle) * r;
      y -= 3.0; // Bottom center
    }

    x += (Math.random() - 0.5) * 0.6;
    y += (Math.random() - 0.5) * 0.6;
    const z = (Math.random() - 0.5) * 2;
    
    points.push(new THREE.Vector3(x, y, z));
  }
  return points;
}
