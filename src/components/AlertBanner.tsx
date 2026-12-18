import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

type AlertVariant = "error" | "warning" | "info" | "success";

interface AlertBannerProps {
  variant?: AlertVariant;
  title?: string;
  message: string;
  onDismiss?: () => void;
}

const PALETTE: Record<
  AlertVariant,
  { bg: string; border: string; text: string; badge: string; icon: string }
> = {
  error: {
    bg: "#fef3f2",
    border: "#fecdca",
    text: "#b42318",
    badge: "#fee4e2",
    icon: "!",
  },
  warning: {
    bg: "#fffaeb",
    border: "#fedf89",
    text: "#b54708",
    badge: "#fef0c7",
    icon: "!",
  },
  info: {
    bg: "#eff4ff",
    border: "#c7d7fe",
    text: "#1d4ed8",
    badge: "#dbeafe",
    icon: "i",
  },
  success: {
    bg: "#ecfdf3",
    border: "#abefc6",
    text: "#027a48",
    badge: "#d1fadf",
    icon: "✓",
  },
};

export default function AlertBanner({
  variant = "error",
  title,
  message,
  onDismiss,
}: AlertBannerProps) {
  const colors = PALETTE[variant];
  const isAlert = variant === "error" || variant === "warning";

  return (
    <View
      accessibilityRole={isAlert ? "alert" : "text"}
      style={[
        styles.container,
        { backgroundColor: colors.bg, borderColor: colors.border },
      ]}
    >
      <View style={[styles.iconCircle, { backgroundColor: colors.badge }]}>
        <Text style={[styles.iconText, { color: colors.text }]}>
          {colors.icon}
        </Text>
      </View>
      <View style={styles.body}>
        {!!title && (
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        )}
        <Text style={[styles.message, { color: colors.text }]}>{message}</Text>
      </View>
      {onDismiss && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification"
          onPress={onDismiss}
          hitSlop={8}
          style={styles.dismissBtn}
        >
          <Text style={[styles.dismissText, { color: colors.text }]}>×</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  iconCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  iconText: {
    fontSize: 12,
    fontWeight: "800",
  },
  body: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: "700",
  },
  message: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
  },
  dismissBtn: {
    paddingHorizontal: 4,
  },
  dismissText: {
    fontSize: 18,
    lineHeight: 18,
    fontWeight: "600",
  },
});
