import { useCallback, useRef, useState } from 'react';
import { StickerItem } from '../components/DraggableSticker';

interface UseStickerEditorParams {
  screenWidth: number;
  screenHeight: number;
}

export const useStickerEditor = ({ screenWidth, screenHeight }: UseStickerEditorParams) => {
  const stickerZCounterRef = useRef(10);

  const [editorStickers, setEditorStickers] = useState<StickerItem[]>([]);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [isStickerPanelOpen, setIsStickerPanelOpen] = useState(true);
  const [editorDecorIndex, setEditorDecorIndex] = useState(0);

  const addEditorSticker = useCallback((kind: 'emoji' | 'image', value: string) => {
    const id = `sticker-${Date.now()}-${Math.round(Math.random() * 9999)}`;
    stickerZCounterRef.current += 1;

    const nextSticker: StickerItem = {
      id,
      kind,
      value,
      x: Math.max(24, (screenWidth / 2) - 60),
      y: Math.max(120, (screenHeight / 2) - 120),
      scale: kind === 'emoji' ? 1 : 0.9,
      rotation: 0,
      zIndex: stickerZCounterRef.current,
    };

    setEditorStickers((current) => [...current, nextSticker]);
    setSelectedStickerId(id);
  }, [screenHeight, screenWidth]);

  const selectEditorSticker = useCallback((id: string) => {
    setSelectedStickerId(id);
    stickerZCounterRef.current += 1;

    setEditorStickers((current) => current.map((item) => (
      item.id === id
        ? { ...item, zIndex: stickerZCounterRef.current }
        : item
    )));
  }, []);

  const updateEditorSticker = useCallback((id: string, patch: Partial<StickerItem>) => {
    setEditorStickers((current) => current.map((item) => (
      item.id === id
        ? { ...item, ...patch }
        : item
    )));
  }, []);

  const clearAllEditorStickers = useCallback(() => {
    setEditorStickers([]);
    setSelectedStickerId(null);
  }, []);

  const removeSelectedEditorSticker = useCallback(() => {
    setEditorStickers((current) => current.filter((item) => item.id !== selectedStickerId));
    setSelectedStickerId(null);
  }, [selectedStickerId]);

  const resetEditorState = useCallback(() => {
    setEditorStickers([]);
    setSelectedStickerId(null);
    setEditorDecorIndex(0);
    setIsStickerPanelOpen(true);
  }, []);

  return {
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
  };
};
