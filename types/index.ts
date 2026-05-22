export type AnchorPoint = 'eyes' | 'nose' | 'mouth';

export interface FilterConfig {
  id: string;
  label: string;
  image?: any;
  opacity?: number;
  anchor: AnchorPoint;
  scaleFactor: number;
  heightRatio: number;
  verticalAlign: number;
}

export interface FilterPosition {
  left: number;
  top: number;
  width: number;
  height: number;
}
