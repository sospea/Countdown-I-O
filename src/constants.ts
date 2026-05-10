/**
 * Cinematic theme assets and configuration
 */
export const SCENES = {
  NATURE: [
    { 
      url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=2070&auto=format&fit=crop", 
      label: "Meandering River Ridge",
      coord: "46.2044° N, 6.1432° E"
    },
    { 
      url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=2070&auto=format&fit=crop", 
      label: "Glacial Crevasse Network",
      coord: "27.9881° N, 86.9250° E"
    },
  ],
  URBAN: [
    { 
      url: "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?q=80&w=2113&auto=format&fit=crop", 
      label: "Megacity Grid Alpha",
      coord: "35.6762° N, 139.6503° E"
    },
    { 
      url: "https://images.unsplash.com/photo-1514565131-fce0801e5785?q=80&w=2156&auto=format&fit=crop", 
      label: "Logistic Hub Beta",
      coord: "40.7128° N, 74.0060° W"
    },
  ],
  SPACE: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=2072&auto=format&fit=crop",
  DYSON: "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?q=80&w=2072&auto=format&fit=crop",
};

export type ScenePhase = 'NATURE' | 'URBAN' | 'KESSLER' | 'DYSON';

export const getPhase = (count: number): ScenePhase => {
  if (count >= 8) return 'NATURE';
  if (count >= 6) return 'URBAN';
  if (count >= 1) return 'KESSLER';
  return 'DYSON';
};
