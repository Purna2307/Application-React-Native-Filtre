import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Image, PanResponder, Pressable, Text, View } from 'react-native';

export interface StickerItem {
  id: string;
  kind: 'emoji' | 'image';
  value: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  zIndex: number;
}

interface DraggableStickerProps {
  item: StickerItem;
  imageSource: any;
  isSelected: boolean;
  showSelectionUI?: boolean;
  onSelect: (id: string) => void;
  onRemove?: (id: string) => void;
  onChange: (id: string, patch: Partial<StickerItem>) => void;
  onGestureStart?: () => void;
  onGestureEnd?: () => void;
}

const clampScale = (scale: number) => Math.max(0.35, Math.min(2.8, scale));

const getDistance = (touches: any[]) => {
  if (!touches || touches.length < 2) return 1;
  const first = touches[0];
  const second = touches[1];
  return Math.hypot(second.pageX - first.pageX, second.pageY - first.pageY);
};

const getAngle = (touches: any[]) => {
  if (!touches || touches.length < 2) return 0;
  const first = touches[0];
  const second = touches[1];
  return Math.atan2(second.pageY - first.pageY, second.pageX - first.pageX);
};

export const DraggableSticker = memo(({
  item,
  imageSource,
  isSelected,
  showSelectionUI = true,
  onSelect,
  onRemove,
  onChange,
  onGestureStart,
  onGestureEnd,
}: DraggableStickerProps) => {
  const latestItemRef = useRef(item);
  const touchModeRef = useRef<'single' | 'multi' | null>(null);
  const singleAnchorRef = useRef({
    x: item.x,
    y: item.y,
    touchX: 0,
    touchY: 0,
  });
  const gestureStartRef = useRef({
    x: item.x,
    y: item.y,
    scale: item.scale,
    rotation: item.rotation,
    distance: 1,
    angle: 0,
    multiTouch: false,
  });

  useEffect(() => {
    latestItemRef.current = item;
  }, [item]);

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (event) => {
      const current = latestItemRef.current;
      const touches = event.nativeEvent.touches;
      const isMultiTouch = touches.length >= 2;
      const firstTouch = touches[0];

      gestureStartRef.current = {
        x: current.x,
        y: current.y,
        scale: current.scale,
        rotation: current.rotation,
        distance: isMultiTouch ? getDistance(touches) : 1,
        angle: isMultiTouch ? getAngle(touches) : 0,
        multiTouch: isMultiTouch,
      };

      touchModeRef.current = isMultiTouch ? 'multi' : 'single';
      singleAnchorRef.current = {
        x: current.x,
        y: current.y,
        touchX: firstTouch?.pageX ?? 0,
        touchY: firstTouch?.pageY ?? 0,
      };

      onSelect(current.id);
      onGestureStart?.();
    },
    onPanResponderMove: (event) => {
      const current = latestItemRef.current;
      const touches = event.nativeEvent.touches;

      if (touches.length >= 2) {
        if (touchModeRef.current !== 'multi') {
          gestureStartRef.current = {
            ...gestureStartRef.current,
            scale: current.scale,
            rotation: current.rotation,
            distance: getDistance(touches),
            angle: getAngle(touches),
            multiTouch: true,
          };
          touchModeRef.current = 'multi';
        }

        const distance = getDistance(touches);
        const angle = getAngle(touches);
        const distanceRatio = distance / (gestureStartRef.current.distance || 1);
        const nextScale = clampScale(gestureStartRef.current.scale * distanceRatio);
        const nextRotation = gestureStartRef.current.rotation + (angle - gestureStartRef.current.angle);

        onChange(item.id, {
          scale: nextScale,
          rotation: nextRotation,
        });
        return;
      }

      const firstTouch = touches[0];

      if (!firstTouch) {
        return;
      }

      if (touchModeRef.current !== 'single') {
        touchModeRef.current = 'single';
        singleAnchorRef.current = {
          x: current.x,
          y: current.y,
          touchX: firstTouch.pageX,
          touchY: firstTouch.pageY,
        };
      }

      const nextX = singleAnchorRef.current.x + (firstTouch.pageX - singleAnchorRef.current.touchX);
      const nextY = singleAnchorRef.current.y + (firstTouch.pageY - singleAnchorRef.current.touchY);

      onChange(current.id, {
        x: nextX,
        y: nextY,
      });
    },
    onPanResponderRelease: () => {
      touchModeRef.current = null;
      onGestureEnd?.();
    },
    onPanResponderTerminate: () => {
      touchModeRef.current = null;
      onGestureEnd?.();
    },
    onPanResponderTerminationRequest: () => false,
  }), [onChange, onGestureEnd, onGestureStart, onSelect]);

  return (
    <View
      {...panResponder.panHandlers}
      style={{
        position: 'absolute',
        left: item.x,
        top: item.y,
        zIndex: item.zIndex,
      }}
    >
      <View
        style={{
          transform: [
            { scale: item.scale },
            { rotate: `${item.rotation}rad` },
          ],
        }}
      >
        <View
          style={{
            padding: 6,
            borderWidth: isSelected && showSelectionUI ? 1.2 : 0,
            borderColor: 'rgba(255,255,255,0.75)',
            borderRadius: item.kind === 'emoji' ? 14 : 12,
            backgroundColor: isSelected && showSelectionUI ? 'rgba(0,0,0,0.14)' : 'transparent',
          }}
        >
          {item.kind === 'emoji' ? (
            <Text
              style={{
                fontSize: 56,
              }}
            >
              {item.value}
            </Text>
          ) : (
            <Image
              source={imageSource}
              resizeMode="contain"
              style={{
                width: 120,
                height: 120,
              }}
            />
          )}
        </View>

        {isSelected && showSelectionUI && !!onRemove && (
          <Pressable
            onPress={() => onRemove(item.id)}
            style={{
              position: 'absolute',
              right: -10,
              top: -10,
              width: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: 'rgba(15,15,15,0.78)',
              borderWidth: 1,
              borderColor: 'rgba(255,255,255,0.8)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: 'white', fontWeight: '900', fontSize: 16, marginTop: -2 }}>×</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
});
