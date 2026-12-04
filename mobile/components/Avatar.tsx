import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";

/**
 * Mira's 2D avatar — floating, blinking companion orb (RN Animated).
 */
export default function Avatar({ size = 150, moodTag }: { size?: number; moodTag?: string }) {
  const float = useRef(new Animated.Value(0)).current;
  const blink = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    ).start();

    const blinkLoop = () => {
      Animated.sequence([
        Animated.delay(3600),
        Animated.timing(blink, { toValue: 0.08, duration: 90, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 90, useNativeDriver: true }),
      ]).start(blinkLoop);
    };
    blinkLoop();
  }, []);

  const translateY = float.interpolate({ inputRange: [0, 1], outputRange: [0, -12] });

  return (
    <View style={styles.stage}>
      <Animated.View style={[{ transform: [{ translateY }] }, styles.orbWrap]}>
        <View style={[styles.orb, { width: size, height: size, borderRadius: size / 2 }]}>
          <View style={styles.gloss} />
          <View style={styles.eyesRow}>
            <Animated.View style={[styles.eye, { transform: [{ scaleY: blink }] }]} />
            <Animated.View style={[styles.eye, { transform: [{ scaleY: blink }] }]} />
          </View>
          <View style={styles.smile} />
          <View style={[styles.blush, { left: size * 0.14 }]} />
          <View style={[styles.blush, { right: size * 0.14 }]} />
        </View>
      </Animated.View>
      {moodTag ? (
        <View style={styles.tag}>
          <Text style={styles.tagText}>{moodTag}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: "center", justifyContent: "center", height: 190, width: "100%" },
  orbWrap: { alignItems: "center", justifyContent: "center" },
  orb: {
    backgroundColor: "#c084fc",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#7c3aed",
    shadowOpacity: 0.45,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
    borderWidth: 4,
    borderColor: "rgba(255,255,255,0.55)",
  },
  gloss: {
    position: "absolute",
    top: "14%",
    left: "18%",
    width: "30%",
    height: "18%",
    borderRadius: 99,
    backgroundColor: "rgba(255,255,255,0.5)",
    transform: [{ rotate: "-18deg" }],
  },
  eyesRow: { flexDirection: "row", gap: 26, marginTop: -6 },
  eye: { width: 12, height: 16, borderRadius: 8, backgroundColor: "#3b1d52" },
  smile: {
    width: 34,
    height: 17,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderRightWidth: 4,
    borderColor: "#3b1d52",
    borderRadius: 18,
    marginTop: 8,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  blush: {
    position: "absolute",
    bottom: "26%",
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "rgba(244,63,94,0.35)",
  },
  tag: {
    position: "absolute",
    bottom: 8,
    backgroundColor: "#fff",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  tagText: { color: "#7c3aed", fontWeight: "700", fontSize: 12 },
});
