import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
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
import { AuthBackdrop, NexoraBrand } from "@/components/auth/AuthVisuals";
import {
  createOrganization,
  getCurrentUserOrganizations,
  setActiveOrganizationId,
} from "@/lib/organizations";

type SetupFieldProps = {
  hint: string;
  label: string;
  optional?: boolean;
} & Pick<TextInputProps, "autoCapitalize" | "keyboardType" | "maxLength" | "onChangeText" | "placeholder" | "value">;

function SetupField({ hint, label, optional, ...inputProps }: SetupFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        {label}
        {optional ? <Text style={styles.optional}>  OPTIONAL</Text> : null}
      </Text>
      <Text style={styles.fieldHint}>{hint}</Text>
      <TextInput
        {...inputProps}
        accessibilityLabel={optional ? `${label}, optional` : label}
        placeholderTextColor="#77829e"
        style={styles.input}
      />
    </View>
  );
}

export default function CreateOrganizationScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const compact = width < 880;
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState("US");
  const [timeZone, setTimeZone] = useState("UTC");
  const [workspaceType, setWorkspaceType] = useState<"small_retail" | "organization">("organization");
  const [memberLabel, setMemberLabel] = useState("team member");
  const [loading, setLoading] = useState(false);
  const [checkingWorkspace, setCheckingWorkspace] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function resumeExistingWorkspace() {
      try {
        const organizations = await getCurrentUserOrganizations();
        if (organizations.length) {
          await setActiveOrganizationId(organizations[0].id);
          if (!cancelled) router.replace("/");
          return;
        }
      } catch {
        // Keep the setup form available if the check cannot complete.
      }

      if (!cancelled) setCheckingWorkspace(false);
    }

    void resumeExistingWorkspace();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleSubmit() {
    setError("");

    if (!name.trim()) {
      setError("Add a business name to continue.");
      return;
    }

    setLoading(true);
    try {
      // A prior submit may have created the workspace before the old settings update failed.
      const existingOrganizations = await getCurrentUserOrganizations();
      if (existingOrganizations.length) {
        await setActiveOrganizationId(existingOrganizations[0].id);
        router.replace("/");
        return;
      }

      await createOrganization({
        name: name.trim(),
        currency: currency.trim().toUpperCase(),
        country: country.trim().toUpperCase(),
        timeZone: timeZone.trim(),
        businessEmail: email.trim() || undefined,
        workspaceType,
        memberLabel,
      });

      router.replace("/");
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "We couldn't create your workspace. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (checkingWorkspace) {
    return (
      <View style={[styles.root, styles.checkingRoot]}>
        <AuthBackdrop />
        <View style={styles.checkingState}>
          <NexoraBrand />
          <ActivityIndicator color="#b5f4ff" />
          <Text style={styles.checkingText}>Checking your workspace…</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <AuthBackdrop />
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: compact ? 18 : 42, paddingVertical: compact ? 30 : 48 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.layout, compact && styles.layoutCompact]}>
          {!compact ? (
            <View style={styles.intro}>
              <NexoraBrand />
              <Text style={styles.eyebrow}>YOUR BUSINESS, IN ONE PLACE</Text>
              <Text style={styles.heroTitle}>A clearer way to run your business.</Text>
              <Text style={styles.heroCopy}>
                Your workspace is your home inside Nexora One. It brings your customers, projects, tasks,
                invoices, and team together in one organized place.
              </Text>
              <View style={styles.featureList}>
                <Text style={styles.feature}>Customers and business details</Text>
                <Text style={styles.feature}>Projects, tasks, and deadlines</Text>
                <Text style={styles.feature}>Invoices and payment records</Text>
              </View>
            </View>
          ) : null}

          <View style={[styles.card, compact && styles.cardCompact]}>
            {compact ? <NexoraBrand /> : null}
            <View style={styles.cardTopline}>
              <Text style={styles.cardEyebrow}>WORKSPACE SETUP</Text>
              <Text style={styles.step}>01 / 01</Text>
            </View>
            <Text style={styles.title}>Create your first workspace</Text>
            <Text style={styles.subtitle}>
              Add a few details so Nexora One can organize your business the right way.
            </Text>

            <View style={styles.typeSection}>
              <Text style={styles.typeLabel}>Choose your workspace</Text>
              <Text style={styles.typeHint}>Nexora One will tailor your dashboard and tools to fit.</Text>
              <View style={[styles.typeGrid, compact && styles.typeGridCompact]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: workspaceType === "small_retail" }}
                  onPress={() => setWorkspaceType("small_retail")}
                  style={[styles.typeCard, workspaceType === "small_retail" && styles.typeCardSelected]}
                >
                  <Text style={styles.typeIcon}>▣</Text>
                  <Text style={styles.typeTitle}>Small retail</Text>
                  <Text style={styles.typeDescription}>Products, live stock, and quick checkout.</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: workspaceType === "organization" }}
                  onPress={() => setWorkspaceType("organization")}
                  style={[styles.typeCard, workspaceType === "organization" && styles.typeCardSelected]}
                >
                  <Text style={styles.typeIcon}>◈</Text>
                  <Text style={styles.typeTitle}>Organization</Text>
                  <Text style={styles.typeDescription}>Customers, projects, team work, and invoices.</Text>
                </Pressable>
              </View>
            </View>

            <SetupField
              label="Business name"
              hint="The name your team will see across Nexora One."
              value={name}
              onChangeText={setName}
              placeholder="e.g. Acme Studio"
              autoCapitalize="words"
              maxLength={120}
            />
            <SetupField
              label="Default currency"
              hint={workspaceType === "small_retail" ? "Used for product prices and sales. Enter a 3-letter code, like USD or NGN." : "Used for invoices and project budgets. Enter a 3-letter code, like USD or NGN."}
              value={currency}
              onChangeText={setCurrency}
              placeholder="USD"
              autoCapitalize="characters"
              maxLength={3}
            />
            <SetupField
              label="Country or region"
              hint="Where the business is based. Enter a 2-letter code, like US or NG."
              value={country}
              onChangeText={setCountry}
              placeholder="US"
              autoCapitalize="characters"
              maxLength={2}
            />
            <SetupField
              label="Time zone"
              hint="Sets the local time shown for dates and deadlines, like Africa/Lagos."
              value={timeZone}
              onChangeText={setTimeZone}
              placeholder="UTC"
              autoCapitalize="none"
              maxLength={100}
            />
            <SetupField
              label="Business contact email"
              hint="An optional contact address for this business."
              optional
              value={email}
              onChangeText={setEmail}
              placeholder="name@business.com"
              autoCapitalize="none"
              keyboardType="email-address"
              maxLength={254}
            />

            <SetupField
              label="What should we call your team?"
              hint="Choose the name shown for people in your workspace. Their job titles and access levels stay separate."
              optional
              value={memberLabel}
              onChangeText={setMemberLabel}
              placeholder="team member"
              autoCapitalize="words"
              maxLength={40}
            />

            {error ? (
              <View style={styles.errorBox} accessibilityRole="alert">
                <Text style={styles.error}>{error}</Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: loading }}
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleSubmit}
              disabled={loading}
            >
              <LinearGradient
                colors={["#b5f4ff", "#91c8ff", "#c2a5ff"]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={styles.buttonGradient}
              >
                {loading ? (
                  <ActivityIndicator color="#101629" />
                ) : (
                  <Text style={styles.buttonText}>Create workspace</Text>
                )}
              </LinearGradient>
            </Pressable>
            <Text style={styles.privacyNote}>Your workspace is private to you and the teammates you invite.</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  typeSection: { marginBottom: 20 },
  typeLabel: { color: "#edf1ff", fontSize: 13, fontWeight: "700", marginBottom: 4 },
  typeHint: { color: "#919db9", fontSize: 12, lineHeight: 18, marginBottom: 10 },
  typeGrid: { flexDirection: "row", gap: 10 },
  typeGridCompact: { flexDirection: "column" },
  typeCard: { backgroundColor: "rgba(5, 9, 22, 0.55)", borderColor: "rgba(159,178,227,0.19)", borderRadius: 14, borderWidth: 1, flex: 1, minHeight: 120, padding: 14 },
  typeCardSelected: { backgroundColor: "rgba(127,103,225,0.15)", borderColor: "rgba(178,161,255,0.72)" },
  typeIcon: { color: "#c9baff", fontSize: 19, marginBottom: 7 },
  typeTitle: { color: "#f5f7ff", fontSize: 13, fontWeight: "700" },
  typeDescription: { color: "#aab5cf", fontSize: 11, lineHeight: 16, marginTop: 5 },
  root: { backgroundColor: "#050713", flex: 1 },
  checkingRoot: { alignItems: "center", justifyContent: "center" },
  checkingState: { alignItems: "center", gap: 8, padding: 24 },
  checkingText: { color: "#aab5cf", fontSize: 13, marginTop: 8 },
  scrollContent: { flexGrow: 1, justifyContent: "center" },
  layout: {
    alignItems: "center",
    alignSelf: "center",
    flexDirection: "row",
    gap: 56,
    maxWidth: 1120,
    width: "100%",
  },
  layoutCompact: { alignItems: "stretch", flexDirection: "column", gap: 28 },
  intro: { flex: 1, maxWidth: 470, paddingHorizontal: 8 },
  eyebrow: { color: "#8fdcf7", fontSize: 11, fontWeight: "800", letterSpacing: 2.3, marginBottom: 16 },
  heroTitle: { color: "#f5f7ff", fontSize: 42, fontWeight: "700", letterSpacing: -1.3, lineHeight: 50 },
  heroCopy: { color: "#aeb8d1", fontSize: 16, lineHeight: 26, marginTop: 17, maxWidth: 440 },
  featureList: { gap: 12, marginTop: 30 },
  feature: { color: "#d8def0", fontSize: 14, lineHeight: 20 },
  card: {
    backgroundColor: "rgba(12, 18, 38, 0.94)",
    borderColor: "rgba(172, 194, 255, 0.19)",
    borderRadius: 26,
    borderWidth: 1,
    flex: 1,
    maxWidth: 530,
    padding: 32,
    shadowColor: "#406fff",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.16,
    shadowRadius: 44,
    width: "100%",
  },
  cardCompact: { alignSelf: "center", maxWidth: 560, padding: 24 },
  cardTopline: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginBottom: 14 },
  cardEyebrow: { color: "#8fdcf7", fontSize: 10, fontWeight: "800", letterSpacing: 1.8 },
  step: { color: "#8290b2", fontSize: 11, fontWeight: "700", letterSpacing: 1.2 },
  title: { color: "#f5f7ff", fontSize: 29, fontWeight: "700", letterSpacing: -0.7, lineHeight: 36 },
  subtitle: { color: "#aab5cf", fontSize: 14, lineHeight: 22, marginBottom: 24, marginTop: 9 },
  field: { marginBottom: 17 },
  fieldLabel: { color: "#edf1ff", fontSize: 13, fontWeight: "700", marginBottom: 5 },
  optional: { color: "#8995b3", fontSize: 9, fontWeight: "700", letterSpacing: 0.8 },
  fieldHint: { color: "#919db9", fontSize: 12, lineHeight: 18, marginBottom: 8 },
  input: {
    backgroundColor: "rgba(5, 9, 22, 0.8)",
    borderColor: "rgba(159, 178, 227, 0.24)",
    borderRadius: 12,
    borderWidth: 1,
    color: "#f4f6ff",
    fontSize: 15,
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  errorBox: {
    backgroundColor: "rgba(248, 113, 113, 0.09)",
    borderColor: "rgba(252, 165, 165, 0.35)",
    borderRadius: 11,
    borderWidth: 1,
    marginBottom: 15,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  error: { color: "#ffb4b4", fontSize: 13, lineHeight: 19 },
  button: { borderRadius: 13, marginTop: 2, overflow: "hidden" },
  buttonGradient: { alignItems: "center", justifyContent: "center", minHeight: 54, paddingHorizontal: 16, paddingVertical: 14 },
  buttonText: { color: "#11172a", fontSize: 15, fontWeight: "800", letterSpacing: 0.2 },
  buttonDisabled: { opacity: 0.65 },
  privacyNote: { color: "#77829e", fontSize: 11, lineHeight: 17, marginTop: 15, textAlign: "center" },
});
