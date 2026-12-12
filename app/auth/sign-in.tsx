import { Link, useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { signInWithEmail } from "@/lib/auth";
import { getPendingWorkspaceInvitation } from "@/lib/workspaces";
import { AuthBackdrop, EyeIcon, LockIcon, MailIcon, NexoraBrand, useMotionEnabled } from "@/components/auth/AuthVisuals";

export default function SignInScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ inviteToken?: string }>();
  const passwordInput = useRef<TextInput>(null);
  const entrance = useRef(new Animated.Value(0)).current;
  const motionEnabled = useMotionEnabled();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [focusedField, setFocusedField] = useState<"email" | "password" | null>(null);
  const [buttonHovered, setButtonHovered] = useState(false);

  useEffect(() => {
    if (!motionEnabled) {
      entrance.setValue(1);
      return;
    }

    entrance.setValue(0);
    const animation = Animated.timing(entrance, {
      toValue: 1,
      duration: 620,
      easing: (value) => 1 - Math.pow(1 - value, 3),
      useNativeDriver: Platform.OS !== "web",
    });
    animation.start();
    return () => animation.stop();
  }, [entrance, motionEnabled]);

  async function handleSubmit() {
    setError("");

    if (!email.trim() || !password.trim()) {
      setError("Email and password are required.");
      return;
    }

    setLoading(true);

    try {
      await signInWithEmail({ email: email.trim(), password });
      const inviteToken = params.inviteToken || await getPendingWorkspaceInvitation();
      if (inviteToken) router.replace({ pathname: "/auth/accept-invitation" as any, params: { token: inviteToken } } as any);
      else router.replace("/");
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  const cardOpacity = entrance;
  const cardTranslateY = entrance.interpolate({ inputRange: [0, 1], outputRange: [18, 0] });

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="light" />
      <AuthBackdrop />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <NexoraBrand />

        <Animated.View style={[styles.card, { opacity: cardOpacity, transform: [{ translateY: cardTranslateY }] }]}>
          <View style={styles.cardGlow} />
          <View style={styles.heading}>
            <Text style={styles.eyebrow}>YOUR WORKSPACE, WAITING</Text>
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>Sign in to continue to Nexora One.</Text>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email</Text>
            <View style={[styles.field, focusedField === "email" && styles.fieldFocused]}>
              <MailIcon color={focusedField === "email" ? "#8ddfff" : "#8490ad"} />
              <TextInput
                accessibilityLabel="Email address"
                accessibilityHint="Enter the email address for your Nexora account"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                keyboardType="email-address"
                placeholder="name@company.com"
                placeholderTextColor="#75809b"
                returnKeyType="next"
                selectionColor="#81ddff"
                textContentType="emailAddress"
                value={email}
                onBlur={() => setFocusedField((current) => (current === "email" ? null : current))}
                onChangeText={setEmail}
                onFocus={() => setFocusedField("email")}
                onSubmitEditing={() => passwordInput.current?.focus()}
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Password</Text>
            <View style={[styles.field, focusedField === "password" && styles.fieldFocused]}>
              <LockIcon color={focusedField === "password" ? "#8ddfff" : "#8490ad"} />
              <TextInput
                ref={passwordInput}
                accessibilityLabel="Password"
                accessibilityHint="Enter your Nexora account password"
                autoComplete="current-password"
                placeholder="Your password"
                placeholderTextColor="#75809b"
                returnKeyType="go"
                selectionColor="#81ddff"
                secureTextEntry={!passwordVisible}
                textContentType="password"
                value={password}
                onBlur={() => setFocusedField((current) => (current === "password" ? null : current))}
                onChangeText={setPassword}
                onFocus={() => setFocusedField("password")}
                onSubmitEditing={handleSubmit}
                style={styles.input}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={passwordVisible ? "Hide password" : "Show password"}
                hitSlop={10}
                onPress={() => setPasswordVisible((visible) => !visible)}
                style={styles.visibilityButton}
              >
                <EyeIcon color="#a7b1ca" crossed={passwordVisible} />
              </Pressable>
            </View>
          </View>

          <View style={styles.forgotRow}>
            <Link href="/auth/forgot-password" asChild>
              <Pressable accessibilityRole="link" hitSlop={8}>
                <Text style={styles.forgotText}>Forgot password?</Text>
              </Pressable>
            </Link>
          </View>

          {error ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {error}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy: loading, disabled: loading }}
            disabled={loading}
            onHoverIn={() => setButtonHovered(true)}
            onHoverOut={() => setButtonHovered(false)}
            onPress={handleSubmit}
            style={({ pressed }) => [styles.submitButton, buttonHovered && styles.submitHovered, pressed && styles.submitPressed]}
          >
            <LinearGradient
              colors={["#43d6f4", "#4779ff", "#7557e9"]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.submitGradient}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={styles.submitText}>Sign in</Text>
                  <Text style={styles.submitArrow}>→</Text>
                </>
              )}
            </LinearGradient>
          </Pressable>

          <Text style={styles.securityNote}>Secure access to your Nexora workspace</Text>
        </Animated.View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>New to Nexora?</Text>
          <Link href="/auth/sign-up" asChild>
            <Pressable accessibilityRole="link">
              <Text style={styles.signUpText}>Create an account</Text>
            </Pressable>
          </Link>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: "#050713", flex: 1 },
  scrollContent: {
    alignItems: "center",
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingVertical: 34,
  },
  card: {
    backgroundColor: "rgba(9, 13, 30, 0.88)",
    borderColor: "rgba(159, 190, 255, 0.2)",
    borderRadius: 24,
    borderWidth: 1,
    maxWidth: 448,
    overflow: "hidden",
    paddingHorizontal: 30,
    paddingTop: 34,
    paddingBottom: 28,
    shadowColor: "#376fff",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.24,
    shadowRadius: 46,
    width: "100%",
  },
  cardGlow: {
    backgroundColor: "rgba(56, 107, 236, 0.11)",
    borderRadius: 150,
    height: 260,
    position: "absolute",
    right: -160,
    top: -205,
    width: 340,
  },
  heading: { alignItems: "center", marginBottom: 27 },
  eyebrow: { color: "#86d7f4", fontSize: 9, fontWeight: "700", letterSpacing: 2, marginBottom: 12 },
  title: { color: "#f6f7ff", fontSize: 29, fontWeight: "700", letterSpacing: -0.6 },
  subtitle: { color: "#9ca7c2", fontSize: 14, marginTop: 9, textAlign: "center" },
  fieldGroup: { marginBottom: 17 },
  label: { color: "#c1c9dc", fontSize: 12, fontWeight: "600", marginBottom: 8 },
  field: {
    alignItems: "center",
    backgroundColor: "rgba(4, 8, 20, 0.72)",
    borderColor: "rgba(137, 151, 188, 0.22)",
    borderRadius: 13,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 15,
  },
  fieldFocused: {
    borderColor: "rgba(105, 215, 255, 0.84)",
    shadowColor: "#2fbfff",
    shadowOpacity: 0.16,
    shadowRadius: 14,
  },
  input: { color: "#edf3ff", flex: 1, fontSize: 15, minHeight: 52, paddingVertical: 0 },
  visibilityButton: { alignItems: "center", justifyContent: "center", minHeight: 38, minWidth: 30 },
  forgotRow: { alignItems: "flex-end", marginTop: -4, marginBottom: 19 },
  forgotText: { color: "#76c9f4", fontSize: 12, fontWeight: "600" },
  error: {
    backgroundColor: "rgba(255, 108, 133, 0.1)",
    borderColor: "rgba(255, 124, 149, 0.26)",
    borderRadius: 10,
    borderWidth: 1,
    color: "#ffb1bf",
    fontSize: 13,
    marginBottom: 14,
    padding: 11,
  },
  submitButton: { borderRadius: 14, shadowColor: "#4278ff", shadowOpacity: 0.35, shadowRadius: 20, width: "100%" },
  submitHovered: { shadowOpacity: 0.62, shadowRadius: 25 },
  submitPressed: { opacity: 0.88, transform: [{ scale: 0.985 }] },
  submitGradient: {
    alignItems: "center",
    borderColor: "rgba(197, 242, 255, 0.35)",
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    height: 54,
    justifyContent: "center",
  },
  submitText: { color: "#fff", fontSize: 15, fontWeight: "700", letterSpacing: 0.2 },
  submitArrow: { color: "#fff", fontSize: 18, lineHeight: 20 },
  securityNote: { color: "#7783a1", fontSize: 11, marginTop: 18, textAlign: "center" },
  footer: { alignItems: "center", flexDirection: "row", gap: 6, justifyContent: "center", marginTop: 25 },
  footerText: { color: "#8b95b0", fontSize: 13 },
  signUpText: { color: "#ecf2ff", fontSize: 13, fontWeight: "700" },
});
