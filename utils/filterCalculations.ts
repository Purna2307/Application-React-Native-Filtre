import { Face } from 'react-native-vision-camera-face-detector';
import { FilterConfig, FilterPosition } from '../types';

export const calculateFilterPosition = (
  face: Face,
  config: FilterConfig
): FilterPosition | null => {
  const { anchor, scaleFactor, heightRatio, verticalAlign } = config;

  const leftEye = face.landmarks?.LEFT_EYE;
  const rightEye = face.landmarks?.RIGHT_EYE;
  const noseBase = face.landmarks?.NOSE_BASE;

  const hasEyeLandmarks = !!leftEye && !!rightEye;
  const eyeDistance = hasEyeLandmarks
    ? Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y)
    : face.bounds.width * 0.42;
  const faceWidthBase = face.bounds.width * 0.54;
  const sizeBase = Math.max(eyeDistance, faceWidthBase);

  const filterWidth = sizeBase * scaleFactor;
  const filterHeight = filterWidth * heightRatio;

  const centerX = hasEyeLandmarks
    ? (leftEye.x + rightEye.x) / 2
    : face.bounds.x + face.bounds.width / 2;

  let anchorY: number;
  if (hasEyeLandmarks) {
    if (anchor === 'eyes') {
      anchorY = (leftEye.y + rightEye.y) / 2;
    } else {
      anchorY = noseBase?.y ?? leftEye.y;
    }
  } else {
    if (anchor === 'eyes') {
      anchorY = face.bounds.y + face.bounds.height * 0.38;
    } else {
      anchorY = face.bounds.y + face.bounds.height * 0.58;
    }
  }

  const left = centerX - (filterWidth / 2);
  const top = anchorY - (filterHeight * verticalAlign);

  return {
    left,
    top,
    width: filterWidth,
    height: filterHeight,
  };
};