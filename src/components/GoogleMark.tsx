import React from "react";
import { StyleSheet, Text, View } from "react-native";

/**
 * Crisp cross-platform Google "G" badge for the OAuth button.
 */
export default function GoogleMark() {
  return (
    <View style={styles.badge} accessibilityElementsHidden>
      <Text style={styles.letter}>G</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  letter: {
    color: "#1d4ed8",
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 18,
  },
});
