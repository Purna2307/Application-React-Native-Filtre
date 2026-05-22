import React, { memo, useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { FilterConfig } from '../types';
import { calculateFilterPosition } from '../utils/filterCalculations';

const toNearestAngle = (nextAngle: number, referenceAngle: number) => {
  let adjusted = nextAngle;

  while (adjusted - referenceAngle > 180) {
    adjusted -= 360;
  }

  while (adjusted - referenceAngle < -180) {
    adjusted += 360;
  }

  return adjusted;
};

const limitStep = (target: number, current: number, maxStep: number) => {
  const diff = target - current;
  if (Math.abs(diff) <= maxStep) {
    return target;
  }

  return current + Math.sign(diff) * maxStep;
};

interface FilterRendererProps {
  face: any | null;
  activeFilter: FilterConfig;
  filterOpacity: number;
  isLandscape: boolean;
}

export const FilterRenderer = memo(({ 
  face, 
  activeFilter, 
  filterOpacity,
  isLandscape,
}: FilterRendererProps) => {
  const shouldRender = !!face && activeFilter.id !== 'none' && !!activeFilter.image;
  const pos = shouldRender ? calculateFilterPosition(face, activeFilter) : null;

  const targetLeft = pos?.left ?? 0;
  const targetTop = pos?.top ?? 0;
  const targetWidth = pos?.width ?? 0;
  const targetHeight = pos?.height ?? 0;
  const leftEye = face?.landmarks?.LEFT_EYE;
  const rightEye = face?.landmarks?.RIGHT_EYE;
  const mouthBottom = face?.landmarks?.MOUTH_BOTTOM;
  const noseBase = face?.landmarks?.NOSE_BASE;
  const eyeRoll = leftEye && rightEye
    ? (() => {
        const eyeDx = rightEye.x - leftEye.x;
        const eyeDy = rightEye.y - leftEye.y;
        const baseAngle = (Math.atan2(eyeDy, eyeDx) * 180) / Math.PI;
        const anchorPoint = mouthBottom ?? noseBase;

        if (!anchorPoint) {
          return baseAngle;
        }

        const eyesCenterX = (leftEye.x + rightEye.x) / 2;
        const eyesCenterY = (leftEye.y + rightEye.y) / 2;
        const downVectorX = -eyeDy;
        const downVectorY = eyeDx;
        const faceVectorX = anchorPoint.x - eyesCenterX;
        const faceVectorY = anchorPoint.y - eyesCenterY;
        const isUpsideDown = (downVectorX * faceVectorX) + (downVectorY * faceVectorY) < 0;

        return isUpsideDown ? baseAngle + 180 : baseAngle;
      })()
    : null;
  const rawTargetRoll = eyeRoll ?? face?.rollAngle ?? 0;

  const leftAnim = useRef(new Animated.Value(targetLeft)).current;
  const topAnim = useRef(new Animated.Value(targetTop)).current;
  const widthAnim = useRef(new Animated.Value(targetWidth)).current;
  const heightAnim = useRef(new Animated.Value(targetHeight)).current;
  const prevTargetBoxRef = useRef<{ left: number; top: number; width: number; height: number } | null>(null);
  const prevTargetRollRef = useRef<number | null>(null);
  const targetRoll = prevTargetRollRef.current == null
    ? rawTargetRoll
    : toNearestAngle(rawTargetRoll, prevTargetRollRef.current);
  const rollAnim = useRef(new Animated.Value(targetRoll)).current;
  const hasInitRef = useRef(false);

  useEffect(() => {
    if (!pos) {
      return;
    }

    if (!hasInitRef.current) {
      leftAnim.setValue(targetLeft);
      topAnim.setValue(targetTop);
      widthAnim.setValue(targetWidth);
      heightAnim.setValue(targetHeight);
      rollAnim.setValue(targetRoll);
      prevTargetBoxRef.current = {
        left: targetLeft,
        top: targetTop,
        width: targetWidth,
        height: targetHeight,
      };
      prevTargetRollRef.current = targetRoll;
      hasInitRef.current = true;
      return;
    }

    const prevBox = prevTargetBoxRef.current;
    const positionDelta = prevBox
      ? Math.hypot(targetLeft - prevBox.left, targetTop - prevBox.top)
      : 0;
    const sizeDelta = prevBox
      ? Math.abs(targetWidth - prevBox.width) + Math.abs(targetHeight - prevBox.height)
      : 0;
    const prevRoll = prevTargetRollRef.current ?? targetRoll;
    const stepLimitedTargetRoll = isLandscape
      ? limitStep(targetRoll, prevRoll, 12)
      : targetRoll;
    const rollDelta = Math.abs(stepLimitedTargetRoll - prevRoll);

    if (positionDelta > 44 || sizeDelta > 36 || rollDelta > 22) {
      leftAnim.setValue(targetLeft);
      topAnim.setValue(targetTop);
      widthAnim.setValue(targetWidth);
      heightAnim.setValue(targetHeight);
      rollAnim.setValue(stepLimitedTargetRoll);
      prevTargetBoxRef.current = {
        left: targetLeft,
        top: targetTop,
        width: targetWidth,
        height: targetHeight,
      };
      prevTargetRollRef.current = stepLimitedTargetRoll;
      return;
    }

    const duration = positionDelta > 18 || sizeDelta > 14 || rollDelta > 10 ? 16 : 26;

    leftAnim.stopAnimation();
    topAnim.stopAnimation();
    widthAnim.stopAnimation();
    heightAnim.stopAnimation();
    rollAnim.stopAnimation();

    Animated.parallel([
      Animated.timing(leftAnim, { toValue: targetLeft, duration, useNativeDriver: false }),
      Animated.timing(topAnim, { toValue: targetTop, duration, useNativeDriver: false }),
      Animated.timing(widthAnim, { toValue: targetWidth, duration, useNativeDriver: false }),
      Animated.timing(heightAnim, { toValue: targetHeight, duration, useNativeDriver: false }),
      Animated.timing(rollAnim, { toValue: stepLimitedTargetRoll, duration, useNativeDriver: false }),
    ]).start();

    prevTargetBoxRef.current = {
      left: targetLeft,
      top: targetTop,
      width: targetWidth,
      height: targetHeight,
    };
    prevTargetRollRef.current = stepLimitedTargetRoll;
  }, [heightAnim, isLandscape, leftAnim, pos, rollAnim, targetHeight, targetLeft, targetRoll, targetTop, targetWidth, topAnim, widthAnim]);

  if (!pos || !shouldRender) {
    return null;
  }

  const rotateInterpolate = rollAnim.interpolate({
    inputRange: [-1080, 1080],
    outputRange: ['-1080deg', '1080deg'],
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={styles.container}>
        <Animated.Image
          source={activeFilter.image}
          style={{
            position: 'absolute',
            left: leftAnim,
            top: topAnim,
            width: widthAnim,
            height: heightAnim,
            opacity: filterOpacity,
            transform: [{ rotate: rotateInterpolate }],
          }}
          resizeMode="contain"
        />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});