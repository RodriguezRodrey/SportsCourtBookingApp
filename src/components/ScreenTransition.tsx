import { useCallback, type ComponentType } from "react";
import { useFocusEffect } from "expo-router";
import { Platform } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  SlideInRight,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

export function withScreenTransition<Props extends object>(
  Screen: ComponentType<Props>,
) {
  function TransitionedScreen(props: Props) {
    const progress = useSharedValue(0);

    useFocusEffect(
      useCallback(() => {
        progress.value = 0;
        progress.value = withTiming(1, {
          duration: 500,
          easing: Easing.out(Easing.cubic),
        });
      }, [progress]),
    );

    const animatedStyle = useAnimatedStyle(() => ({
      opacity: 0.65 + progress.value * 0.35,
    }));

    return (
      <Animated.View
        entering={
          Platform.OS === "web"
            ? FadeIn.duration(220)
            : SlideInRight.duration(420)
        }
        style={{ flex: 1 }}
      >
        <Animated.View style={[{ flex: 1 }, animatedStyle]}>
          <Screen {...props} />
        </Animated.View>
      </Animated.View>
    );
  }

  TransitionedScreen.displayName = `withScreenTransition(${Screen.displayName ?? Screen.name ?? "Screen"})`;
  return TransitionedScreen;
}
