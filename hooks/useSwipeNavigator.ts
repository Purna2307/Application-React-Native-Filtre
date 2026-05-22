import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder } from 'react-native';

interface UseSwipeNavigatorParams {
  mode: 'camera' | 'editor';
  activeFilterIndex: number;
  maxFilterIndex: number;
  maxDecorIndex: number;
  isSwipeBlocked?: boolean;
  onFilterIndexChange: (index: number) => void;
  onDecorIndexChange: (updater: (current: number) => number) => void;
}

export const useSwipeNavigator = ({
  mode,
  activeFilterIndex,
  maxFilterIndex,
  maxDecorIndex,
  isSwipeBlocked = false,
  onFilterIndexChange,
  onDecorIndexChange,
}: UseSwipeNavigatorParams) => {
  const [isSwiping, setIsSwiping] = useState(false);
  const swipeAnim = useRef(new Animated.Value(0)).current;
  const activeFilterIndexRef = useRef(activeFilterIndex);

  activeFilterIndexRef.current = activeFilterIndex;

  const panResponder = useMemo(() => (
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        if (isSwipeBlocked) {
          return false;
        }

        return (
          Math.abs(gestureState.dx) > 12 &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.25
        );
      },
      onPanResponderGrant: () => {
        setIsSwiping(false);
      },
      onPanResponderMove: (_, gestureState) => {
        if (isSwipeBlocked) {
          return;
        }

        const isMostlyHorizontal = Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.2;
        if (Math.abs(gestureState.dx) > 8 && isMostlyHorizontal) {
          setIsSwiping(true);
          swipeAnim.setValue(gestureState.dx);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (isSwipeBlocked) {
          Animated.spring(swipeAnim, { toValue: 0, useNativeDriver: false }).start();
          setIsSwiping(false);
          return;
        }

        const threshold = 42;

        if (mode === 'camera') {
          const currentIndex = activeFilterIndexRef.current;
          if (gestureState.dx > threshold && currentIndex > 0) {
            onFilterIndexChange(currentIndex - 1);
          } else if (gestureState.dx < -threshold && currentIndex < maxFilterIndex) {
            onFilterIndexChange(currentIndex + 1);
          }
        } else if (mode === 'editor') {
          onDecorIndexChange((current) => {
            if (gestureState.dx > threshold && current > 0) {
              return current - 1;
            }
            if (gestureState.dx < -threshold && current < maxDecorIndex) {
              return current + 1;
            }
            return current;
          });
        }

        Animated.spring(swipeAnim, { toValue: 0, useNativeDriver: false }).start();
        setIsSwiping(false);
      },
      onPanResponderTerminate: () => {
        Animated.spring(swipeAnim, { toValue: 0, useNativeDriver: false }).start();
        setIsSwiping(false);
      },
    })
  ), [isSwipeBlocked, maxDecorIndex, maxFilterIndex, mode, onDecorIndexChange, onFilterIndexChange, swipeAnim]);

  return {
    isSwiping,
    swipeAnim,
    panResponder,
  };
};
