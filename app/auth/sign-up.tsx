import { Link, useRouter } from "expo-router";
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
import { signUpWithEmail } from "@/lib/auth";
import { AuthBackdrop, EyeIcon, LockIcon, MailIcon, NexoraBrand, useMotionEnabled } from "@/components/auth/AuthVisuals";

type FocusedField = "fullName" | "email" | "password" | null;

function ProfileIcon({ color }: { color: string }) {
  return (
    <View style={styles.profileIcon} accessible={false}>
      <View style={[styles.profileHead, { borderColor: color }]} />
      <View style={[styles.profileShoulders, { borderColor: color }]} />
    </View>
  );
}

export default function SignUpScreen() {
  const router = useRouter();
  const fullNameInput = useRef<TextInput>(null);
  const emailInput = useRef<TextInput>(null);
  const passwordInput = useRef<TextInput>(null);
  const entrance = useRef(new Animated.Value(0)).current;
  const motionEnabled = useMotionEnabled();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [focusedField, setFocusedField] = useState<FocusedField>(null);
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
    setSuccess("");

    if (!fullName.trim() || !email.trim() || !password.trim()) {
      setError("Full name, email and password are required.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setLoading(true);

    try {
      await signUpWithEmail({ email: email.trim(), password, fullName: fullName.trim() });
      setSuccess("Account created. Check your email to confirm it before signing in.");
      setTimeout(() => router.replace("/auth/sign-in"), 1200);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unable to create account.");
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
            <Text style={styles.eyebrow}>YOUR NEXT CHAPTER STARTS HERE</Text>
            <Text style={styles.title}>Create your account</Text>
            <Text style={styles.subtitle}>Set up your Nexora One workspace.</Text>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Full name</Text>
            <View style={[styles.field, focusedField === "fullName" && styles.fieldFocused]}>
              <ProfileIcon color={focusedField === "fullName" ? "#8ddfff" : "#8490ad"} />
              <TextInput
                ref={fullNameInput}
                accessibilityLabel="Full name"
                accessibilityHint="Enter your full name"
                autoCapitalize="words"
                autoComplete="name"
                autoCorrect={false}
                placeholder="Your full name"
                placeholderTextColor="#75809b"
                returnKeyType="next"
                selectionColor="#81ddff"
                textContentType="name"
                value={fullName}
                onBlur={() => setFocusedField((current) => (current === "fullName" ? null : current))}
                onChangeText={setFullName}
                onFocus={() => setFocusedField("fullName")}
                onSubmitEditing={() => emailInput.current?.focus()}
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Email</Text>
            <View style={[styles.field, focusedField === "email" && styles.fieldFocused]}>
              <MailIcon color={focusedField === "email" ? "#8ddfff" : "#8490ad"} />
              <TextInput
                ref={emailInput}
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
                accessibilityHint="Create a password with at least eight characters"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                placeholderTextColor="#75809b"
                returnKeyType="go"
                selectionColor="#81ddff"
                secureTextEntry={!passwordVisible}
                textContentType="newPassword"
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

          {error ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {error}
            </Text>
          ) : null}

          {success ? (
            <Text accessibilityLiveRegion="polite" style={styles.success}>
              {success}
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
                  <Text style={styles.submitText}>Create account</Text>
                  <Text style={styles.submitArrow}>→</Text>
                </>
              )}
            </LinearGradient>
          </Pressable>

          <Text style={styles.securityNote}>Secure access to your Nexora workspace</Text>
        </Animated.View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account?</Text>
          <Link href="/auth/sign-in" asChild>
            <Pressable accessibilityRole="link">
              <Text style={styles.signInText}>Sign in</Text>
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
  title: { color: "#f6f7ff", fontSize: 28, fontWeight: "700", letterSpacing: -0.6, textAlign: "center" },
  subtitle: { color: "#9ca7c2", fontSize: 14, marginTop: 9, textAlign: "center" },
  fieldGroup: { marginBottom: 16 },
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
  profileIcon: { alignItems: "center", height: 18, justifyContent: "center", width: 18 },
  profileHead: { borderRadius: 5, borderWidth: 1.5, height: 7, marginBottom: 2, width: 7 },
  profileShoulders: {
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    height: 7,
    width: 13,
  },
  input: { color: "#edf3ff", flex: 1, fontSize: 15, minHeight: 52, paddingVertical: 0 },
  visibilityButton: { alignItems: "center", justifyContent: "center", minHeight: 38, minWidth: 30 },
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
  success: {
    backgroundColor: "rgba(84, 229, 173, 0.1)",
    borderColor: "rgba(84, 229, 173, 0.24)",
    borderRadius: 10,
    borderWidth: 1,
    color: "#a5f3d0",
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
  signInText: { color: "#ecf2ff", fontSize: 13, fontWeight: "700" },
});
