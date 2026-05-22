import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { View, Text, Image, Alert, Pressable, ScrollView, StyleSheet, Platform, useWindowDimensions, LayoutChangeEvent } from 'react-native';
import { Camera, runAtTargetFps, useCameraDevice, useCameraPermission, useFrameProcessor } from 'react-native-vision-camera';
import { useFaceDetector } from 'react-native-vision-camera-face-detector';
import type { FrameFaceDetectionOptions } from 'react-native-vision-camera-face-detector';
import { useRunOnJS } from 'react-native-worklets-core';
import { CameraRoll } from '@react-native-camera-roll/camera-roll';
import ViewShot from 'react-native-view-shot';

import { FILTER_CONFIGS } from './config/filterConfigs';
import { EDITOR_DECORS, EMOJI_QUICK_PICKS } from './config/editorConfigs';
import { DraggableSticker } from './components/DraggableSticker';
import { FilterRenderer } from './components/FilterRenderer';
import { UIControls } from './components/UIControls';
import { useStableFaceTracking } from './hooks/useStableFaceTracking';
import { useStickerEditor } from './hooks/useStickerEditor';
import { useSwipeNavigator } from './hooks/useSwipeNavigator';
import { styles } from './styles/appStyles';

type AppMode = 'camera' | 'editor';

export default function App() {
  const DEFAULT_FILTER_OPACITY = 0.85;
  const MAX_TRACKED_FACES = 2;
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const isLandscape = screenWidth > screenHeight;
  const cameraRef = useRef<Camera>(null);
  const viewShotRef = useRef<ViewShot>(null);
  const frozenImageReadyResolverRef = useRef<(() => void) | null>(null);
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');

  const [mode, setMode] = useState<AppMode>('camera');
  const [activeFilterIndex, setActiveFilterIndex] = useState(0);
  const [isCapturing, setIsCapturing] = useState(false);
  const [frozenBg, setFrozenBg] = useState<string | null>(null);
  const [isInteractingWithStickerTray, setIsInteractingWithStickerTray] = useState(false);
  const [previewSize, setPreviewSize] = useState({
    width: screenWidth,
    height: screenHeight,
  });

  const [editorPhotoUri, setEditorPhotoUri] = useState<string | null>(null);
  const {
    editorStickers,
    selectedStickerId,
    isStickerPanelOpen,
    editorDecorIndex,
    setSelectedStickerId,
    setIsStickerPanelOpen,
    setEditorDecorIndex,
    addEditorSticker,
    selectEditorSticker,
    updateEditorSticker,
    clearAllEditorStickers,
    removeSelectedEditorSticker,
    resetEditorState,
  } = useStickerEditor({
    screenWidth: previewSize.width,
    screenHeight: previewSize.height,
  });

  const isAndroid = Platform.OS === 'android';
  const maxTrackedFaces = !isAndroid && isLandscape ? 1 : MAX_TRACKED_FACES;
  const hasStableWindowSize = previewSize.width > 100 && previewSize.height > 100;
  const frameProcessorFps = device?.hardwareLevel === 'full'
    ? (isAndroid ? 22 : (isLandscape ? 24 : 26))
    : (isAndroid ? 18 : (isLandscape ? 18 : 22));
  const faceLossDelayMs = isAndroid ? 220 : (isLandscape ? 420 : 180);
  const activeEditorDecor = EDITOR_DECORS[editorDecorIndex];
  const shouldBlockEditorSwipe = mode === 'editor' && isInteractingWithStickerTray;

  const { faces, setFacesStable } = useStableFaceTracking({
    maxTrackedFaces,
    isAndroid,
    isLandscape,
    faceLossDelayMs,
  });

  const { isSwiping, swipeAnim, panResponder } = useSwipeNavigator({
    mode,
    activeFilterIndex,
    maxFilterIndex: FILTER_CONFIGS.length - 1,
    maxDecorIndex: EDITOR_DECORS.length - 1,
    isSwipeBlocked: shouldBlockEditorSwipe,
    onFilterIndexChange: setActiveFilterIndex,
    onDecorIndexChange: setEditorDecorIndex,
  });

  useEffect(() => {
    if (!isStickerPanelOpen && isInteractingWithStickerTray) {
      setIsInteractingWithStickerTray(false);
    }
  }, [isInteractingWithStickerTray, isStickerPanelOpen]);

  const faceDetectorOptions = useMemo<FrameFaceDetectionOptions>(() => ({
    performanceMode: 'fast',
    landmarkMode: 'all',
    contourMode: 'none',
    classificationMode: 'none',
    trackingEnabled: true,
    minFaceSize: 0.12,
    autoMode: true,
    cameraFacing: 'front',
    windowWidth: Math.max(1, previewSize.width),
    windowHeight: Math.max(1, previewSize.height),
  }), [previewSize.height, previewSize.width]);

  const faceDetector = useFaceDetector(faceDetectorOptions);

  const setFacesOnJS = useRunOnJS(setFacesStable, [setFacesStable]);

  useEffect(() => {
    if (!hasPermission) requestPermission();
  }, [hasPermission, requestPermission]);

  const handleViewportLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width <= 0 || height <= 0) {
      return;
    }

    setPreviewSize((current) => {
      if (Math.abs(current.width - width) < 1 && Math.abs(current.height - height) < 1) {
        return current;
      }
      return { width, height };
    });
  }, []);

  const decorLayout = useMemo(() => {
    if (!activeEditorDecor?.source) {
      return null;
    }

    const source = Image.resolveAssetSource(activeEditorDecor.source as any);
    const canvasWidth = previewSize.width;
    const canvasHeight = previewSize.height;
    const sourceWidth = source?.width ?? 0;
    const sourceHeight = source?.height ?? 0;

    if (canvasWidth <= 0 || canvasHeight <= 0 || sourceWidth <= 0 || sourceHeight <= 0) {
      return StyleSheet.absoluteFillObject;
    }

    const canvasRatio = canvasWidth / canvasHeight;
    const sourceRatio = sourceWidth / sourceHeight;

    let width = canvasWidth;
    let height = canvasHeight;

    if (sourceRatio > canvasRatio) {
      width = canvasWidth;
      height = canvasWidth / sourceRatio;
    } else {
      height = canvasHeight;
      width = canvasHeight * sourceRatio;
    }

    return {
      position: 'absolute' as const,
      width,
      height,
      left: (canvasWidth - width) / 2,
      top: (canvasHeight - height) / 2,
    };
  }, [activeEditorDecor?.source, previewSize.height, previewSize.width]);

  const frameProcessor = useFrameProcessor((frame) => {
    'worklet';
    if (!hasStableWindowSize || mode !== 'camera') {
      return;
    }

    const detectedFaces = runAtTargetFps(frameProcessorFps, () => faceDetector.detectFaces(frame));
    if (detectedFaces == null) {
      return;
    }

    const safeFaces = detectedFaces ?? [];
    setFacesOnJS(safeFaces);
  }, [faceDetector, frameProcessorFps, hasStableWindowSize, mode, setFacesOnJS]);

  const normalizeLocalFileUri = (path: string): string => {
    if (path.startsWith('file://')) return path;
    return `file://${path}`;
  };

  const waitForFrozenImageReady = () => {
    return new Promise<void>((resolve) => {
      frozenImageReadyResolverRef.current = () => {
        frozenImageReadyResolverRef.current = null;
        resolve();
      };

      setTimeout(() => {
        if (frozenImageReadyResolverRef.current) {
          frozenImageReadyResolverRef.current();
        }
      }, 800);
    });
  };

  const notifyFrozenImageReady = () => {
    if (frozenImageReadyResolverRef.current) {
      frozenImageReadyResolverRef.current();
    }
  };

  const exitEditor = () => {
    setMode('camera');
    setEditorPhotoUri(null);
    resetEditorState();
  };

  const openEditorFromCapture = async () => {
    if (!cameraRef.current || isCapturing || mode !== 'camera') return;

    try {
      setIsCapturing(true);

      const photo = await cameraRef.current.takePhoto({
        flash: 'off',
        enableShutterSound: false,
      });

      const photoPath = normalizeLocalFileUri(photo.path);
      setFrozenBg(photoPath);
      await waitForFrozenImageReady();

      if (!viewShotRef.current) {
        throw new Error('Capture view unavailable');
      }

      const baseCompositeUri = await (viewShotRef.current as any).capture();
      setEditorPhotoUri(baseCompositeUri);
      setMode('editor');
      resetEditorState();
    } catch (error) {
      console.error('Erreur capture:', error);
      Alert.alert('Erreur', 'Impossible d’ouvrir l’éditeur photo');
    } finally {
      frozenImageReadyResolverRef.current = null;
      setFrozenBg(null);
      setIsCapturing(false);
    }
  };

  const saveEditedPhoto = async () => {
    if (mode !== 'editor' || !viewShotRef.current || isCapturing) return;

    try {
      setIsCapturing(true);
      setSelectedStickerId(null);

      const uri = await (viewShotRef.current as any).capture();
      await CameraRoll.save(uri, {
        type: 'photo',
        album: 'SnapFilters',
      });

      Alert.alert('✓ Succès', 'Photo enregistrée dans la galerie !');
      exitEditor();
    } catch (error) {
      console.error('Erreur save editor:', error);
      Alert.alert('Erreur', 'Impossible d’enregistrer la photo éditée');
    } finally {
      setIsCapturing(false);
    }
  };

  if (!hasPermission || !device) {
    return (
      <View style={styles.container}>
        <Text style={styles.textWhite}>Chargement...</Text>
      </View>
    );
  }

  const activeFilter = FILTER_CONFIGS[activeFilterIndex];
  const activeFilterOpacity = Math.min(1, Math.max(0, activeFilter.opacity ?? DEFAULT_FILTER_OPACITY));
  return (
    <View style={styles.container} onLayout={handleViewportLayout} {...panResponder.panHandlers}>
      <ViewShot
        ref={viewShotRef}
        options={{ format: 'jpg', quality: 0.9 }}
        style={StyleSheet.absoluteFill}
      >
        {mode === 'camera' ? (
          <>
            {frozenBg ? (
              <Image
                source={{ uri: frozenBg }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
                onLoadEnd={notifyFrozenImageReady}
                onError={notifyFrozenImageReady}
                key={frozenBg}
                fadeDuration={0}
              />
            ) : (
              <Camera
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                device={device}
                isActive={true}
                frameProcessor={frameProcessor}
                outputOrientation="preview"
                pixelFormat="yuv"
                photo={true}
              />
            )}

            {faces.map((faceItem, index) => (
              <FilterRenderer
                key={faceItem?.trackingId ?? faceItem?.faceID ?? faceItem?.id ?? index}
                face={faceItem}
                activeFilter={activeFilter}
                filterOpacity={activeFilterOpacity}
                isLandscape={isLandscape}
              />
            ))}
          </>
        ) : (
          <>
            {editorPhotoUri ? (
              <Image source={{ uri: editorPhotoUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <View style={[StyleSheet.absoluteFill, styles.editorFallback]} />
            )}

            {!!activeEditorDecor.source && (
              <>
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    { backgroundColor: activeEditorDecor.backdropColor },
                  ]}
                />
                <Image
                  source={activeEditorDecor.source}
                  style={[decorLayout ?? StyleSheet.absoluteFillObject, styles.editorDecorOverlay]}
                  resizeMode="contain"
                />
              </>
            )}

            <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelectedStickerId(null)} />

            <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
              {editorStickers.map((item) => (
                <DraggableSticker
                  key={item.id}
                  item={item}
                  imageSource={null}
                  isSelected={item.id === selectedStickerId}
                  showSelectionUI={!isCapturing}
                  onSelect={selectEditorSticker}
                  onRemove={removeSelectedEditorSticker}
                  onChange={updateEditorSticker}
                />
              ))}
            </View>
          </>
        )}
      </ViewShot>

      {mode === 'camera' ? (
        <UIControls
          activeFilter={activeFilter}
          activeFilterIndex={activeFilterIndex}
          filterConfigs={FILTER_CONFIGS}
          swipeAnim={swipeAnim}
          isSwiping={isSwiping}
          isCapturing={isCapturing}
          onSelectFilter={(idx) => setActiveFilterIndex(idx)}
          onCapturePress={openEditorFromCapture}
        />
      ) : (
        <>
          <View style={styles.editorDecorPill} pointerEvents="none">
            <Text style={styles.editorDecorLabel}>Decor: {activeEditorDecor.label}</Text>
            <View style={styles.editorDecorDotsRow}>
              {EDITOR_DECORS.map((_, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.editorDecorDot,
                    idx === editorDecorIndex && styles.editorDecorDotActive,
                  ]}
                />
              ))}
            </View>
          </View>

          <View style={styles.stickerPanelWrap}>
            <Pressable
              style={styles.stickerPanelToggle}
              onPress={() => setIsStickerPanelOpen((open) => !open)}
            >
              <Text style={styles.stickerPanelToggleText}>
                {isStickerPanelOpen ? 'Masquer stickers' : 'Afficher stickers'}
              </Text>
            </Pressable>

            {isStickerPanelOpen && (
              <View
                style={styles.stickerToolbar}
                onTouchStart={() => setIsInteractingWithStickerTray(true)}
                onTouchEnd={() => setIsInteractingWithStickerTray(false)}
                onTouchCancel={() => setIsInteractingWithStickerTray(false)}
              >
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.stickerScrollContent}
                  onTouchStart={() => setIsInteractingWithStickerTray(true)}
                  onTouchEnd={() => setIsInteractingWithStickerTray(false)}
                  onTouchCancel={() => setIsInteractingWithStickerTray(false)}
                  onScrollBeginDrag={() => setIsInteractingWithStickerTray(true)}
                  onScrollEndDrag={() => setIsInteractingWithStickerTray(false)}
                  onMomentumScrollBegin={() => setIsInteractingWithStickerTray(true)}
                  onMomentumScrollEnd={() => setIsInteractingWithStickerTray(false)}
                >
                  {EMOJI_QUICK_PICKS.map((emoji) => (
                    <Pressable
                      key={emoji}
                      onPress={() => addEditorSticker('emoji', emoji)}
                      style={styles.stickerEmojiChip}
                    >
                      <Text style={styles.stickerEmojiText}>{emoji}</Text>
                    </Pressable>
                  ))}
                  <Pressable
                    style={[
                      styles.stickerActionChip,
                      editorStickers.length === 0 && styles.stickerActionChipDisabled,
                    ]}
                    onPress={clearAllEditorStickers}
                    disabled={editorStickers.length === 0}
                  >
                    <Text style={styles.stickerActionText}>Supprimer tout</Text>
                  </Pressable>
                </ScrollView>
              </View>
            )}
          </View>

          <View style={styles.editorActionsBar}>
            <Pressable style={[styles.editorActionButton, styles.editorCancelButton]} onPress={exitEditor} disabled={isCapturing}>
              <Text style={styles.editorActionText}>Annuler</Text>
            </Pressable>
            <Pressable style={[styles.editorActionButton, styles.editorSaveButton]} onPress={saveEditedPhoto} disabled={isCapturing}>
              <Text style={styles.editorActionText}>Enregistrer</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}
