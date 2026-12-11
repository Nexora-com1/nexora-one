import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { signOut } from "@/lib/auth";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { AuthBackdrop } from "@/components/auth/AuthVisuals";
import {
  getActiveOrganizationId,
  getCurrentUserOrganizations,
  setActiveOrganizationId as saveActiveOrganizationId,
  type OrganizationSummary,
} from "@/lib/organizations";
import { getSupabaseClient } from "@/lib/supabase";

type DashboardMetrics = {
  customers: number;
  activeProjects: number;
  openTasks: number;
  openInvoices: number | null;
};

type UpcomingTask = {
  id: string;
  title: string;
  status: string;
  due_date: string | null;
};

type ActivityItem = {
  id: string;
  title: string;
  detail: string;
  createdAt: string;
  symbol: string;
  tone: "cyan" | "violet" | "rose" | "blue";
};

type DashboardOverview = {
  metrics: DashboardMetrics;
  deadlines: UpcomingTask[];
  activity: ActivityItem[];
};

const NAVIGATION = [
  { label: "Overview", symbol: "✦", active: true },
  { label: "Customers", symbol: "◎" },
  { label: "Projects", symbol: "◈" },
  { label: "Tasks", symbol: "◇" },
  { label: "Invoices", symbol: "▤" },
  { label: "Payments", symbol: "↗" },
  { label: "Team & access", symbol: "◌" },
  { label: "Settings", symbol: "⚙" },
];

async function loadDashboardOverview(workspace: OrganizationSummary): Promise<DashboardOverview> {
  const supabase = getSupabaseClient();
  const [customersResult, projectsResult, tasksResult, deadlinesResult] = await Promise.all([
    supabase
      .from("customers")
      .select("id, name, created_at", { count: "exact" })
      .eq("business_id", workspace.id)
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("projects")
      .select("id, name, created_at", { count: "exact" })
      .eq("business_id", workspace.id)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("tasks")
      .select("id, title, status, created_at", { count: "exact" })
      .eq("business_id", workspace.id)
      .neq("status", "done")
      .order("created_at", { ascending: false })
      .limit(4),
    supabase
      .from("tasks")
      .select("id, title, status, due_date")
      .eq("business_id", workspace.id)
      .neq("status", "done")
      .not("due_date", "is", null)
      .order("due_date", { ascending: true })
      .limit(4),
  ]);

  const firstError = [customersResult.error, projectsResult.error, tasksResult.error, deadlinesResult.error].find(Boolean);
  if (firstError) throw new Error(firstError.message);

  const canReadInvoices = workspace.role === "owner" || workspace.role === "admin" || workspace.role === "manager";
  let openInvoiceCount: number | null = null;
  let invoiceRows: Array<{ id: string; invoice_number: string; status: string; created_at: string }> = [];

  if (canReadInvoices) {
    const invoicesResult = await supabase
      .from("invoices")
      .select("id, invoice_number, status, created_at", { count: "exact" })
      .eq("business_id", workspace.id)
      .in("status", ["sent", "partially_paid", "overdue"])
      .order("created_at", { ascending: false })
      .limit(4);

    if (invoicesResult.error) throw new Error(invoicesResult.error.message);
    openInvoiceCount = invoicesResult.count ?? 0;
    invoiceRows = invoicesResult.data ?? [];
  }

  const activity: ActivityItem[] = [
    ...(customersResult.data ?? []).map((customer) => ({
      id: "customer-" + customer.id,
      title: customer.name,
      detail: "Customer added",
      createdAt: customer.created_at,
      symbol: "◎",
      tone: "cyan" as const,
    })),
    ...(projectsResult.data ?? []).map((project) => ({
      id: "project-" + project.id,
      title: project.name,
      detail: "Active project",
      createdAt: project.created_at,
      symbol: "◈",
      tone: "violet" as const,
    })),
    ...(tasksResult.data ?? []).map((task) => ({
      id: "task-" + task.id,
      title: task.title,
      detail: "Task · " + task.status.replace(/_/g, " "),
      createdAt: task.created_at,
      symbol: "◇",
      tone: "blue" as const,
    })),
    ...invoiceRows.map((invoice) => ({
      id: "invoice-" + invoice.id,
      title: "Invoice " + invoice.invoice_number,
      detail: invoice.status === "overdue" ? "Payment overdue" : "Open invoice",
      createdAt: invoice.created_at,
      symbol: "▤",
      tone: "rose" as const,
    })),
  ]
    .sort((first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime())
    .slice(0, 5);

  return {
    metrics: {
      customers: customersResult.count ?? 0,
      activeProjects: projectsResult.count ?? 0,
      openTasks: tasksResult.count ?? 0,
      openInvoices: openInvoiceCount,
    },
    deadlines: deadlinesResult.data ?? [],
    activity,
  };
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <View style={[styles.brand, compact && styles.brandCompact]}>
      <LinearGradient colors={["#75e9ff", "#5478ff", "#956bff"]} style={styles.brandMark}>
        <Text style={styles.brandSpark}>✦</Text>
      </LinearGradient>
      <Text style={styles.brandName}>NEXORA</Text>
      <Text style={styles.brandOne}>ONE</Text>
    </View>
  );
}

function CrystalArtwork() {
  return (
    <View style={styles.crystalArtwork} accessible={false}>
      <View style={styles.crystalHaloOuter} />
      <View style={styles.crystalHaloInner} />
      <LinearGradient
        colors={["rgba(177, 248, 255, 0.92)", "rgba(93, 142, 255, 0.76)", "rgba(182, 119, 255, 0.84)"]}
        start={{ x: 0.08, y: 0.08 }}
        end={{ x: 0.94, y: 0.95 }}
        style={styles.crystal}
      >
        <View style={styles.crystalFacet} />
        <View style={styles.crystalGlint} />
        <Text style={styles.crystalSpark}>✦</Text>
      </LinearGradient>
    </View>
  );
}

function MetricCard({
  label,
  value,
  detail,
  symbol,
  tone,
  compact,
  ready,
}: {
  label: string;
  value: string | number;
  detail: string;
  symbol: string;
  tone: "cyan" | "violet" | "rose" | "blue";
  compact: boolean;
  ready: boolean;
}) {
  return (
    <View style={[styles.metricCard, compact && styles.metricCardCompact]}>
      <View style={styles.metricTop}>
        <View style={[styles.metricSymbolBox, metricToneStyles[tone]]}>
          <Text style={styles.metricSymbol}>{symbol}</Text>
        </View>
        <View style={styles.metricLive}>
          <View style={styles.metricLiveDot} />
          <Text style={styles.metricLiveText}>{ready ? "SYNCED" : "—"}</Text>
        </View>
      </View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricDetail}>{detail}</Text>
    </View>
  );
}

function ActivityRow({ item }: { item: ActivityItem }) {
  return (
    <View style={styles.activityRow}>
      <View style={[styles.activitySymbolBox, metricToneStyles[item.tone]]}>
        <Text style={styles.activitySymbol}>{item.symbol}</Text>
      </View>
      <View style={styles.activityCopy}>
        <Text numberOfLines={1} style={styles.activityTitle}>{item.title}</Text>
        <Text style={styles.activityDetail}>{item.detail}</Text>
      </View>
      <Text style={styles.activityDate}>{formatDate(item.createdAt.slice(0, 10))}</Text>
    </View>
  );
}

function formatDate(value: string) {
  const date = new Date(value.length === 10 ? value + "T00:00:00" : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatStatus(value: string) {
  return value.replace(/_/g, " ").replace(/^./, (letter) => letter.toUpperCase());
}

export default function DashboardScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const compact = width < 900;
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>([]);
  const [activeOrganization, setActiveOrganization] = useState<OrganizationSummary | null>(null);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [deadlines, setDeadlines] = useState<UpcomingTask[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useFocusEffect(
    useCallback(() => {
      let mounted = true;

      async function refresh() {
        setLoading(true);
        setLoadError("");

        let nextOrganizations: OrganizationSummary[];
        try {
          nextOrganizations = await getCurrentUserOrganizations();
        } catch {
          router.replace("/auth/sign-in");
          return;
        }

        if (!nextOrganizations.length) {
          router.replace("/onboarding/create-organization");
          return;
        }

        try {
          const savedId = await getActiveOrganizationId();
          const selected = nextOrganizations.find((organization) => organization.id === savedId) ?? nextOrganizations[0];
          const overview = await loadDashboardOverview(selected);

          if (mounted) {
            setOrganizations(nextOrganizations);
            setActiveOrganization(selected);
            setMetrics(overview.metrics);
            setDeadlines(overview.deadlines);
            setActivity(overview.activity);
          }
        } catch (caughtError) {
          if (mounted) {
            setOrganizations(nextOrganizations);
            const savedId = await getActiveOrganizationId().catch(() => null);
            setActiveOrganization(nextOrganizations.find((organization) => organization.id === savedId) ?? nextOrganizations[0]);
            setLoadError(caughtError instanceof Error ? caughtError.message : "We couldn't load this workspace.");
          }
        } finally {
          if (mounted) setLoading(false);
        }
      }

      void refresh();
      return () => {
        mounted = false;
      };
    }, [router])
  );

  async function handleSignOut() {
    await signOut();
    router.replace("/auth/sign-in");
  }

  async function handleWorkspaceChange(organization: OrganizationSummary) {
    setWorkspaceMenuOpen(false);
    setLoading(true);
    setLoadError("");
    try {
      await saveActiveOrganizationId(organization.id);
      const overview = await loadDashboardOverview(organization);
      setActiveOrganization(organization);
      setMetrics(overview.metrics);
      setDeadlines(overview.deadlines);
      setActivity(overview.activity);
    } catch (caughtError) {
      setLoadError(caughtError instanceof Error ? caughtError.message : "We couldn't load this workspace.");
    } finally {
      setLoading(false);
    }
  }

  const metricsToShow = metrics ?? {
    customers: 0,
    activeProjects: 0,
    openTasks: 0,
    openInvoices: null,
  };

  const metricCards = [
    { label: "Customers", value: metricsToShow.customers, detail: "In this workspace", symbol: "◎", tone: "cyan" as const },
    { label: "Active projects", value: metricsToShow.activeProjects, detail: "Moving forward now", symbol: "◈", tone: "violet" as const },
    { label: "Open tasks", value: metricsToShow.openTasks, detail: "Still to be completed", symbol: "◇", tone: "blue" as const },
    {
      label: "Open invoices",
      value: metricsToShow.openInvoices === null ? "—" : metricsToShow.openInvoices,
      detail: metricsToShow.openInvoices === null ? "Available to managers and above" : "Awaiting payment",
      symbol: "▤",
      tone: "rose" as const,
    },
  ];

  return (
    <View style={styles.root}>
      <AuthBackdrop />
      <View style={[styles.shell, compact && styles.shellCompact]}>
        {!compact ? (
          <View style={styles.sidebar}>
            <Brand />
            <Text style={styles.sidebarLabel}>WORKSPACE</Text>
            <Text style={styles.sidebarIntro}>Your business, in focus.</Text>
            <Text style={[styles.sidebarLabel, styles.navigationLabel]}>NAVIGATION</Text>
            <View style={styles.navigation}>
              {NAVIGATION.map((item) => (
                <View key={item.label} style={[styles.navItem, item.active && styles.navItemActive, !item.active && styles.navItemMuted]}>
                  <Text style={[styles.navSymbol, item.active && styles.navSymbolActive]}>{item.symbol}</Text>
                  <Text style={[styles.navText, item.active && styles.navTextActive]}>{item.label}</Text>
                  {item.active ? <View style={styles.navActiveDot} /> : <Text style={styles.navSoon}>SOON</Text>}
                </View>
              ))}
            </View>
            <View style={styles.sidebarFooter}>
              <View style={styles.sidebarFooterOrb}>
                <Text style={styles.sidebarFooterSpark}>✦</Text>
              </View>
              <Text style={styles.sidebarFooterTitle}>A clearer day starts here.</Text>
              <Text style={styles.sidebarFooterCopy}>Bring customers, delivery, and payments into one calm view.</Text>
            </View>
          </View>
        ) : null}

        <View style={styles.mainColumn}>
          <View style={[styles.topbar, compact && styles.topbarCompact]}>
            <View style={styles.topbarHeading}>
              {compact ? <Brand compact /> : <Text style={styles.topbarEyebrow}>WORKSPACE OVERVIEW</Text>}
              {compact ? null : <Text style={styles.topbarTitle}>Overview</Text>}
            </View>
            <View style={styles.topbarActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choose active workspace"
                accessibilityState={{ expanded: workspaceMenuOpen }}
                style={[styles.workspacePicker, compact && styles.workspacePickerCompact]}
                onPress={() => setWorkspaceMenuOpen((isOpen) => !isOpen)}
              >
                <View style={styles.workspaceStatusDot} />
                <View style={styles.workspacePickerCopy}>
                  <Text style={styles.workspacePickerLabel}>ACTIVE WORKSPACE</Text>
                  <Text numberOfLines={1} style={styles.workspacePickerName}>{activeOrganization?.name ?? "Loading…"}</Text>
                </View>
                <Text style={styles.workspacePickerArrow}>{workspaceMenuOpen ? "⌃" : "⌄"}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.signOutButton} onPress={handleSignOut}>
                <Text style={styles.signOutSymbol}>↗</Text>
                <Text style={styles.signOutText}>Sign out</Text>
              </Pressable>
            </View>
          </View>

          {workspaceMenuOpen ? (
            <View style={styles.workspaceMenu}>
              <Text style={styles.workspaceMenuLabel}>YOUR WORKSPACES</Text>
              {organizations.map((organization) => (
                <Pressable
                  key={organization.id}
                  accessibilityRole="button"
                  onPress={() => void handleWorkspaceChange(organization)}
                  style={[styles.workspaceOption, activeOrganization?.id === organization.id && styles.workspaceOptionActive]}
                >
                  <View style={styles.workspaceOptionCopy}>
                    <Text style={styles.workspaceOptionName}>{organization.name}</Text>
                    <Text style={styles.workspaceOptionMeta}>{organization.role.toUpperCase()} · {organization.currency}</Text>
                  </View>
                  <Text style={styles.workspaceOptionStatus}>{activeOrganization?.id === organization.id ? "SELECTED" : "SWITCH"}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          <ScrollView contentContainerStyle={[styles.content, compact && styles.contentCompact]}>
            <View style={styles.welcomeCard}>
              <LinearGradient
                colors={["rgba(20, 42, 91, 0.97)", "rgba(15, 20, 51, 0.96)", "rgba(41, 22, 76, 0.96)"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.welcomeGlow} />
              <View style={styles.welcomeCopy}>
                <View style={styles.welcomeBadge}>
                  <View style={styles.welcomeBadgeDot} />
                  <Text style={styles.welcomeBadgeText}>YOUR WORKSPACE IS READY</Text>
                </View>
                <Text style={styles.welcomeTitle}>Your business, in clear view.</Text>
                <Text style={styles.welcomeDescription}>
                  Keep customers, projects, tasks, and payments connected in one place.
                </Text>
                <View style={styles.welcomeMeta}>
                  <Text style={styles.welcomeMetaText}>{activeOrganization?.role.toUpperCase() ?? "WORKSPACE"} ACCESS</Text>
                  <View style={styles.welcomeMetaDivider} />
                  <Text style={styles.welcomeMetaText}>{activeOrganization?.currency ?? "—"} DEFAULT CURRENCY</Text>
                </View>
              </View>
              {!compact ? <CrystalArtwork /> : null}
            </View>

            {loadError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorTitle}>Some workspace details couldn’t load.</Text>
                <Text style={styles.errorText}>{loadError}</Text>
              </View>
            ) : null}

            <View style={styles.sectionHeading}>
              <View>
                <Text style={styles.sectionEyebrow}>AT A GLANCE</Text>
                <Text style={styles.sectionTitle}>The essentials</Text>
              </View>
              <Text style={styles.sectionHint}>{loading ? "Refreshing…" : "Live workspace data"}</Text>
            </View>

            <View style={[styles.metricGrid, compact && styles.metricGridCompact]}>
              {metricCards.map((card) => (
                <MetricCard
                  key={card.label}
                  {...card}
                  value={loading || metrics === null ? "—" : card.value}
                  compact={compact}
                  ready={!loading && metrics !== null && (card.label !== "Open invoices" || metrics.openInvoices !== null)}
                />
              ))}
            </View>

            <View style={[styles.panelGrid, compact && styles.panelGridCompact]}>
              <View style={[styles.panel, styles.deadlinePanel]}>
                <View style={styles.panelHeader}>
                  <View>
                    <Text style={styles.panelEyebrow}>STAY AHEAD</Text>
                    <Text style={styles.panelTitle}>Deadlines</Text>
                  </View>
                  <View style={styles.panelIcon}><Text style={styles.panelIconText}>⌁</Text></View>
                </View>

                {loading ? (
                  <View style={styles.panelLoading}><ActivityIndicator color="#9be8ff" /><Text style={styles.panelEmptyText}>Loading your schedule…</Text></View>
                ) : deadlines.length ? (
                  deadlines.map((task) => {
                    const today = new Date();
                    const localToday = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-");
                    const overdue = Boolean(task.due_date && task.due_date < localToday);
                    return (
                      <View key={task.id} style={styles.deadlineRow}>
                        <View style={[styles.deadlineDate, overdue && styles.deadlineDateOverdue]}>
                          <Text style={[styles.deadlineDateText, overdue && styles.deadlineDateTextOverdue]}>
                            {task.due_date ? formatDate(task.due_date) : "—"}
                          </Text>
                          {overdue ? <Text style={styles.overdueLabel}>OVERDUE</Text> : null}
                        </View>
                        <View style={styles.deadlineCopy}>
                          <Text numberOfLines={1} style={styles.deadlineTitle}>{task.title}</Text>
                          <Text style={styles.deadlineStatus}>{formatStatus(task.status)}</Text>
                        </View>
                        <View style={styles.deadlineAccent} />
                      </View>
                    );
                  })
                ) : (
                  <View style={styles.emptyPanel}>
                    <Text style={styles.emptyPanelSymbol}>◇</Text>
                    <Text style={styles.panelEmptyTitle}>Nothing due yet</Text>
                    <Text style={styles.panelEmptyText}>Tasks with deadlines will show up here.</Text>
                  </View>
                )}
              </View>

              <View style={[styles.panel, styles.activityPanel]}>
                <View style={styles.panelHeader}>
                  <View>
                    <Text style={styles.panelEyebrow}>WHAT’S MOVING</Text>
                    <Text style={styles.panelTitle}>Recent activity</Text>
                  </View>
                  <View style={styles.panelIcon}><Text style={styles.panelIconText}>✧</Text></View>
                </View>

                {loading ? (
                  <View style={styles.panelLoading}><ActivityIndicator color="#c1a4ff" /><Text style={styles.panelEmptyText}>Gathering recent updates…</Text></View>
                ) : activity.length ? (
                  activity.map((item) => <ActivityRow key={item.id} item={item} />)
                ) : (
                  <View style={styles.emptyPanel}>
                    <Text style={styles.emptyPanelSymbol}>✦</Text>
                    <Text style={styles.panelEmptyTitle}>Your first update starts here</Text>
                    <Text style={styles.panelEmptyText}>New customer, project, task, and invoice activity will appear in this space.</Text>
                  </View>
                )}
              </View>
            </View>

            <View style={styles.workflowPanel}>
              <View style={styles.workflowHeader}>
                <View>
                  <Text style={styles.panelEyebrow}>A SIMPLE WAY TO GET STARTED</Text>
                  <Text style={styles.panelTitle}>Bring your workflow together</Text>
                </View>
                <Text style={styles.workflowStatus}>YOUR NEXT STEPS</Text>
              </View>
              <View style={[styles.workflowSteps, compact && styles.workflowStepsCompact]}>
                {[
                  { number: "01", title: "Add a customer", description: "Keep contact details and conversations in one place.", symbol: "◎", tone: styles.metricSymbolCyan },
                  { number: "02", title: "Start a project", description: "Connect customer work to tasks and deadlines.", symbol: "◈", tone: styles.metricSymbolViolet },
                  { number: "03", title: "Send an invoice", description: "Track what’s due and what has been paid.", symbol: "▤", tone: styles.metricSymbolRose },
                ].map((step) => (
                  <View key={step.number} style={styles.workflowStep}>
                    <View style={[styles.workflowSymbol, step.tone]}><Text style={styles.workflowSymbolText}>{step.symbol}</Text></View>
                    <Text style={styles.workflowNumber}>{step.number}</Text>
                    <Text style={styles.workflowStepTitle}>{step.title}</Text>
                    <Text style={styles.workflowDescription}>{step.description}</Text>
                    <Text style={styles.workflowComingSoon}>MODULE COMING SOON</Text>
                  </View>
                ))}
              </View>
            </View>

            <Text style={styles.footerNote}>Nexora One · Your business work, connected.</Text>
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: "#050713", flex: 1 },
  shell: { flex: 1, flexDirection: "row" },
  shellCompact: { flexDirection: "column" },
  sidebar: {
    backgroundColor: "rgba(8, 12, 27, 0.88)",
    borderRightColor: "rgba(158, 183, 255, 0.13)",
    borderRightWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 26,
    width: 242,
  },
  brand: { alignItems: "center", alignSelf: "flex-start", flexDirection: "row", gap: 9, marginBottom: 42 },
  brandCompact: { marginBottom: 0 },
  brandMark: { alignItems: "center", borderColor: "rgba(181,236,255,.5)", borderRadius: 10, borderWidth: 1, height: 31, justifyContent: "center", width: 31 },
  brandSpark: { color: "#071221", fontSize: 17, fontWeight: "800", lineHeight: 20 },
  brandName: { color: "#f1f5ff", fontSize: 13, fontWeight: "800", letterSpacing: 2.1 },
  brandOne: { borderColor: "rgba(182,198,255,.26)", borderRadius: 5, borderWidth: 1, color: "#a9b7ef", fontSize: 9, fontWeight: "700", letterSpacing: 1, overflow: "hidden", paddingHorizontal: 5, paddingVertical: 3 },
  sidebarLabel: { color: "#7788b3", fontSize: 9, fontWeight: "800", letterSpacing: 1.7 },
  sidebarIntro: { color: "#c4cce0", fontSize: 13, marginTop: 7 },
  navigationLabel: { marginBottom: 13, marginTop: 35 },
  navigation: { gap: 5 },
  navItem: { alignItems: "center", borderRadius: 11, flexDirection: "row", minHeight: 43, paddingHorizontal: 11 },
  navItemActive: { backgroundColor: "rgba(106, 137, 255, 0.14)", borderColor: "rgba(159, 190, 255, 0.18)", borderWidth: 1 },
  navItemMuted: { opacity: 0.68 },
  navSymbol: { color: "#7987aa", fontSize: 16, textAlign: "center", width: 25 },
  navSymbolActive: { color: "#a9eefd" },
  navText: { color: "#a6b0c8", flex: 1, fontSize: 13, fontWeight: "500", marginLeft: 8 },
  navTextActive: { color: "#edf4ff", fontWeight: "700" },
  navActiveDot: { backgroundColor: "#8de9ff", borderRadius: 4, height: 6, shadowColor: "#6ce8ff", shadowOpacity: 0.9, shadowRadius: 7, width: 6 },
  navSoon: { color: "#7b87a2", fontSize: 8, fontWeight: "800", letterSpacing: 0.7 },
  sidebarFooter: { backgroundColor: "rgba(29, 35, 69, 0.42)", borderColor: "rgba(170, 187, 255, 0.12)", borderRadius: 15, borderWidth: 1, marginTop: "auto", padding: 14 },
  sidebarFooterOrb: { alignItems: "center", backgroundColor: "rgba(115, 152, 255, 0.2)", borderColor: "rgba(145, 221, 255, .3)", borderRadius: 9, borderWidth: 1, height: 27, justifyContent: "center", marginBottom: 12, width: 27 },
  sidebarFooterSpark: { color: "#baf5ff", fontSize: 15 },
  sidebarFooterTitle: { color: "#eef2ff", fontSize: 12, fontWeight: "700" },
  sidebarFooterCopy: { color: "#8793b3", fontSize: 10, lineHeight: 16, marginTop: 6 },
  mainColumn: { flex: 1, minWidth: 0 },
  topbar: { alignItems: "center", borderBottomColor: "rgba(158, 183, 255, 0.12)", borderBottomWidth: 1, flexDirection: "row", justifyContent: "space-between", minHeight: 88, paddingHorizontal: 34 },
  topbarCompact: { alignItems: "stretch", flexDirection: "column", gap: 13, paddingHorizontal: 18, paddingVertical: 14 },
  topbarHeading: { gap: 4 },
  topbarEyebrow: { color: "#8493b7", fontSize: 10, fontWeight: "800", letterSpacing: 1.7 },
  topbarTitle: { color: "#f1f5ff", fontSize: 21, fontWeight: "700", letterSpacing: -0.3 },
  topbarActions: { alignItems: "center", flexDirection: "row", gap: 11 },
  workspacePicker: { alignItems: "center", backgroundColor: "rgba(19, 27, 51, 0.84)", borderColor: "rgba(162, 183, 239, 0.16)", borderRadius: 12, borderWidth: 1, flexDirection: "row", gap: 10, maxWidth: 250, minHeight: 48, paddingHorizontal: 12 },
  workspacePickerCompact: { flex: 1, maxWidth: "100%", minWidth: 0 },
  workspaceStatusDot: { backgroundColor: "#89ebcf", borderRadius: 5, height: 7, shadowColor: "#7affce", shadowOpacity: 0.8, shadowRadius: 7, width: 7 },
  workspacePickerCopy: { flex: 1, minWidth: 0 },
  workspacePickerLabel: { color: "#7e8bab", fontSize: 8, fontWeight: "800", letterSpacing: 1 },
  workspacePickerName: { color: "#ecf2ff", fontSize: 12, fontWeight: "700", marginTop: 3 },
  workspacePickerArrow: { color: "#a5b4d8", fontSize: 16, marginLeft: 5 },
  signOutButton: { alignItems: "center", borderColor: "rgba(162, 183, 239, 0.18)", borderRadius: 10, borderWidth: 1, flexDirection: "row", gap: 7, minHeight: 43, paddingHorizontal: 12 },
  signOutSymbol: { color: "#a9b7d4", fontSize: 14, transform: [{ rotate: "45deg" }] },
  signOutText: { color: "#d8def0", fontSize: 12, fontWeight: "600" },
  workspaceMenu: { alignSelf: "flex-end", backgroundColor: "#111832", borderColor: "rgba(167, 188, 255, 0.2)", borderRadius: 15, borderWidth: 1, marginRight: 34, marginTop: 8, maxWidth: 330, padding: 12, width: "100%", zIndex: 5 },
  workspaceMenuLabel: { color: "#8190b4", fontSize: 9, fontWeight: "800", letterSpacing: 1.4, marginBottom: 8, paddingHorizontal: 6 },
  workspaceOption: { alignItems: "center", borderRadius: 10, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 9, paddingVertical: 10 },
  workspaceOptionActive: { backgroundColor: "rgba(100, 134, 255, 0.13)" },
  workspaceOptionCopy: { flex: 1 },
  workspaceOptionName: { color: "#edf2ff", fontSize: 12, fontWeight: "700" },
  workspaceOptionMeta: { color: "#8793b3", fontSize: 10, marginTop: 4 },
  workspaceOptionStatus: { color: "#91eaff", fontSize: 8, fontWeight: "800", letterSpacing: 0.8 },
  content: { alignSelf: "center", maxWidth: 1380, paddingBottom: 42, paddingHorizontal: 34, paddingTop: 28, width: "100%" },
  contentCompact: { paddingBottom: 30, paddingHorizontal: 18, paddingTop: 20 },
  welcomeCard: { borderColor: "rgba(175, 198, 255, 0.24)", borderRadius: 23, borderWidth: 1, flexDirection: "row", minHeight: 218, overflow: "hidden", paddingHorizontal: 30, paddingVertical: 25, position: "relative" },
  welcomeGlow: { backgroundColor: "#4a53e9", borderRadius: 170, height: 260, opacity: 0.16, position: "absolute", right: "16%", top: -150, width: 310 },
  welcomeCopy: { flex: 1, justifyContent: "center", maxWidth: 720, position: "relative", zIndex: 1 },
  welcomeBadge: { alignItems: "center", alignSelf: "flex-start", backgroundColor: "rgba(8, 18, 38, 0.45)", borderColor: "rgba(161, 222, 255, 0.18)", borderRadius: 20, borderWidth: 1, flexDirection: "row", gap: 7, marginBottom: 14, paddingHorizontal: 10, paddingVertical: 6 },
  welcomeBadgeDot: { backgroundColor: "#8debd9", borderRadius: 3, height: 5, width: 5 },
  welcomeBadgeText: { color: "#b7d7ef", fontSize: 8, fontWeight: "800", letterSpacing: 1.3 },
  welcomeTitle: { color: "#f5f7ff", fontSize: 30, fontWeight: "700", letterSpacing: -0.7, lineHeight: 37 },
  welcomeDescription: { color: "#b2bed9", fontSize: 13, lineHeight: 21, marginTop: 8, maxWidth: 540 },
  welcomeMeta: { alignItems: "center", flexDirection: "row", gap: 10, marginTop: 18 },
  welcomeMetaText: { color: "#8f9dc0", fontSize: 8, fontWeight: "800", letterSpacing: 1.1 },
  welcomeMetaDivider: { backgroundColor: "rgba(181, 206, 255, 0.3)", height: 11, width: 1 },
  crystalArtwork: { alignItems: "center", justifyContent: "center", marginLeft: 16, position: "relative", width: 180 },
  crystalHaloOuter: { borderColor: "rgba(165, 202, 255, 0.12)", borderRadius: 100, borderWidth: 1, height: 168, position: "absolute", transform: [{ rotate: "23deg" }], width: 168 },
  crystalHaloInner: { borderColor: "rgba(175, 216, 255, 0.15)", borderRadius: 100, borderWidth: 1, height: 125, position: "absolute", transform: [{ rotate: "-28deg" }], width: 125 },
  crystal: { alignItems: "center", borderColor: "rgba(220, 252, 255, .64)", borderRadius: 25, borderWidth: 1, height: 96, justifyContent: "center", overflow: "hidden", shadowColor: "#72dfff", shadowOpacity: 0.45, shadowRadius: 28, transform: [{ rotate: "45deg" }], width: 96 },
  crystalFacet: { backgroundColor: "rgba(255,255,255,.27)", borderRightColor: "rgba(255,255,255,.3)", borderRightWidth: 1, height: "130%", left: "7%", position: "absolute", top: "-15%", transform: [{ rotate: "20deg" }], width: "42%" },
  crystalGlint: { backgroundColor: "rgba(255,255,255,.72)", height: 1, position: "absolute", right: "-7%", top: "24%", transform: [{ rotate: "-22deg" }], width: "86%" },
  crystalSpark: { color: "rgba(255,255,255,.9)", fontSize: 30, transform: [{ rotate: "-45deg" }] },
  sectionHeading: { alignItems: "flex-end", flexDirection: "row", justifyContent: "space-between", marginBottom: 13, marginTop: 28 },
  sectionEyebrow: { color: "#8493b7", fontSize: 9, fontWeight: "800", letterSpacing: 1.6 },
  sectionTitle: { color: "#f2f5ff", fontSize: 19, fontWeight: "700", marginTop: 4 },
  sectionHint: { color: "#8190b2", fontSize: 10, marginBottom: 2 },
  metricGrid: { flexDirection: "row", flexWrap: "wrap", gap: 13 },
  metricGridCompact: { gap: 10 },
  metricCard: { backgroundColor: "rgba(12, 18, 38, .86)", borderColor: "rgba(163, 183, 235, .15)", borderRadius: 17, borderWidth: 1, flex: 1, minWidth: 180, padding: 16 },
  metricCardCompact: { flexBasis: "48%", flexGrow: 0, minWidth: 0, padding: 13 },
  metricTop: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  metricSymbolBox: { alignItems: "center", borderRadius: 10, borderWidth: 1, height: 34, justifyContent: "center", width: 34 },
  metricSymbolCyan: { backgroundColor: "rgba(88, 217, 255, .11)", borderColor: "rgba(88, 217, 255, .24)" },
  metricSymbolViolet: { backgroundColor: "rgba(180, 132, 255, .12)", borderColor: "rgba(180, 132, 255, .25)" },
  metricSymbolRose: { backgroundColor: "rgba(255, 153, 200, .1)", borderColor: "rgba(255, 153, 200, .23)" },
  metricSymbolBlue: { backgroundColor: "rgba(115, 159, 255, .11)", borderColor: "rgba(115, 159, 255, .25)" },
  metricSymbol: { color: "#cfeeff", fontSize: 15 },
  metricLive: { alignItems: "center", flexDirection: "row", gap: 5 },
  metricLiveDot: { backgroundColor: "#75e4c2", borderRadius: 3, height: 5, width: 5 },
  metricLiveText: { color: "#7888aa", fontSize: 8, fontWeight: "800", letterSpacing: 1 },
  metricValue: { color: "#f5f7ff", fontSize: 30, fontWeight: "700", letterSpacing: -0.8, marginTop: 20 },
  metricLabel: { color: "#dfe6f8", fontSize: 12, fontWeight: "700", marginTop: 1 },
  metricDetail: { color: "#8290ad", fontSize: 10, lineHeight: 15, marginTop: 8 },
  panelGrid: { flexDirection: "row", gap: 14, marginTop: 18 },
  panelGridCompact: { flexDirection: "column" },
  panel: { backgroundColor: "rgba(12, 18, 38, .84)", borderColor: "rgba(163, 183, 235, .14)", borderRadius: 18, borderWidth: 1, flex: 1, minHeight: 272, padding: 18 },
  deadlinePanel: { flex: 1.08 },
  activityPanel: { flex: 1 },
  panelHeader: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginBottom: 14 },
  panelEyebrow: { color: "#8594b7", fontSize: 8, fontWeight: "800", letterSpacing: 1.5 },
  panelTitle: { color: "#f1f4ff", fontSize: 16, fontWeight: "700", marginTop: 4 },
  panelIcon: { alignItems: "center", backgroundColor: "rgba(113, 138, 208, .1)", borderColor: "rgba(162, 183, 239, .14)", borderRadius: 9, borderWidth: 1, height: 31, justifyContent: "center", width: 31 },
  panelIconText: { color: "#9fe9fb", fontSize: 16 },
  panelLoading: { alignItems: "center", flex: 1, gap: 9, justifyContent: "center" },
  panelEmptyText: { color: "#8490ab", fontSize: 11, lineHeight: 17, textAlign: "center" },
  deadlineRow: { alignItems: "center", borderBottomColor: "rgba(151, 172, 222, .1)", borderBottomWidth: 1, flexDirection: "row", gap: 12, minHeight: 57, paddingVertical: 8 },
  deadlineDate: { alignItems: "center", backgroundColor: "rgba(94, 132, 255, .1)", borderColor: "rgba(135, 160, 255, .16)", borderRadius: 9, borderWidth: 1, minWidth: 54, paddingHorizontal: 7, paddingVertical: 6 },
  deadlineDateOverdue: { backgroundColor: "rgba(248, 113, 113, .11)", borderColor: "rgba(248, 113, 113, .24)" },
  deadlineDateText: { color: "#bfcae4", fontSize: 10, fontWeight: "700" },
  deadlineDateTextOverdue: { color: "#ffb6b6" },
  overdueLabel: { color: "#ff9e9e", fontSize: 6, fontWeight: "800", letterSpacing: 0.7, marginTop: 3 },
  deadlineCopy: { flex: 1, minWidth: 0 },
  deadlineTitle: { color: "#e5eafa", fontSize: 11, fontWeight: "600" },
  deadlineStatus: { color: "#8190ad", fontSize: 9, marginTop: 4, textTransform: "capitalize" },
  deadlineAccent: { backgroundColor: "#9d8aff", borderRadius: 2, height: 4, width: 4 },
  emptyPanel: { alignItems: "center", flex: 1, justifyContent: "center", paddingHorizontal: 18, paddingVertical: 27 },
  emptyPanelSymbol: { color: "#8bdff3", fontSize: 23, marginBottom: 10 },
  panelEmptyTitle: { color: "#dfe7fa", fontSize: 12, fontWeight: "700", marginBottom: 5, textAlign: "center" },
  activityRow: { alignItems: "center", borderBottomColor: "rgba(151, 172, 222, .1)", borderBottomWidth: 1, flexDirection: "row", gap: 10, minHeight: 49, paddingVertical: 7 },
  activitySymbolBox: { alignItems: "center", borderRadius: 8, borderWidth: 1, height: 27, justifyContent: "center", width: 27 },
  activitySymbol: { color: "#cfeeff", fontSize: 12 },
  activityCopy: { flex: 1, minWidth: 0 },
  activityTitle: { color: "#e8edfb", fontSize: 10, fontWeight: "600" },
  activityDetail: { color: "#8792ac", fontSize: 9, marginTop: 3, textTransform: "capitalize" },
  activityDate: { color: "#7e8ba7", fontSize: 8 },
  workflowPanel: { backgroundColor: "rgba(12, 18, 38, .8)", borderColor: "rgba(163, 183, 235, .14)", borderRadius: 18, borderWidth: 1, marginTop: 18, padding: 18 },
  workflowHeader: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginBottom: 15 },
  workflowStatus: { color: "#8fdcf7", fontSize: 8, fontWeight: "800", letterSpacing: 1.1 },
  workflowSteps: { flexDirection: "row", gap: 11 },
  workflowStepsCompact: { flexDirection: "column" },
  workflowStep: { backgroundColor: "rgba(21, 29, 55, .62)", borderColor: "rgba(160, 180, 231, .12)", borderRadius: 14, borderWidth: 1, flex: 1, padding: 14 },
  workflowSymbol: { alignItems: "center", borderRadius: 9, borderWidth: 1, height: 32, justifyContent: "center", marginBottom: 10, width: 32 },
  workflowSymbolText: { color: "#cdefff", fontSize: 15 },
  workflowNumber: { color: "#7180a1", fontSize: 8, fontWeight: "800", letterSpacing: 1 },
  workflowStepTitle: { color: "#e8edf9", fontSize: 12, fontWeight: "700", marginTop: 6 },
  workflowDescription: { color: "#8b97b1", fontSize: 10, lineHeight: 16, marginTop: 6, minHeight: 32 },
  workflowComingSoon: { color: "#7787a9", fontSize: 7, fontWeight: "800", letterSpacing: 0.8, marginTop: 12 },
  footerNote: { color: "#62708e", fontSize: 9, marginTop: 20, textAlign: "center" },
  errorBanner: { backgroundColor: "rgba(255, 146, 146, .08)", borderColor: "rgba(255, 155, 155, .22)", borderRadius: 13, borderWidth: 1, marginTop: 14, padding: 13 },
  errorTitle: { color: "#ffc2c2", fontSize: 12, fontWeight: "700" },
  errorText: { color: "#d2a2ae", fontSize: 10, marginTop: 4 },
});


const metricToneStyles = {
  cyan: styles.metricSymbolCyan,
  violet: styles.metricSymbolViolet,
  rose: styles.metricSymbolRose,
  blue: styles.metricSymbolBlue,
} as const;
