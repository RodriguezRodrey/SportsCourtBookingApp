import { useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type ImageSourcePropType,
  type ScrollViewInstance,
} from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { SAMPLE_COURT_PHOTOS } from "@/components/CourtPhoto";

function ZoomablePhoto({
  source,
  width,
  height,
  label,
}: {
  source: ImageSourcePropType;
  width: number;
  height: number;
  label: string;
}) {
  const scale = useSharedValue(1);
  const startScale = useSharedValue(1);
  const pinch = Gesture.Pinch()
    .onBegin(() => {
      startScale.set(scale.get());
    })
    .onUpdate((event) => {
      scale.set(Math.max(1, Math.min(4, startScale.get() * event.scale)));
    });
  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      scale.set(scale.get() > 1 ? 1 : 2);
    });
  const gesture = Gesture.Simultaneous(pinch, doubleTap);
  const imageStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  return (
    <View style={[styles.zoomPage, { width, height }]}>
      <GestureDetector gesture={gesture}>
        <Animated.Image
          source={source}
          resizeMode="contain"
          accessibilityLabel={label}
          style={[{ width, height }, imageStyle]}
        />
      </GestureDetector>
      <View style={styles.zoomControls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Zoom out"
          onPress={() => scale.set((current) => Math.max(1, current - 0.5))}
          style={styles.zoomButton}
        >
          <Text style={styles.arrowText}>−</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Zoom in"
          onPress={() => scale.set((current) => Math.min(4, current + 0.5))}
          style={styles.zoomButton}
        >
          <Text style={styles.arrowText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function CourtPhotoGallery({
  venuePhotos,
  compact = false,
}: {
  venuePhotos?: string[];
  compact?: boolean;
}) {
  const hasVenuePhotos = (venuePhotos?.length ?? 0) > 0;
  const photos = hasVenuePhotos
    ? venuePhotos!.map((uri) => ({ uri }))
    : SAMPLE_COURT_PHOTOS;
  const [width, setWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewerVisible, setViewerVisible] = useState(false);
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const viewerScrollRef = useRef<ScrollViewInstance | null>(null);
  const viewerInitialIndex = useRef(0);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const galleryHeight = compact ? 150 : windowWidth > 900 ? 320 : windowWidth > 600 ? 270 : 190;
  const galleryWidth = compact ? (windowWidth < 600 ? 120 : 220) : undefined;

  function handleLayout(event: LayoutChangeEvent) {
    const nextWidth = event.nativeEvent.layout.width;
    if (nextWidth !== width) setWidth(nextWidth);
  }

  function goToPhoto(index: number) {
    const nextIndex = Math.max(0, Math.min(photos.length - 1, index));
    scrollRef.current?.scrollTo({ x: nextIndex * width, animated: true });
    setActiveIndex(nextIndex);
  }

  function goToViewerPhoto(index: number) {
    const nextIndex = Math.max(0, Math.min(photos.length - 1, index));
    viewerScrollRef.current?.scrollTo({ x: nextIndex * windowWidth, animated: true });
    setActiveIndex(nextIndex);
  }

  useEffect(() => {
    if (!viewerVisible) return;
    const frame = requestAnimationFrame(() => {
      viewerScrollRef.current?.scrollTo({ x: viewerInitialIndex.current * windowWidth, animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [viewerVisible, windowWidth]);

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.gallery,
        { height: galleryHeight },
        compact && { width: galleryWidth, maxWidth: galleryWidth, alignSelf: "flex-start" },
      ]}
    >
      {width > 0 ? (
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          style={{ height: galleryHeight }}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(event) => {
            setActiveIndex(Math.round(event.nativeEvent.contentOffset.x / width));
          }}
        >
          {photos.map((photo, index) => (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={`Open court photo ${index + 1} of ${photos.length}`}
              onPress={() => {
                viewerInitialIndex.current = activeIndex;
                setViewerVisible(true);
              }}
            >
              <Image source={photo} resizeMode="cover" style={[styles.photo, { width, height: galleryHeight }]} />
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {!hasVenuePhotos ? (
        <View pointerEvents="none" style={styles.sampleBadge}>
          <Text style={styles.counterText}>Sample photo</Text>
        </View>
      ) : null}
      <View pointerEvents="none" style={styles.counter}>
        <Text style={styles.counterText}>{activeIndex + 1} / {photos.length}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous court photo"
        accessibilityState={{ disabled: activeIndex === 0 }}
        disabled={activeIndex === 0}
        onPress={() => goToPhoto(activeIndex - 1)}
        style={[styles.arrow, styles.previous, activeIndex === 0 && styles.disabledArrow]}
      >
        <Text style={styles.arrowText}>‹</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next court photo"
        accessibilityState={{ disabled: activeIndex === photos.length - 1 }}
        disabled={activeIndex === photos.length - 1}
        onPress={() => goToPhoto(activeIndex + 1)}
        style={[styles.arrow, styles.next, activeIndex === photos.length - 1 && styles.disabledArrow]}
      >
        <Text style={styles.arrowText}>›</Text>
      </Pressable>
      <View pointerEvents="none" style={styles.dots}>
        {photos.map((_, index) => (
          <View key={index} style={[styles.dot, index === activeIndex && styles.activeDot]} />
        ))}
      </View>
      <Modal
        visible={viewerVisible}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={() => setViewerVisible(false)}
      >
        <GestureHandlerRootView style={styles.viewer}>
          <ScrollView
            ref={viewerScrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(event) => {
              setActiveIndex(Math.round(event.nativeEvent.contentOffset.x / windowWidth));
            }}
          >
            {photos.map((photo, index) => (
              <ZoomablePhoto
                key={index}
                source={photo}
                width={windowWidth}
                height={windowHeight}
                label={`Court photo ${index + 1} of ${photos.length}`}
              />
            ))}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close photo viewer"
            onPress={() => setViewerVisible(false)}
            style={[styles.viewerButton, styles.closeButton]}
          >
            <Text style={styles.arrowText}>×</Text>
          </Pressable>
          <View pointerEvents="none" style={[styles.counter, styles.viewerCounter]}>
            <Text style={styles.counterText}>{activeIndex + 1} / {photos.length}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous full-size court photo"
            accessibilityState={{ disabled: activeIndex === 0 }}
            disabled={activeIndex === 0}
            onPress={() => goToViewerPhoto(activeIndex - 1)}
            style={[styles.viewerButton, styles.viewerPrevious, activeIndex === 0 && styles.disabledArrow]}
          >
            <Text style={styles.arrowText}>‹</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next full-size court photo"
            accessibilityState={{ disabled: activeIndex === photos.length - 1 }}
            disabled={activeIndex === photos.length - 1}
            onPress={() => goToViewerPhoto(activeIndex + 1)}
            style={[styles.viewerButton, styles.viewerNext, activeIndex === photos.length - 1 && styles.disabledArrow]}
          >
            <Text style={styles.arrowText}>›</Text>
          </Pressable>
        </GestureHandlerRootView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  gallery: {
    overflow: "hidden",
    alignSelf: "center",
    width: "100%",
    maxWidth: 900,
    borderRadius: 16,
    backgroundColor: "#E2E8F0",
    marginBottom: 4,
  },
  sampleBadge: { position: "absolute", left: 10, top: 10, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12, backgroundColor: "rgba(15, 23, 42, 0.72)" },
  photo: { height: "100%" },
  viewer: { flex: 1, backgroundColor: "#000", justifyContent: "center" },
  zoomPage: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  counter: {
    position: "absolute",
    top: 10,
    right: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
  },
  counterText: { color: "#FFF", fontSize: 12, fontWeight: "600" },
  arrow: {
    position: "absolute",
    top: "50%",
    width: 42,
    height: 42,
    marginTop: -21,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 21,
    backgroundColor: "rgba(15, 23, 42, 0.68)",
  },
  previous: { left: 12 },
  next: { right: 12 },
  disabledArrow: { opacity: 0.35 },
  arrowText: { color: "#FFF", fontSize: 30, lineHeight: 34, fontWeight: "500" },
  viewerButton: {
    position: "absolute",
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 23,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  closeButton: { top: 20, right: 18 },
  viewerPrevious: { top: "50%", left: 18, marginTop: -23 },
  viewerNext: { top: "50%", right: 18, marginTop: -23 },
  viewerCounter: { top: 24, right: 80 },
  zoomControls: {
    position: "absolute",
    right: 18,
    bottom: 30,
    flexDirection: "row",
    gap: 8,
  },
  zoomButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  dots: {
    position: "absolute",
    alignSelf: "center",
    bottom: 10,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.55)" },
  activeDot: { width: 16, backgroundColor: "#FFF" },
});
