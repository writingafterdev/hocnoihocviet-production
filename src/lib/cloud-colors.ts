/** The colours a student can give their cloud avatar: brand blue (the default), tomato, sun, leaf and blush. */
export const CLOUD_COLORS = [
  { id: 'brand', label: 'Xanh', swatch: '#2F62C4' },
  { id: 'tomato', label: 'Cam đỏ', swatch: '#FF5C33' },
  { id: 'sun', label: 'Vàng', swatch: '#FFC73C' },
  { id: 'leaf', label: 'Xanh lá', swatch: '#2D881A' },
  { id: 'blush', label: 'Hồng', swatch: '#FFA0C1' },
] as const;
export type CloudColor = (typeof CLOUD_COLORS)[number]['id'];
export const isCloudColor = (v: unknown): v is CloudColor => CLOUD_COLORS.some((c) => c.id === v);
