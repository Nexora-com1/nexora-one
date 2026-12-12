import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
} from "react-native";

export const crystal = {
  ink: "#302a3e",
  muted: "#918a9f",
  purple: "#7657d8",
  border: "#ebe6f3",
  surface: "rgba(255,255,255,0.94)",
  background: "#f7f5fb",
};

export function CrystalPage({
  eyebrow,
  title,
  description,
  children,
  actionLabel,
  onAction,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const router = useRouter();
  const compact = useWindowDimensions().width < 740;
  return (
    <View style={styles.page}>
      <LinearGradient colors={["#fbfaff", "#f4f0fb", "#faf9fd"]} start={{x:0,y:0}} end={{x:1,y:1}} style={StyleSheet.absoluteFill} />
      <View style={[styles.header, compact && styles.headerCompact]}>
        <Pressable onPress={() => router.push("/dashboard")} style={styles.brand}>
          <View style={styles.brandMark}><Text style={styles.brandMarkText}>N</Text></View>
          <View><Text style={styles.brandName}>nexora</Text><Text style={styles.brandCaption}>ONE WORKSPACE</Text></View>
        </Pressable>
        <View style={styles.headerButtons}>
          {actionLabel && onAction ? <Pressable onPress={onAction} style={styles.primaryButton}><Text style={styles.primaryButtonText}>{actionLabel}</Text></Pressable> : null}
          <Pressable onPress={() => router.push("/dashboard")} style={styles.backButton}><Text style={styles.backButtonText}>← Dashboard</Text></Pressable>
        </View>
      </View>
      <ScrollView contentContainerStyle={[styles.content, compact && styles.contentCompact]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.heading}>
          <Text style={styles.eyebrow}>{eyebrow}</Text>
          <Text style={[styles.title, compact && styles.titleCompact]}>{title}</Text>
          <Text style={styles.description}>{description}</Text>
        </View>
        {children}
      </ScrollView>
    </View>
  );
}

export function CrystalCard({ children, style }: { children: ReactNode; style?: any }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...props}
        placeholderTextColor="#aaa3b5"
        style={[styles.input, props.multiline && styles.inputMultiline, props.style as any]}
      />
    </View>
  );
}

export function Button({
  label,
  onPress,
  busy,
  secondary,
  disabled,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{disabled: Boolean(disabled || busy)}}
      onPress={onPress}
      disabled={disabled || busy}
      style={({hovered, pressed}: any) => [
        secondary ? styles.secondaryButton : styles.primaryButton,
        hovered && styles.buttonHover,
        pressed && styles.buttonPressed,
        (disabled || busy) && styles.buttonDisabled,
      ]}
    >
      {busy ? <ActivityIndicator color={secondary ? "#7657d8" : "#fff"} size="small" /> : <Text style={secondary ? styles.secondaryButtonText : styles.primaryButtonText}>{label}</Text>}
    </Pressable>
  );
}

export function Choice({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.choice, active && styles.choiceActive]}>
      <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function Notice({ children, tone = "error" }: { children: ReactNode; tone?: "error" | "success" | "info" }) {
  return <View style={[styles.notice, tone === "success" && styles.noticeSuccess, tone === "info" && styles.noticeInfo]}><Text style={styles.noticeText}>{children}</Text></View>;
}

export function LoadingLine({ label = "Loading workspace…" }: { label?: string }) {
  return <View style={styles.loading}><ActivityIndicator color="#7657d8" /><Text style={styles.loadingText}>{label}</Text></View>;
}

export function SmallLabel({ children }: { children: ReactNode }) {
  return <Text style={styles.smallLabel}>{children}</Text>;
}

const styles = StyleSheet.create({
  page: { backgroundColor: crystal.background, flex: 1 },
  header: { alignItems: "center", backgroundColor: "rgba(255,255,255,0.86)", borderBottomColor: "#eeeaf5", borderBottomWidth: 1, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 30, paddingVertical: 13 },
  headerCompact: { paddingHorizontal: 17 },
  brand: { alignItems: "center", flexDirection: "row", gap: 9 },
  brandMark: { alignItems: "center", backgroundColor: crystal.purple, borderRadius: 11, height: 34, justifyContent: "center", width: 34, shadowColor: "#8a70d0", shadowOpacity: 0.24, shadowRadius: 9 },
  brandMarkText: { color: "#fff", fontSize: 15, fontWeight: "900" },
  brandName: { color: "#302a3e", fontSize: 16, fontWeight: "800", letterSpacing: -0.4 },
  brandCaption: { color: "#aaa3b5", fontSize: 7, fontWeight: "800", letterSpacing: 1.1, marginTop: 1 },
  headerButtons: { alignItems: "center", flexDirection: "row", gap: 8 },
  backButton: { borderColor: "#e9e4f0", borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9 },
  backButtonText: { color: "#746a87", fontSize: 10, fontWeight: "700" },
  content: { alignSelf: "center", gap: 16, maxWidth: 1180, paddingBottom: 40, paddingHorizontal: 32, paddingTop: 28, width: "100%" },
  contentCompact: { gap: 13, paddingHorizontal: 16, paddingTop: 21 },
  heading: { marginBottom: 3 },
  eyebrow: { color: "#8f7abb", fontSize: 9, fontWeight: "800", letterSpacing: 1.7 },
  title: { color: "#302a3e", fontSize: 29, fontWeight: "800", letterSpacing: -0.9, marginTop: 6 },
  titleCompact: { fontSize: 25 },
  description: { color: "#90899e", fontSize: 12, lineHeight: 19, marginTop: 6, maxWidth: 690 },
  card: { backgroundColor: crystal.surface, borderColor: crystal.border, borderRadius: 17, borderWidth: 1, padding: 18, shadowColor: "#6d5a92", shadowOpacity: 0.055, shadowRadius: 17, elevation: 1 },
  field: { gap: 6, marginBottom: 11 },
  label: { color: "#645a76", fontSize: 10, fontWeight: "800" },
  input: { backgroundColor: "#fbfaff", borderColor: "#ebe6f3", borderRadius: 10, borderWidth: 1, color: crystal.ink, fontSize: 12, minHeight: 42, paddingHorizontal: 12, paddingVertical: 10 },
  inputMultiline: { minHeight: 76, textAlignVertical: "top" },
  primaryButton: { alignItems: "center", backgroundColor: crystal.purple, borderRadius: 10, justifyContent: "center", minHeight: 40, paddingHorizontal: 14, paddingVertical: 10, shadowColor: "#7657d8", shadowOpacity: 0.2, shadowRadius: 9 },
  primaryButtonText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  secondaryButton: { alignItems: "center", backgroundColor: "#f5f1fd", borderColor: "#e6def4", borderRadius: 10, borderWidth: 1, justifyContent: "center", minHeight: 40, paddingHorizontal: 13, paddingVertical: 9 },
  secondaryButtonText: { color: "#7055c2", fontSize: 10, fontWeight: "800" },
  buttonHover: { opacity: 0.92, transform: [{translateY:-1}] },
  buttonPressed: { opacity: 0.78 },
  buttonDisabled: { opacity: 0.55 },
  choice: { backgroundColor: "#fbfaff", borderColor: "#ebe6f3", borderRadius: 9, borderWidth: 1, paddingHorizontal: 11, paddingVertical: 8 },
  choiceActive: { backgroundColor: "#f0ebff", borderColor: "#c8b8f2" },
  choiceText: { color: "#938ba1", fontSize: 9, fontWeight: "800" },
  choiceTextActive: { color: "#7055c2" },
  notice: { backgroundColor: "#fff4f5", borderColor: "#f0d8dd", borderRadius: 10, borderWidth: 1, marginVertical: 7, padding: 10 },
  noticeSuccess: { backgroundColor: "#effaf6", borderColor: "#d6efe6" },
  noticeInfo: { backgroundColor: "#f3f0ff", borderColor: "#e5ddf8" },
  noticeText: { color: "#8d5361", fontSize: 10, lineHeight: 16 },
  loading: { alignItems: "center", flexDirection: "row", gap: 10, padding: 15 },
  loadingText: { color: "#9690a1", fontSize: 10 },
  smallLabel: { color: "#a49cad", fontSize: 8, fontWeight: "800", letterSpacing: 1.1, marginBottom: 7 },
});
