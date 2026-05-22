import { useCallback, useEffect, useRef, useState } from 'react';

interface UseStableFaceTrackingParams {
  maxTrackedFaces: number;
  isAndroid: boolean;
  isLandscape: boolean;
  faceLossDelayMs: number;
}

const lerp = (from: number, to: number, alpha: number) => from + (to - from) * alpha;

const getFaceCenter = (face: any) => ({
  x: face?.bounds ? face.bounds.x + face.bounds.width / 2 : 0,
  y: face?.bounds ? face.bounds.y + face.bounds.height / 2 : 0,
});

const getFaceArea = (face: any) => (face?.bounds?.width ?? 0) * (face?.bounds?.height ?? 0);

const getFaceKey = (face: any, index: number) => {
  const trackingId = face?.trackingId ?? face?.faceID ?? face?.id;

  if (trackingId != null) {
    return `tracked-${trackingId}`;
  }

  const center = getFaceCenter(face);
  return `slot-${index}-${Math.round(center.x / 24)}-${Math.round(center.y / 24)}`;
};

const smoothFace = (prev: any, next: any, alpha: number) => {
  const prevBounds = prev?.bounds;
  const nextBounds = next?.bounds;

  if (!prevBounds || !nextBounds) {
    return next;
  }

  const smoothPoint = (prevPoint: any, nextPoint: any) => {
    if (!prevPoint || !nextPoint) {
      return nextPoint ?? prevPoint;
    }

    return {
      ...nextPoint,
      x: lerp(prevPoint.x, nextPoint.x, alpha),
      y: lerp(prevPoint.y, nextPoint.y, alpha),
    };
  };

  return {
    ...next,
    rollAngle: typeof prev.rollAngle === 'number' && typeof next.rollAngle === 'number'
      ? lerp(prev.rollAngle, next.rollAngle, alpha)
      : next.rollAngle,
    bounds: {
      ...nextBounds,
      x: lerp(prevBounds.x, nextBounds.x, alpha),
      y: lerp(prevBounds.y, nextBounds.y, alpha),
      width: lerp(prevBounds.width, nextBounds.width, alpha),
      height: lerp(prevBounds.height, nextBounds.height, alpha),
    },
    landmarks: next.landmarks
      ? {
          ...next.landmarks,
          LEFT_EYE: smoothPoint(prev?.landmarks?.LEFT_EYE, next.landmarks.LEFT_EYE),
          RIGHT_EYE: smoothPoint(prev?.landmarks?.RIGHT_EYE, next.landmarks.RIGHT_EYE),
          NOSE_BASE: smoothPoint(prev?.landmarks?.NOSE_BASE, next.landmarks.NOSE_BASE),
          MOUTH_BOTTOM: smoothPoint(prev?.landmarks?.MOUTH_BOTTOM, next.landmarks.MOUTH_BOTTOM),
        }
      : next.landmarks,
  };
};

const hasMeaningfulFaceDelta = (prevFaces: any[], nextFaces: any[]) => {
  if (prevFaces.length !== nextFaces.length) {
    return true;
  }

  for (let index = 0; index < nextFaces.length; index += 1) {
    const prev = prevFaces[index];
    const next = nextFaces[index];

    if (!prev || !next) {
      return true;
    }

    const prevBounds = prev.bounds;
    const nextBounds = next.bounds;
    if (!prevBounds || !nextBounds) {
      return true;
    }

    const centerDelta = Math.hypot(
      (nextBounds.x + nextBounds.width / 2) - (prevBounds.x + prevBounds.width / 2),
      (nextBounds.y + nextBounds.height / 2) - (prevBounds.y + prevBounds.height / 2),
    );
    const sizeDelta = Math.abs(nextBounds.width - prevBounds.width) + Math.abs(nextBounds.height - prevBounds.height);
    const rollDelta = Math.abs((next.rollAngle ?? 0) - (prev.rollAngle ?? 0));

    if (centerDelta > 0.8 || sizeDelta > 1.2 || rollDelta > 1.4) {
      return true;
    }
  }

  return false;
};

export const useStableFaceTracking = ({
  maxTrackedFaces,
  isAndroid,
  isLandscape,
  faceLossDelayMs,
}: UseStableFaceTrackingParams) => {
  const [faces, setFaces] = useState<any[]>([]);
  const faceLossTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSmoothedFacesRef = useRef<Record<string, any>>({});
  const lastFaceCommitTsRef = useRef(0);
  const orientationChangeAtRef = useRef(0);
  const prevIsLandscapeRef = useRef(isLandscape);

  useEffect(() => {
    if (prevIsLandscapeRef.current !== isLandscape) {
      orientationChangeAtRef.current = Date.now();
      prevIsLandscapeRef.current = isLandscape;
    }
  }, [isLandscape]);

  useEffect(() => {
    return () => {
      if (faceLossTimeoutRef.current) {
        clearTimeout(faceLossTimeoutRef.current);
      }
    };
  }, []);

  const normalizeFaces = useCallback((detectedFaces: any[]) => {
    const limitedFaces = [...detectedFaces]
      .sort((firstFace, secondFace) => getFaceArea(secondFace) - getFaceArea(firstFace))
      .slice(0, maxTrackedFaces);

    return limitedFaces.sort((firstFace, secondFace) => getFaceCenter(firstFace).x - getFaceCenter(secondFace).x);
  }, [maxTrackedFaces]);

  const setFacesStable = useCallback((detectedFaces: any[]) => {
    if (detectedFaces.length > 0) {
      if (faceLossTimeoutRef.current) {
        clearTimeout(faceLossTimeoutRef.current);
        faceLossTimeoutRef.current = null;
      }

      const normalizedFaces = normalizeFaces(detectedFaces);
      const nextSmoothedFaces: any[] = [];
      const nextSmoothedFacesMap: Record<string, any> = {};
      let maxMovement = 0;

      normalizedFaces.forEach((nextFace, index) => {
        const faceKey = getFaceKey(nextFace, index);
        const prevSmoothedFace = lastSmoothedFacesRef.current[faceKey];
        const prevCenter = getFaceCenter(prevSmoothedFace);
        const nextCenter = getFaceCenter(nextFace);
        const movement = Math.hypot(nextCenter.x - prevCenter.x, nextCenter.y - prevCenter.y);
        const isOutlierJump = !isAndroid && isLandscape && !!prevSmoothedFace && movement > 110;

        maxMovement = Math.max(maxMovement, movement);

        const alpha = isAndroid
          ? (movement > 24 ? 0.9 : movement > 12 ? 0.78 : 0.6)
          : (isLandscape
              ? (movement > 18 ? 0.84 : movement > 8 ? 0.72 : 0.58)
              : (movement > 18 ? 0.96 : movement > 8 ? 0.88 : 0.74));
        const nextStableFace = isOutlierJump ? prevSmoothedFace : nextFace;
        const smoothedFace = prevSmoothedFace ? smoothFace(prevSmoothedFace, nextStableFace, alpha) : nextStableFace;

        nextSmoothedFaces.push(smoothedFace);
        nextSmoothedFacesMap[faceKey] = smoothedFace;
      });

      lastSmoothedFacesRef.current = nextSmoothedFacesMap;

      const now = Date.now();
      const commitIntervalMs = maxMovement > 12
        ? 16
        : maxMovement > 4
          ? 24
          : (isAndroid ? 32 : 28);
      if (now - lastFaceCommitTsRef.current >= commitIntervalMs) {
        setFaces((prevFaces) => (
          hasMeaningfulFaceDelta(prevFaces, nextSmoothedFaces)
            ? nextSmoothedFaces
            : prevFaces
        ));
        lastFaceCommitTsRef.current = now;
      }

      return;
    }

    if (!isAndroid && Date.now() - orientationChangeAtRef.current < 800) {
      return;
    }

    if (!faceLossTimeoutRef.current) {
      faceLossTimeoutRef.current = setTimeout(() => {
        lastSmoothedFacesRef.current = {};
        lastFaceCommitTsRef.current = 0;
        setFaces([]);
        faceLossTimeoutRef.current = null;
      }, faceLossDelayMs);
    }
  }, [faceLossDelayMs, isAndroid, isLandscape, normalizeFaces]);

  return { faces, setFacesStable };
};
