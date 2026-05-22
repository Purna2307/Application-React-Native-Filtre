// Interface utilisateur

import React from 'react';
import { View, Text, Pressable, Animated, Image } from 'react-native';
import { FilterConfig } from '../types';
import { styles } from '../styles/appStyles';

interface UIControlsProps {
  activeFilter: FilterConfig;
  activeFilterIndex: number;
  filterConfigs: FilterConfig[];
  swipeAnim: Animated.Value;
  isSwiping: boolean;
  isCapturing: boolean;
  onSelectFilter: (index: number) => void;
  onCapturePress: () => void;
}

export const UIControls: React.FC<UIControlsProps> = ({
  activeFilter,
  activeFilterIndex,
  filterConfigs,
  swipeAnim,
  isSwiping,
  isCapturing,
  onSelectFilter,
  onCapturePress,
}) => {
  const previousIndex = activeFilterIndex > 0 ? activeFilterIndex - 1 : null;
  const nextIndex = activeFilterIndex < filterConfigs.length - 1 ? activeFilterIndex + 1 : null;

  const previousFilter = previousIndex !== null ? filterConfigs[previousIndex] : null;
  const nextFilter = nextIndex !== null ? filterConfigs[nextIndex] : null;

  const swipeTranslate = swipeAnim.interpolate({
    inputRange: [-120, 0, 120],
    outputRange: [-26, 0, 26],
    extrapolate: 'clamp',
  });

  const leftScale = swipeAnim.interpolate({
    inputRange: [-120, 0, 120],
    outputRange: [0.92, 0.96, 1.08],
    extrapolate: 'clamp',
  });

  const rightScale = swipeAnim.interpolate({
    inputRange: [-120, 0, 120],
    outputRange: [1.08, 0.96, 0.92],
    extrapolate: 'clamp',
  });

  const leftOpacity = swipeAnim.interpolate({
    inputRange: [-120, 0, 120],
    outputRange: [0.45, 0.72, 1],
    extrapolate: 'clamp',
  });

  const rightOpacity = swipeAnim.interpolate({
    inputRange: [-120, 0, 120],
    outputRange: [1, 0.72, 0.45],
    extrapolate: 'clamp',
  });

  const renderPreview = (
    filter: FilterConfig | null,
    filterIndex: number | null,
    animatedStyle: {
      transform: { scale: Animated.AnimatedInterpolation<number> }[];
      opacity: Animated.AnimatedInterpolation<number>;
    }
  ) => {
    if (!filter) {
      return <View style={styles.previewGhost} />;
    }

    return (
      <Pressable
        style={styles.previewPressable}
        onPress={() => {
          if (typeof filterIndex === 'number') onSelectFilter(filterIndex);
        }}
        disabled={isCapturing || typeof filterIndex !== 'number'}
      >
        <Animated.View style={[styles.previewItem, animatedStyle]}>
          <View style={styles.previewThumb}>
            {filter.image ? (
              <Image source={filter.image} resizeMode="contain" style={styles.previewImage} />
            ) : (
              <Text style={styles.previewFallbackText}>OFF</Text>
            )}
          </View>
        </Animated.View>
      </Pressable>
    );
  };

  return (
    <>
      {filterConfigs.length > 1 && (
        <View style={styles.swipeRail} pointerEvents="box-none">
          {renderPreview(previousFilter, previousIndex, {
            transform: [{ scale: leftScale }],
            opacity: leftOpacity,
          })}

          <Animated.View
            style={[
              styles.activeSwipePill,
              { transform: [{ translateX: swipeTranslate }] },
            ]}
            pointerEvents="none"
          >
            <View style={styles.activePillContent}>
              <View style={styles.activeThumb}>
                {activeFilter.image ? (
                  <Image source={activeFilter.image} resizeMode="contain" style={styles.activeThumbImage} />
                ) : (
                  <Text style={styles.activeThumbFallback}>OFF</Text>
                )}
              </View>
              <Text style={styles.activeSwipeLabel}>{activeFilter.label}</Text>
            </View>
          </Animated.View>

          {renderPreview(nextFilter, nextIndex, {
            transform: [{ scale: rightScale }],
            opacity: rightOpacity,
          })}
        </View>
      )}

      {!isSwiping && filterConfigs.length > 1 && (
        <View style={styles.swipeIndicator} pointerEvents="none">
          {filterConfigs.map((_, idx) => (
            <View
              key={idx}
              style={[
                styles.dot,
                idx === activeFilterIndex && styles.dotActive,
              ]}
            />
          ))}
        </View>
      )}

      <View style={styles.bottomContainer}>
        <Pressable
          style={[styles.captureButton, isCapturing && styles.captureButtonActive]}
          onPress={onCapturePress}
          disabled={isCapturing}
        >
          <View style={styles.captureInner} />
        </Pressable>

        <Text style={styles.hintText}>← Glissez pour changer →</Text>
      </View>
    </>
  );
};
