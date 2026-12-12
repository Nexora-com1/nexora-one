import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button, CrystalCard, CrystalPage, Field, LoadingLine, Notice, SmallLabel } from "@/components/app/CrystalUI";
import { getActiveOrganizationId, getCurrentUser, getCurrentUserOrganizations, type OrganizationSummary } from "@/lib/organizations";
import { getSupabaseClient } from "@/lib/supabase";

type Customer = { id: string; name: string; email: string | null; phone: string | null; company: string | null; created_at: string };

export default function CustomersScreen() {
  const router = useRouter();
  const [workspace, setWorkspace] = useState<OrganizationSummary | null>(null);
  const [rows, setRows] = useState<Customer[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const workspaces = await getCurrentUserOrganizations();
      const activeId = await getActiveOrganizationId();
      const current = workspaces.find((item) => item.id === activeId) ?? workspaces[0];
      if (!current) { router.replace("/onboarding/create-organization"); return; }
      setWorkspace(current);
      const { data, error: queryError } = await getSupabaseClient().from("customers")
        .select("id,name,email,phone,company,created_at")
        .eq("business_id", current.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (queryError) throw new Error(queryError.message);
      setRows(data ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn't load customers.");
    } finally { setLoading(false); }
  }, [router]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function addCustomer() {
    setError(""); setSuccess("");
    if (!workspace) return;
    if (name.trim().length < 2) { setError("Add the customer's name first."); return; }
    setSaving(true);
    try {
      const user = await getCurrentUser();
      const { error: insertError } = await getSupabaseClient().from("customers").insert({
        business_id: workspace.id,
        name: name.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        company: company.trim() || null,
        created_by: user.id,
      });
      if (insertError) throw new Error(insertError.message);
      setName(""); setEmail(""); setPhone(""); setCompany("");
      setSuccess("Customer added to " + workspace.name + ".");
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We couldn't save this customer.");
    } finally { setSaving(false); }
  }

  return (
    <CrystalPage eyebrow="CUSTOMER MANAGEMENT" title="Customer book" description={"Keep customer details together for " + (workspace?.name ?? "your workspace") + "."}>
      <View style={styles.grid}>
        <CrystalCard style={styles.formCard}>
          <SmallLabel>NEW CUSTOMER</SmallLabel>
          <Text style={styles.cardTitle}>Add a customer</Text>
          <Text style={styles.cardCopy}>Save a useful contact so your team can find it later.</Text>
          <Field label="Name" value={name} onChangeText={setName} placeholder="Customer or business name" autoCapitalize="words" maxLength={160} />
          <Field label="Email" value={email} onChangeText={setEmail} placeholder="name@example.com" autoCapitalize="none" keyboardType="email-address" maxLength={254} />
          <Field label="Phone" value={phone} onChangeText={setPhone} placeholder="Optional phone number" keyboardType="phone-pad" maxLength={40} />
          <Field label="Company" value={company} onChangeText={setCompany} placeholder="Optional company" autoCapitalize="words" />
          {error ? <Notice>{error}</Notice> : null}
          {success ? <Notice tone="success">{success}</Notice> : null}
          <Button label="Save customer" busy={saving} onPress={() => void addCustomer()} />
        </CrystalCard>

        <CrystalCard style={styles.listCard}>
          <View style={styles.listHeading}>
            <View><SmallLabel>YOUR CUSTOMER RECORDS</SmallLabel><Text style={styles.cardTitle}>Recent customers</Text></View>
            <Text style={styles.count}>{rows.length}</Text>
          </View>
          {loading ? <LoadingLine label="Loading customer records…" /> : rows.length ? rows.map((item) => (
            <View key={item.id} style={styles.row}>
              <View style={styles.initials}><Text style={styles.initialText}>{item.name.trim().charAt(0).toUpperCase()}</Text></View>
              <View style={styles.rowCopy}>
                <Text numberOfLines={1} style={styles.rowTitle}>{item.name}</Text>
                <Text numberOfLines={1} style={styles.rowSub}>{item.email || item.phone || item.company || "No contact details yet"}</Text>
              </View>
              <Text style={styles.date}>{new Date(item.created_at).toLocaleDateString(undefined,{month:"short",day:"numeric"})}</Text>
            </View>
          )) : <Text style={styles.empty}>Your customer book is empty. Add a customer to begin.</Text>}
        </CrystalCard>
      </View>
    </CrystalPage>
  );
}

const styles=StyleSheet.create({
  grid:{alignItems:"flex-start",flexDirection:"row",flexWrap:"wrap",gap:15},
  formCard:{flex:1,minWidth:280,maxWidth:430},
  listCard:{flex:2,minWidth:310},
  cardTitle:{color:"#352f44",fontSize:15,fontWeight:"800",marginTop:5},
  cardCopy:{color:"#9a93a7",fontSize:10,lineHeight:16,marginBottom:17,marginTop:5},
  listHeading:{alignItems:"center",flexDirection:"row",justifyContent:"space-between",marginBottom:10},
  count:{backgroundColor:"#f1edfb",borderRadius:10,color:"#7559c9",fontSize:10,fontWeight:"800",overflow:"hidden",paddingHorizontal:9,paddingVertical:6},
  row:{alignItems:"center",borderBottomColor:"#f1edf6",borderBottomWidth:1,flexDirection:"row",gap:10,minHeight:59},
  initials:{alignItems:"center",backgroundColor:"#f1ecff",borderRadius:11,height:36,justifyContent:"center",width:36},
  initialText:{color:"#7657d8",fontSize:12,fontWeight:"800"},
  rowCopy:{flex:1,minWidth:0},
  rowTitle:{color:"#4a4358",fontSize:11,fontWeight:"700"},
  rowSub:{color:"#a39cab",fontSize:9,marginTop:3},
  date:{color:"#b2abba",fontSize:8},
  empty:{color:"#a49dae",fontSize:10,lineHeight:16,paddingVertical:20},
});
