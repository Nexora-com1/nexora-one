import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { signOut } from "@/lib/auth";
import {
  getActiveOrganizationId,
  getCurrentUserOrganizations,
  getCurrentUser,
  getProfileAvatarDisplayUrl,
  getWorkspaceMembers,
  setActiveOrganizationId as saveActiveOrganizationId,
  type OrganizationSummary,
  type WorkspaceMember,
} from "@/lib/organizations";
import { getSupabaseClient } from "@/lib/supabase";

type AnalyticsDay = {
  day: string;
  revenue: number;
  transaction_count: number;
  average_transaction: number;
  customer_count: number;
  member_count: number;
  low_stock_count: number;
};

type CustomerRow = {
  id: string;
  name: string;
  email: string | null;
  created_at: string;
};

type ChartBucket = { label: string; revenue: number; from: string; to: string };

const PERIODS = [7, 30, 90] as const;

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return currency + " " + Math.round(value).toLocaleString();
  }
}

function shortDate(value: string) {
  const date = new Date(value + "T12:00:00");
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function initials(name: string | null | undefined) {
  return (name || "N").trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("") || "N";
}

function NavLink({ label, symbol, active, onPress }: { label: string; symbol: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ hovered, pressed }: any) => [
        styles.navLink,
        active && styles.navLinkActive,
        hovered && !active && styles.navLinkHover,
        pressed && styles.navLinkPressed,
      ]}
    >
      <Text style={[styles.navSymbol, active && styles.navSymbolActive]}>{symbol}</Text>
      <Text style={[styles.navText, active && styles.navTextActive]}>{label}</Text>
      {active ? <View style={styles.navDot} /> : null}
    </Pressable>
  );
}

function InteractiveCard({ children, style }: { children: React.ReactNode; style?: any }) {
  const scale = useRef(new Animated.Value(1)).current;
  const animate = (toValue: number) => Animated.spring(scale, { toValue, speed: 18, bounciness: 3, useNativeDriver: true }).start();
  return (
    <Pressable onHoverIn={() => animate(1.012)} onHoverOut={() => animate(1)} onPressIn={() => animate(0.994)} onPressOut={() => animate(1)}>
      <Animated.View style={[styles.card, style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

function MetricCard({ label, value, detail, symbol, accent }: { label: string; value: string; detail: string; symbol: string; accent: string }) {
  return (
    <InteractiveCard style={styles.metricCard}>
      <View style={styles.metricTop}>
        <View style={[styles.metricIcon, { backgroundColor: accent + "16", borderColor: accent + "35" }]}>
          <Text style={[styles.metricIconText, { color: accent }]}>{symbol}</Text>
        </View>
        <Text style={styles.metricMore}>↗</Text>
      </View>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricDetail}>{detail}</Text>
    </InteractiveCard>
  );
}

function ChartBar({
  bucket, max, currency, selected, onSelect,
}: { bucket: ChartBucket; max: number; currency: string; selected: boolean; onSelect: () => void }) {
  const progress = useRef(new Animated.Value(0)).current;
  const ratio = Math.max(bucket.revenue / max, bucket.revenue > 0 ? 0.045 : 0.012);
  useEffect(() => {
    progress.setValue(0);
    Animated.spring(progress, { toValue: ratio, speed: 12, bounciness: 1, useNativeDriver: false }).start();
  }, [ratio, progress]);
  const height = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 130] });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={shortDate(bucket.from) + " revenue " + money(bucket.revenue, currency)}
      onPress={onSelect}
      onHoverIn={onSelect}
      style={styles.chartColumn}
    >
      <View style={styles.chartBarArea}>
        {selected ? <Text numberOfLines={1} style={styles.chartTooltip}>{money(bucket.revenue, currency)}</Text> : null}
        <View style={styles.chartTrack}>
          <Animated.View style={{ width: "100%", height, borderRadius: 9, overflow: "hidden" }}>
            <LinearGradient
              colors={selected ? ["#b89dff", "#7555d9"] : ["#d0c2ff", "#9477e9"]}
              start={{ x: 0.25, y: 0 }}
              end={{ x: 0.85, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        </View>
      </View>
      <Text style={[styles.chartLabel, selected && styles.chartLabelActive]}>{bucket.label}</Text>
    </Pressable>
  );
}

function RevenueChart({ rows, currency, period, onPeriodChange }: {
  rows: AnalyticsDay[];
  currency: string;
  period: number;
  onPeriodChange: (value: 7 | 30 | 90) => void;
}) {
  const buckets = useMemo<ChartBucket[]>(() => {
    if (!rows.length) return [];
    const groupSize = rows.length <= 7 ? 1 : Math.ceil(rows.length / 12);
    const result: ChartBucket[] = [];
    for (let start = 0; start < rows.length; start += groupSize) {
      const section = rows.slice(start, start + groupSize);
      const from = section[0].day;
      const to = section[section.length - 1].day;
      result.push({
        label: shortDate(from),
        from,
        to,
        revenue: section.reduce((sum, row) => sum + Number(row.revenue || 0), 0),
      });
    }
    return result;
  }, [rows]);
  const [selected, setSelected] = useState(-1);
  useEffect(() => setSelected(Math.max(0, buckets.length - 1)), [buckets]);
  const max = Math.max(1, ...buckets.map((bucket) => bucket.revenue));
  const total = buckets.reduce((sum, bucket) => sum + bucket.revenue, 0);

  return (
    <View style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <View>
          <Text style={styles.cardEyebrow}>REVENUE</Text>
          <Text style={styles.chartTitle}>{money(total, currency)}</Text>
          <Text style={styles.chartSubtitle}>Confirmed income across the selected period</Text>
        </View>
        <View style={styles.periodSwitch}>
          {PERIODS.map((days) => (
            <Pressable key={days} onPress={() => onPeriodChange(days)} style={[styles.periodButton, period === days && styles.periodButtonActive]}>
              <Text style={[styles.periodText, period === days && styles.periodTextActive]}>{days}D</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.chartArea}>
        {buckets.length ? buckets.map((bucket, index) => (
          <ChartBar
            key={bucket.from}
            bucket={bucket}
            max={max}
            currency={currency}
            selected={selected === index}
            onSelect={() => setSelected(index)}
          />
        )) : <Text style={styles.emptyText}>No sales in this period yet. Your activity will appear here.</Text>}
      </View>
      <View style={styles.chartFoot}>
        <Text style={styles.chartFootText}>{buckets[0] ? shortDate(buckets[0].from) : ""}</Text>
        <View style={styles.chartLegendDot} />
        <Text style={styles.chartFootText}>DAILY REVENUE</Text>
        <Text style={styles.chartFootText}>{buckets.length ? shortDate(buckets[buckets.length - 1].to) : ""}</Text>
      </View>
    </View>
  );
}

function Avatar({ url, name, size = 38 }: { url: string | null; name: string | null; size?: number }) {
  if (url) return <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  return (
    <View style={[styles.avatarFallback, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={styles.avatarInitial}>{initials(name)}</Text>
    </View>
  );
}

export default function DashboardScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const compact = width < 900;
  const [workspaces, setWorkspaces] = useState<OrganizationSummary[]>([]);
  const [workspace, setWorkspace] = useState<OrganizationSummary | null>(null);
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [analytics, setAnalytics] = useState<AnalyticsDay[]>([]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [profileName, setProfileName] = useState<string | null>(null);
  const [profileAvatar, setProfileAvatar] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const loadSequence = useRef(0);

  const loadWorkspace = useCallback(async (selectedWorkspace: OrganizationSummary, range: 7 | 30 | 90) => {
    const sequence = ++loadSequence.current;
    const supabase = getSupabaseClient();
    const [analyticsResult, customersResult, memberRows, user] = await Promise.all([
      supabase.rpc("get_business_dashboard_analytics", { p_business_id: selectedWorkspace.id, p_days: range }),
      supabase.from("customers").select("id, name, email, created_at").eq("business_id", selectedWorkspace.id).order("created_at", { ascending: false }).limit(5),
      getWorkspaceMembers(selectedWorkspace.id),
      getCurrentUser(),
    ]);
    if (!user) throw new Error("Your session has expired. Please sign in again.");
    if (analyticsResult.error) throw new Error(analyticsResult.error.message);
    if (customersResult.error) throw new Error(customersResult.error.message);
    const { data: profile, error: profileError } = await supabase.from("profiles").select("full_name, avatar_url").eq("id", user.id).maybeSingle();
    if (profileError) throw new Error(profileError.message);
    const signedMembers = await Promise.all(memberRows.slice(0, 5).map(async (member) => ({
      ...member,
      avatarUrl: await getProfileAvatarDisplayUrl(member.avatarUrl),
    })));
    const signedProfile = await getProfileAvatarDisplayUrl(profile?.avatar_url ?? null);
    if (sequence !== loadSequence.current) return;
    setWorkspace(selectedWorkspace);
    setAnalytics((analyticsResult.data ?? []) as AnalyticsDay[]);
    setCustomers(customersResult.data ?? []);
    setMembers(signedMembers);
    setProfileName(profile?.full_name ?? user.user_metadata?.full_name ?? user.email ?? null);
    setProfileAvatar(signedProfile);
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const next = await getCurrentUserOrganizations();
        if (!next.length) {
          router.replace("/onboarding/create-organization");
          return;
        }
        const saved = await getActiveOrganizationId();
        const selected = next.find((item) => item.id === saved) ?? next[0];
        if (active) setWorkspaces(next);
        await loadWorkspace(selected, days);
      } catch (caught) {
        if (active) {
          setError(caught instanceof Error ? caught.message : "We couldn't load your workspace.");
          if (/sign in|authentication|session has expired/i.test(caught instanceof Error ? caught.message : "")) router.replace("/auth/sign-in");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
      loadSequence.current += 1;
    };
  }, [days, loadWorkspace, router]));

  const revenue = analytics.reduce((sum, row) => sum + Number(row.revenue || 0), 0);
  const transactions = analytics.reduce((sum, row) => sum + Number(row.transaction_count || 0), 0);
  const average = transactions ? revenue / transactions : 0;
  const latestAnalytics = analytics[analytics.length - 1];
  const retail = workspace?.workspaceType === "small_retail";
  const nav = retail
    ? [
        { label: "Overview", symbol: "✦", route: "/dashboard" },
        { label: "Inventory", symbol: "▦", route: "/products" },
        { label: "Checkout", symbol: "＋", route: "/checkout" },
        { label: "Sales", symbol: "▤", route: "/sales" },
        { label: "Customers", symbol: "◎", route: "/customers" },
        { label: "Team", symbol: "◌", route: "/team" },
      ]
    : [
        { label: "Overview", symbol: "✦", route: "/dashboard" },
        { label: "Customers", symbol: "◎", route: "/customers" },
        { label: "Projects", symbol: "◈", route: null },
        { label: "Tasks", symbol: "◇", route: null },
        { label: "Team", symbol: "◌", route: "/team" },
        { label: "Invoices", symbol: "▤", route: null },
      ];

  async function chooseWorkspace(next: OrganizationSummary) {
    setPickerOpen(false);
    setLoading(true);
    try {
      await saveActiveOrganizationId(next.id);
      setWorkspaces(workspaces);
      await loadWorkspace(next, days);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't switch workspaces.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    router.replace("/auth/sign-in");
  }

  const content = (
    <ScrollView contentContainerStyle={[styles.content, compact && styles.contentCompact]} showsVerticalScrollIndicator={false}>
      <View style={[styles.topbar, compact && styles.topbarCompact]}>
        <View style={styles.topbarCopy}>
          <Text style={styles.eyebrow}>{retail ? "RETAIL WORKSPACE" : "BUSINESS WORKSPACE"}</Text>
          <Text style={styles.pageTitle}>Good to see you{profileName ? ", " + profileName.split(" ")[0] : ""}.</Text>
          <Text style={styles.pageSubtitle}>Here’s the latest from {workspace?.name ?? "your workspace"}.</Text>
        </View>
        <View style={[styles.topbarActions, compact && styles.topbarActionsCompact]}>
          <Pressable onPress={() => setPickerOpen((open) => !open)} style={styles.workspaceButton}>
            <View style={styles.workspacePip} />
            <Text numberOfLines={1} style={styles.workspaceButtonText}>{workspace?.name ?? "Workspace"}</Text>
            <Text style={styles.workspaceChevron}>{pickerOpen ? "⌃" : "⌄"}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={() => router.push("/profile")} style={styles.profileButton}>
            <Avatar url={profileAvatar} name={profileName} size={37} />
          </Pressable>
        </View>
      </View>

      {pickerOpen ? (
        <View style={styles.workspaceMenu}>
          <Text style={styles.menuEyebrow}>YOUR WORKSPACES</Text>
          {workspaces.map((item) => (
            <Pressable key={item.id} onPress={() => void chooseWorkspace(item)} style={styles.workspaceOption}>
              <View style={styles.workspacePip} />
              <View style={{ flex: 1 }}>
                <Text style={styles.workspaceOptionTitle}>{item.name}</Text>
                <Text style={styles.workspaceOptionMeta}>{item.workspaceType === "small_retail" ? "SMALL RETAIL" : "ORGANIZATION"} · {item.role.toUpperCase()}</Text>
              </View>
              {item.id === workspace?.id ? <Text style={styles.selectedCheck}>✓</Text> : null}
            </Pressable>
          ))}
        </View>
      ) : null}

      {compact ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mobileNav}>
          {nav.filter((item) => item.route).map((item) => (
            <NavLink key={item.label} label={item.label} symbol={item.symbol} active={item.label === "Overview"} onPress={() => router.push(item.route as any)} />
          ))}
        </ScrollView>
      ) : null}

      {error ? <View style={styles.errorBanner}><Text style={styles.errorTitle}>Some details didn’t load.</Text><Text style={styles.errorText}>{error}</Text></View> : null}

      <View style={[styles.hero, compact && styles.heroCompact]}>
        <LinearGradient colors={["#ffffff", "#f3eeff", "#ebe5ff"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.heroAura} />
        <View style={styles.heroAuraSmall} />
        <View style={styles.heroContent}>
          <View style={styles.heroBadge}><View style={styles.badgeDot} /><Text style={styles.heroBadgeText}>LIVE WORKSPACE OVERVIEW</Text></View>
          <Text style={styles.heroTitle}>{retail ? "Your shop, at a glance." : "Your business, in clear view."}</Text>
          <Text style={styles.heroCopy}>{retail ? "Sales, products, stock and people—together in one calm space." : "Customers, team activity and confirmed revenue—together in one calm space."}</Text>
          <View style={styles.heroActions}>
            {retail ? (
              <Pressable onPress={() => router.push("/checkout")} style={styles.primaryAction}><Text style={styles.primaryActionText}>＋  Start a sale</Text></Pressable>
            ) : (
              <Pressable onPress={() => router.push("/customers")} style={styles.primaryAction}><Text style={styles.primaryActionText}>＋  Add customer</Text></Pressable>
            )}
            <Pressable onPress={() => router.push("/team")} style={styles.secondaryAction}><Text style={styles.secondaryActionText}>Invite your team  →</Text></Pressable>
          </View>
        </View>
        {!compact ? <View style={styles.heroArt}>
          <View style={styles.heroOrbBack} />
          <View style={styles.heroOrb}>
            <LinearGradient colors={["#ffffff", "#dfd3ff", "#a68beb"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <Text style={styles.heroSparkle}>✦</Text>
          </View>
          <View style={styles.heroGlassTag}><Text style={styles.heroGlassTagLabel}>ACTIVE {workspace?.memberLabel.toUpperCase() ?? "TEAM"}</Text><Text style={styles.heroGlassTagValue}>{latestAnalytics?.member_count ?? 0} people</Text></View>
        </View> : null}
      </View>

      <View style={styles.metricsGrid}>
        <MetricCard label="Revenue" value={money(revenue, workspace?.currency ?? "USD")} detail={"Last " + days + " days"} symbol="↗" accent="#7657d8" />
        <MetricCard label={retail ? "Sales" : "Transactions"} value={transactions.toLocaleString()} detail={retail ? "Completed checkouts" : "Confirmed payments"} symbol="▤" accent="#3d9dba" />
        <MetricCard label="Average sale" value={money(average, workspace?.currency ?? "USD")} detail="Per transaction" symbol="◌" accent="#9a73df" />
        <MetricCard label="Customers" value={(latestAnalytics?.customer_count ?? 0).toLocaleString()} detail="In this workspace" symbol="◎" accent="#d18aaf" />
      </View>

      <View style={styles.mainGrid}>
        <View style={styles.chartWrap}>
          {loading ? <View style={styles.loadingCard}><ActivityIndicator color="#7657d8" /><Text style={styles.loadingText}>Refreshing your workspace…</Text></View> : (
            <RevenueChart rows={analytics} currency={workspace?.currency ?? "USD"} period={days} onPeriodChange={setDays} />
          )}
        </View>
        <InteractiveCard style={styles.insightCard}>
          <View style={styles.insightHeader}>
            <View>
              <Text style={styles.cardEyebrow}>WORKSPACE PULSE</Text>
              <Text style={styles.insightTitle}>{retail ? "Stock watch" : "Your people"}</Text>
            </View>
            <View style={styles.insightIcon}><Text style={styles.insightIconText}>{retail ? "▦" : "◌"}</Text></View>
          </View>
          {retail ? (
            <>
              <Text style={styles.insightValue}>{(latestAnalytics?.low_stock_count ?? 0).toLocaleString()}</Text>
              <Text style={styles.insightCopy}>products at or below their reorder level</Text>
              <Pressable onPress={() => router.push("/products")} style={styles.inlineAction}><Text style={styles.inlineActionText}>Review inventory  →</Text></Pressable>
            </>
          ) : (
            <>
              <Text style={styles.insightValue}>{(latestAnalytics?.member_count ?? 0).toLocaleString()}</Text>
              <Text style={styles.insightCopy}>people have access to this workspace</Text>
              <Pressable onPress={() => router.push("/team")} style={styles.inlineAction}><Text style={styles.inlineActionText}>Manage team  →</Text></Pressable>
            </>
          )}
          <View style={styles.insightDivider} />
          <Text style={styles.insightFoot}>{retail ? "Stock updates are recorded with each checkout." : "Keep roles clear and job titles tailored to your team."}</Text>
        </InteractiveCard>
      </View>

      <View style={styles.lowerGrid}>
        <InteractiveCard style={styles.listCard}>
          <View style={styles.listHeader}>
            <View><Text style={styles.cardEyebrow}>CUSTOMER MANAGEMENT</Text><Text style={styles.listTitle}>Recent customers</Text></View>
            <Pressable onPress={() => router.push("/customers")}><Text style={styles.viewAll}>View all  →</Text></Pressable>
          </View>
          {customers.length ? customers.slice(0, 4).map((customer) => (
            <View key={customer.id} style={styles.customerRow}>
              <View style={styles.customerIcon}><Text style={styles.customerIconText}>{initials(customer.name)}</Text></View>
              <View style={styles.customerCopy}><Text numberOfLines={1} style={styles.customerName}>{customer.name}</Text><Text numberOfLines={1} style={styles.customerEmail}>{customer.email || "Customer record"}</Text></View>
              <Text style={styles.customerDate}>{shortDate(customer.created_at.slice(0, 10))}</Text>
            </View>
          )) : <Text style={styles.emptyText}>Add your first customer to start building your business book.</Text>}
          <Pressable onPress={() => router.push("/customers")} style={styles.listFooter}><Text style={styles.inlineActionText}>Open customer book  →</Text></Pressable>
        </InteractiveCard>

        <InteractiveCard style={styles.listCard}>
          <View style={styles.listHeader}>
            <View><Text style={styles.cardEyebrow}>TEAM & ACCESS</Text><Text style={styles.listTitle}>Your {workspace?.memberLabel ?? "team"}</Text></View>
            <Pressable onPress={() => router.push("/team")}><Text style={styles.viewAll}>Manage  →</Text></Pressable>
          </View>
          {members.length ? members.slice(0, 4).map((member) => (
            <View key={member.userId} style={styles.memberRow}>
              <Avatar url={member.avatarUrl} name={member.fullName} size={36} />
              <View style={styles.memberCopy}><Text numberOfLines={1} style={styles.customerName}>{member.fullName || "Nexora member"}</Text><Text numberOfLines={1} style={styles.customerEmail}>{member.jobTitle}</Text></View>
              <Text style={styles.rolePill}>{member.role.toUpperCase()}</Text>
            </View>
          )) : <Text style={styles.emptyText}>Invite a trusted teammate to share the work.</Text>}
          <Pressable onPress={() => router.push("/team")} style={styles.listFooter}><Text style={styles.inlineActionText}>Invite someone  →</Text></Pressable>
        </InteractiveCard>
      </View>

      <Text style={styles.footerNote}>Nexora One · Built around the way your business works</Text>
    </ScrollView>
  );

  if (loading && !workspace) {
    return <View style={styles.loadingRoot}><ActivityIndicator color="#7657d8" size="large" /><Text style={styles.loadingText}>Opening your workspace…</Text></View>;
  }

  return (
    <View style={styles.root}>
      {!compact ? (
        <View style={styles.sidebar}>
          <View style={styles.brandRow}><View style={styles.brandMark}><Text style={styles.brandMarkText}>N</Text></View><View><Text style={styles.brandName}>nexora</Text><Text style={styles.brandSub}>ONE WORKSPACE</Text></View></View>
          <Text style={styles.sidebarEyebrow}>WORKSPACE</Text>
          <View style={styles.sideWorkspace}><View style={styles.workspacePip} /><View style={{ flex: 1 }}><Text numberOfLines={1} style={styles.sideWorkspaceName}>{workspace?.name ?? "Loading"}</Text><Text style={styles.sideWorkspaceType}>{retail ? "SMALL RETAIL" : "ORGANIZATION"}</Text></View><Text style={styles.workspaceChevron}>⌄</Text></View>
          <Text style={[styles.sidebarEyebrow, styles.navEyebrow]}>YOUR SPACE</Text>
          <View style={styles.navStack}>
            {nav.map((item) => item.route ? <NavLink key={item.label} label={item.label} symbol={item.symbol} active={item.label === "Overview"} onPress={() => item.label === "Overview" ? router.push("/dashboard") : router.push(item.route as any)} /> : (
              <View key={item.label} style={styles.navLinkMuted}><Text style={styles.navSymbol}>{item.symbol}</Text><Text style={styles.navText}>{item.label}</Text><Text style={styles.soonTag}>SOON</Text></View>
            ))}
          </View>
          <View style={styles.sidebarBottom}>
            <Pressable onPress={() => router.push("/profile")} style={styles.sideProfile}><Avatar url={profileAvatar} name={profileName} size={34} /><View style={{ flex: 1 }}><Text numberOfLines={1} style={styles.sideProfileName}>{profileName || "Your profile"}</Text><Text style={styles.sideProfileMeta}>{workspace?.role.toUpperCase() ?? "MEMBER"}</Text></View><Text style={styles.profileArrow}>›</Text></Pressable>
            <Pressable onPress={handleSignOut} style={styles.signOut}><Text style={styles.signOutGlyph}>↗</Text><Text style={styles.signOutText}>Sign out</Text></Pressable>
          </View>
        </View>
      ) : null}
      <View style={styles.main}>
        {compact ? (
          <View style={styles.mobileHeader}>
            <View style={styles.brandRow}><View style={styles.brandMark}><Text style={styles.brandMarkText}>N</Text></View><Text style={styles.brandName}>nexora</Text></View>
            <View style={styles.mobileActions}>
              <Pressable onPress={() => router.push("/profile")}><Avatar url={profileAvatar} name={profileName} size={34} /></Pressable>
              <Pressable onPress={handleSignOut} style={styles.mobileSignOut}><Text style={styles.signOutText}>Sign out</Text></Pressable>
            </View>
          </View>
        ) : null}
        {content}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: "#f7f5fb", flex: 1, flexDirection: "row" },
  sidebar: { backgroundColor: "rgba(255,255,255,0.88)", borderColor: "#ebe6f5", borderRightWidth: 1, paddingHorizontal: 19, paddingTop: 26, paddingBottom: 17, width: 246 },
  brandRow: { alignItems: "center", flexDirection: "row", gap: 10 },
  brandMark: { alignItems: "center", backgroundColor: "#7657d8", borderRadius: 12, height: 36, justifyContent: "center", shadowColor: "#9274e7", shadowOpacity: 0.35, shadowRadius: 12, width: 36 },
  brandMarkText: { color: "#fff", fontSize: 17, fontWeight: "900" },
  brandName: { color: "#252038", fontSize: 17, fontWeight: "800", letterSpacing: -0.6 },
  brandSub: { color: "#aaa3bd", fontSize: 7, fontWeight: "800", letterSpacing: 1.5, marginTop: 2 },
  sidebarEyebrow: { color: "#a09ab0", fontSize: 9, fontWeight: "800", letterSpacing: 1.3, marginBottom: 9, marginTop: 35 },
  navEyebrow: { marginTop: 29 },
  sideWorkspace: { alignItems: "center", backgroundColor: "#faf9fd", borderColor: "#eeeaf5", borderRadius: 12, borderWidth: 1, flexDirection: "row", gap: 9, padding: 11 },
  sideWorkspaceName: { color: "#342e46", fontSize: 12, fontWeight: "700" },
  sideWorkspaceType: { color: "#a09ab0", fontSize: 8, fontWeight: "800", letterSpacing: 0.9, marginTop: 4 },
  workspacePip: { backgroundColor: "#9b7bef", borderColor: "#e3d9ff", borderRadius: 7, borderWidth: 2, height: 10, width: 10 },
  workspaceChevron: { color: "#9188a3", fontSize: 14 },
  navStack: { gap: 5 },
  navLink: { alignItems: "center", borderRadius: 10, flexDirection: "row", gap: 12, minHeight: 42, paddingHorizontal: 11 },
  navLinkActive: { backgroundColor: "#f1edff", borderColor: "#e7dfff", borderWidth: 1 },
  navLinkHover: { backgroundColor: "#faf8ff" },
  navLinkPressed: { opacity: 0.78 },
  navSymbol: { color: "#9790a8", fontSize: 16, textAlign: "center", width: 20 },
  navSymbolActive: { color: "#7657d8" },
  navText: { color: "#79738a", flex: 1, fontSize: 12, fontWeight: "600" },
  navTextActive: { color: "#5d43b6", fontWeight: "800" },
  navDot: { backgroundColor: "#8b6fe1", borderRadius: 3, height: 6, shadowColor: "#aa91ff", shadowOpacity: 0.65, shadowRadius: 6, width: 6 },
  navLinkMuted: { alignItems: "center", flexDirection: "row", gap: 12, minHeight: 42, opacity: 0.6, paddingHorizontal: 11 },
  soonTag: { color: "#b2abbf", fontSize: 7, fontWeight: "800", letterSpacing: 0.5 },
  sidebarBottom: { marginTop: "auto" },
  sideProfile: { alignItems: "center", backgroundColor: "#faf9fd", borderColor: "#eeeaf5", borderRadius: 12, borderWidth: 1, flexDirection: "row", gap: 9, padding: 9 },
  sideProfileName: { color: "#342e46", fontSize: 11, fontWeight: "700" },
  sideProfileMeta: { color: "#9b94a9", fontSize: 8, fontWeight: "800", letterSpacing: 0.6, marginTop: 4 },
  profileArrow: { color: "#9f97af", fontSize: 19 },
  signOut: { alignItems: "center", flexDirection: "row", gap: 9, marginTop: 9, paddingHorizontal: 10, paddingVertical: 9 },
  signOutGlyph: { color: "#8c829d", fontSize: 15 },
  signOutText: { color: "#827b90", fontSize: 11, fontWeight: "600" },
  main: { flex: 1, minWidth: 0 },
  mobileHeader: { alignItems: "center", backgroundColor: "rgba(255,255,255,0.92)", borderBottomColor: "#eeeaf5", borderBottomWidth: 1, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 18, paddingVertical: 12 },
  mobileActions: { alignItems: "center", flexDirection: "row", gap: 10 },
  mobileSignOut: { backgroundColor: "#f3effb", borderRadius: 10, paddingHorizontal: 11, paddingVertical: 9 },
  mobileNav: { gap: 4, paddingHorizontal: 18, paddingTop: 14 },
  content: { alignSelf: "center", maxWidth: 1450, paddingBottom: 38, paddingHorizontal: 34, paddingTop: 28, width: "100%" },
  contentCompact: { paddingHorizontal: 17, paddingTop: 19 },
  topbar: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  topbarCompact: { alignItems: "flex-start", flexDirection: "column", gap: 15 },
  topbarCopy: { flex: 1 },
  eyebrow: { color: "#8d7abb", fontSize: 9, fontWeight: "800", letterSpacing: 1.8 },
  pageTitle: { color: "#28223a", fontSize: 25, fontWeight: "800", letterSpacing: -0.8, marginTop: 6 },
  pageSubtitle: { color: "#9690a4", fontSize: 12, marginTop: 5 },
  topbarActions: { alignItems: "center", flexDirection: "row", gap: 11, marginLeft: 18 },
  topbarActionsCompact: { marginLeft: 0, width: "100%" },
  workspaceButton: { alignItems: "center", backgroundColor: "rgba(255,255,255,0.85)", borderColor: "#eae5f3", borderRadius: 12, borderWidth: 1, flexDirection: "row", gap: 9, maxWidth: 240, minHeight: 43, paddingHorizontal: 11 },
  workspaceButtonText: { color: "#49425c", flex: 1, fontSize: 11, fontWeight: "700" },
  profileButton: { borderRadius: 22, padding: 2 },
  workspaceMenu: { alignSelf: "flex-end", backgroundColor: "#fff", borderColor: "#e8e2f1", borderRadius: 14, borderWidth: 1, maxWidth: 320, padding: 10, position: "absolute", right: 32, top: 88, width: "100%", zIndex: 10, shadowColor: "#47326f", shadowOpacity: 0.12, shadowRadius: 25, elevation: 6 },
  menuEyebrow: { color: "#a09ab0", fontSize: 8, fontWeight: "800", letterSpacing: 1.2, margin: 8 },
  workspaceOption: { alignItems: "center", borderRadius: 10, flexDirection: "row", gap: 9, paddingHorizontal: 8, paddingVertical: 10 },
  workspaceOptionTitle: { color: "#353044", fontSize: 11, fontWeight: "700" },
  workspaceOptionMeta: { color: "#a19aaf", fontSize: 8, letterSpacing: 0.5, marginTop: 3 },
  selectedCheck: { color: "#7657d8", fontSize: 15, fontWeight: "900" },
  hero: { borderColor: "#e6def5", borderRadius: 22, borderWidth: 1, flexDirection: "row", minHeight: 245, overflow: "hidden", padding: 28, position: "relative", shadowColor: "#8970c0", shadowOffset: { width: 0, height: 15 }, shadowOpacity: 0.11, shadowRadius: 26 },
  heroCompact: { minHeight: 260, padding: 20 },
  heroAura: { backgroundColor: "rgba(171,143,255,0.17)", borderRadius: 90, height: 180, position: "absolute", right: 104, top: 25, width: 180 },
  heroAuraSmall: { backgroundColor: "rgba(255,255,255,0.55)", borderRadius: 60, height: 120, position: "absolute", right: 174, top: 88, width: 120 },
  heroContent: { flex: 1, maxWidth: 700, zIndex: 1 },
  heroBadge: { alignItems: "center", backgroundColor: "rgba(255,255,255,0.72)", borderColor: "rgba(151,128,213,0.18)", borderRadius: 30, borderWidth: 1, flexDirection: "row", gap: 7, paddingHorizontal: 10, paddingVertical: 6, alignSelf: "flex-start" },
  badgeDot: { backgroundColor: "#7f60d5", borderRadius: 4, height: 6, width: 6 },
  heroBadgeText: { color: "#8171a5", fontSize: 8, fontWeight: "800", letterSpacing: 1 },
  heroTitle: { color: "#30263f", fontSize: 29, fontWeight: "800", letterSpacing: -1.1, lineHeight: 35, marginTop: 17 },
  heroCopy: { color: "#766e86", fontSize: 12, lineHeight: 19, marginTop: 8, maxWidth: 480 },
  heroActions: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 9, marginTop: 17 },
  primaryAction: { backgroundColor: "#7657d8", borderRadius: 10, elevation: 2, paddingHorizontal: 14, paddingVertical: 11, shadowColor: "#7758cf", shadowOpacity: 0.2, shadowRadius: 10 },
  primaryActionText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  secondaryAction: { backgroundColor: "rgba(255,255,255,0.6)", borderColor: "rgba(128,99,191,0.2)", borderRadius: 10, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 10 },
  secondaryActionText: { color: "#67549a", fontSize: 11, fontWeight: "700" },
  heroArt: { alignItems: "center", height: 192, justifyContent: "center", marginLeft: 20, position: "relative", width: 250 },
  heroOrbBack: { backgroundColor: "rgba(126,98,211,0.12)", borderColor: "rgba(163,144,220,0.25)", borderRadius: 86, borderWidth: 1, height: 172, position: "absolute", transform: [{ rotate: "28deg" }], width: 172 },
  heroOrb: { alignItems: "center", borderColor: "rgba(255,255,255,0.78)", borderRadius: 59, borderWidth: 1, height: 118, justifyContent: "center", overflow: "hidden", shadowColor: "#8062cb", shadowOpacity: 0.32, shadowRadius: 32, width: 118 },
  heroSparkle: { color: "#775bc3", fontSize: 34, textShadowColor: "rgba(255,255,255,0.9)", textShadowRadius: 12 },
  heroGlassTag: { backgroundColor: "rgba(255,255,255,0.72)", borderColor: "rgba(255,255,255,0.92)", borderRadius: 13, borderWidth: 1, bottom: 0, paddingHorizontal: 12, paddingVertical: 8, position: "absolute", right: 0, shadowColor: "#55447a", shadowOpacity: 0.1, shadowRadius: 14 },
  heroGlassTagLabel: { color: "#9b91b0", fontSize: 7, fontWeight: "800", letterSpacing: 0.9 },
  heroGlassTagValue: { color: "#493d65", fontSize: 12, fontWeight: "800", marginTop: 3 },
  metricsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 13, marginTop: 18 },
  card: { backgroundColor: "rgba(255,255,255,0.91)", borderColor: "#eeeaf5", borderRadius: 17, borderWidth: 1, shadowColor: "#7b699c", shadowOffset: { width: 0, height: 7 }, shadowOpacity: 0.06, shadowRadius: 19, elevation: 1 },
  metricCard: { flex: 1, minWidth: 180, padding: 17 },
  metricTop: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  metricIcon: { alignItems: "center", borderRadius: 10, borderWidth: 1, height: 34, justifyContent: "center", width: 34 },
  metricIconText: { fontSize: 15, fontWeight: "800" },
  metricMore: { color: "#c0b8d0", fontSize: 15 },
  metricLabel: { color: "#938ca1", fontSize: 10, fontWeight: "700", marginTop: 14 },
  metricValue: { color: "#302a3e", fontSize: 23, fontWeight: "800", letterSpacing: -0.8, marginTop: 4 },
  metricDetail: { color: "#aaa4b2", fontSize: 9, marginTop: 4 },
  mainGrid: { flexDirection: "row", flexWrap: "wrap", gap: 15, marginTop: 15 },
  chartWrap: { flex: 2.2, minWidth: 310 },
  chartCard: { backgroundColor: "rgba(255,255,255,0.94)", borderColor: "#ece7f4", borderRadius: 18, borderWidth: 1, minHeight: 286, overflow: "hidden", padding: 20, shadowColor: "#7b699c", shadowOpacity: 0.055, shadowRadius: 18 },
  chartHeader: { alignItems: "flex-start", flexDirection: "row", justifyContent: "space-between" },
  cardEyebrow: { color: "#a29aae", fontSize: 8, fontWeight: "800", letterSpacing: 1.25 },
  chartTitle: { color: "#302a3e", fontSize: 22, fontWeight: "800", letterSpacing: -0.7, marginTop: 5 },
  chartSubtitle: { color: "#aaa4b2", fontSize: 9, marginTop: 4 },
  periodSwitch: { backgroundColor: "#f7f5fb", borderRadius: 9, flexDirection: "row", padding: 3 },
  periodButton: { borderRadius: 7, minWidth: 34, paddingHorizontal: 8, paddingVertical: 7 },
  periodButtonActive: { backgroundColor: "#fff", shadowColor: "#6e5a97", shadowOpacity: 0.12, shadowRadius: 7, elevation: 1 },
  periodText: { color: "#a49db1", fontSize: 8, fontWeight: "800", textAlign: "center" },
  periodTextActive: { color: "#7155c7" },
  chartArea: { alignItems: "flex-end", borderBottomColor: "#eeeaf5", borderBottomWidth: 1, flexDirection: "row", height: 174, justifyContent: "space-around", marginTop: 13, paddingBottom: 4 },
  chartColumn: { alignItems: "center", flex: 1, height: "100%", justifyContent: "flex-end", maxWidth: 54 },
  chartBarArea: { alignItems: "center", flex: 1, justifyContent: "flex-end", width: "100%" },
  chartTrack: { alignItems: "center", backgroundColor: "#faf9fd", borderRadius: 9, height: 130, justifyContent: "flex-end", overflow: "hidden", width: "54%" },
  chartTooltip: { backgroundColor: "#3d315b", borderRadius: 6, color: "#fff", fontSize: 8, fontWeight: "700", marginBottom: 5, overflow: "hidden", paddingHorizontal: 5, paddingVertical: 4 },
  chartLabel: { color: "#aaa4b2", fontSize: 8, marginTop: 7 },
  chartLabelActive: { color: "#7155c7", fontWeight: "800" },
  chartFoot: { alignItems: "center", flexDirection: "row", gap: 6, justifyContent: "space-between", marginTop: 10 },
  chartFootText: { color: "#aaa4b2", fontSize: 7, fontWeight: "700", letterSpacing: 0.45 },
  chartLegendDot: { backgroundColor: "#9b7bea", borderRadius: 4, height: 7, marginLeft: "auto", width: 7 },
  insightCard: { flex: 1, minWidth: 230, padding: 20 },
  insightHeader: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  insightTitle: { color: "#332c43", fontSize: 15, fontWeight: "800", marginTop: 6 },
  insightIcon: { alignItems: "center", backgroundColor: "#f0eaff", borderRadius: 12, height: 38, justifyContent: "center", width: 38 },
  insightIconText: { color: "#8062d0", fontSize: 17 },
  insightValue: { color: "#382c55", fontSize: 42, fontWeight: "800", letterSpacing: -2, marginTop: 22 },
  insightCopy: { color: "#9a93a8", fontSize: 10, lineHeight: 16, marginTop: 3 },
  inlineAction: { alignSelf: "flex-start", marginTop: 15 },
  inlineActionText: { color: "#7458ca", fontSize: 10, fontWeight: "800" },
  insightDivider: { backgroundColor: "#f0edf5", height: 1, marginTop: 19 },
  insightFoot: { color: "#aaa4b2", fontSize: 9, lineHeight: 15, marginTop: 11 },
  lowerGrid: { flexDirection: "row", flexWrap: "wrap", gap: 15, marginTop: 15 },
  listCard: { flex: 1, minWidth: 300, padding: 19 },
  listHeader: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginBottom: 12 },
  listTitle: { color: "#352f44", fontSize: 15, fontWeight: "800", marginTop: 6 },
  viewAll: { color: "#795dc9", fontSize: 9, fontWeight: "800" },
  customerRow: { alignItems: "center", borderBottomColor: "#f2eff6", borderBottomWidth: 1, flexDirection: "row", gap: 10, minHeight: 55 },
  customerIcon: { alignItems: "center", backgroundColor: "#f2edff", borderRadius: 10, height: 34, justifyContent: "center", width: 34 },
  customerIconText: { color: "#7657d8", fontSize: 10, fontWeight: "800" },
  customerCopy: { flex: 1, minWidth: 0 },
  customerName: { color: "#413a52", fontSize: 10, fontWeight: "700" },
  customerEmail: { color: "#a49dad", fontSize: 8, marginTop: 3 },
  customerDate: { color: "#b0aaba", fontSize: 8 },
  listFooter: { alignSelf: "flex-start", marginTop: 13 },
  memberRow: { alignItems: "center", borderBottomColor: "#f2eff6", borderBottomWidth: 1, flexDirection: "row", gap: 10, minHeight: 55 },
  memberCopy: { flex: 1, minWidth: 0 },
  rolePill: { backgroundColor: "#f6f3fc", borderRadius: 8, color: "#8f81ae", fontSize: 7, fontWeight: "800", overflow: "hidden", paddingHorizontal: 7, paddingVertical: 5 },
  avatarFallback: { alignItems: "center", backgroundColor: "#eee8ff", borderColor: "#e2d9fa", borderWidth: 1, justifyContent: "center" },
  avatarInitial: { color: "#7657d8", fontSize: 12, fontWeight: "800" },
  emptyText: { color: "#aaa4b2", fontSize: 10, lineHeight: 16, paddingVertical: 19 },
  loadingRoot: { alignItems: "center", backgroundColor: "#f7f5fb", flex: 1, gap: 12, justifyContent: "center" },
  loadingCard: { alignItems: "center", backgroundColor: "#fff", borderColor: "#eeeaf5", borderRadius: 16, borderWidth: 1, flexDirection: "row", gap: 9, justifyContent: "center", minHeight: 285, padding: 18 },
  loadingText: { color: "#8b8497", fontSize: 11 },
  errorBanner: { backgroundColor: "#fff7f8", borderColor: "#f5dade", borderRadius: 12, borderWidth: 1, marginBottom: 14, padding: 12 },
  errorTitle: { color: "#9f4661", fontSize: 11, fontWeight: "800" },
  errorText: { color: "#936e7a", fontSize: 10, marginTop: 4 },
  footerNote: { color: "#b5afbd", fontSize: 8, marginTop: 22, textAlign: "center" },
});

