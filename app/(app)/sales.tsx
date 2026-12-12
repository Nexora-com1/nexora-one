import { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button, CrystalCard, CrystalPage, LoadingLine, Notice, SmallLabel } from "@/components/app/CrystalUI";
import { getActiveOrganizationId, getCurrentUserOrganizations, type OrganizationSummary } from "@/lib/organizations";
import { getSupabaseClient } from "@/lib/supabase";

type Sale = { id: string; sale_number: string; total: number; payment_method: string; created_at: string; sold_by: string };
type SaleItem = { id: string; sale_id: string; product_name: string; quantity: number; unit_price: number; line_total: number };
function money(value: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(value); }
  catch { return currency + " " + Number(value).toFixed(2); }
}
export default function SalesScreen() {
  const router = useRouter();
  const [workspace, setWorkspace] = useState<OrganizationSummary | null>(null);
  const [sales, setSales] = useState<Sale[]>([]);
  const [items, setItems] = useState<SaleItem[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const workspaces = await getCurrentUserOrganizations();
      const activeId = await getActiveOrganizationId();
      const selected = workspaces.find((item) => item.id === activeId) ?? workspaces[0];
      if (!selected) { router.replace("/onboarding/create-organization"); return; }
      if (selected.workspaceType !== "small_retail") { router.replace("/dashboard"); return; }
      setWorkspace(selected);
      const { data, error: salesError } = await getSupabaseClient().from("retail_sales")
        .select("id,sale_number,total,payment_method,created_at,sold_by")
        .eq("business_id", selected.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (salesError) throw new Error(salesError.message);
      const rows = (data ?? []) as Sale[];
      setSales(rows);
      if (!rows.length) { setItems([]); return; }
      const { data: itemRows, error: itemError } = await getSupabaseClient().from("retail_sale_items")
        .select("id,sale_id,product_name,quantity,unit_price,line_total")
        .eq("business_id", selected.id)
        .in("sale_id", rows.map((sale) => sale.id));
      if (itemError) throw new Error(itemError.message);
      setItems((itemRows ?? []) as SaleItem[]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sales history could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const total = sales.reduce((sum, sale) => sum + Number(sale.total), 0);

  return (
    <CrystalPage eyebrow="RETAIL WORKSPACE" title="Sales history" description="Review completed checkouts and open any transaction to see its itemized receipt." actionLabel="New sale" onAction={() => router.push("/checkout")}>
      {error ? <Notice>{error}</Notice> : null}
      {loading ? <LoadingLine label="Loading recent sales…" /> : (
        <>
          <View style={styles.summaryRow}>
            <CrystalCard style={styles.summary}>
              <SmallLabel>RECENT TRANSACTIONS</SmallLabel>
              <Text style={styles.summaryValue}>{sales.length}</Text>
              <Text style={styles.summaryHint}>Latest sales, up to 100</Text>
            </CrystalCard>
            <CrystalCard style={styles.summary}>
              <SmallLabel>RECENT SALES TOTAL</SmallLabel>
              <Text style={styles.summaryValue}>{money(total, workspace?.currency ?? "USD")}</Text>
              <Text style={styles.summaryHint}>Across the transactions shown</Text>
            </CrystalCard>
          </View>
          <CrystalCard>
            <View style={styles.header}>
              <View><SmallLabel>TRANSACTION LEDGER</SmallLabel><Text style={styles.title}>Completed sales</Text></View>
              <Pressable onPress={() => void load()} style={styles.refresh}><Text style={styles.refreshText}>Refresh</Text></Pressable>
            </View>
            {sales.length ? sales.map((sale) => {
              const lines = items.filter((item) => item.sale_id === sale.id);
              const isExpanded = expanded === sale.id;
              return (
                <View key={sale.id} style={styles.sale}>
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: isExpanded }} onPress={() => setExpanded(isExpanded ? null : sale.id)} style={styles.saleRow}>
                    <View style={styles.saleIcon}><Text style={styles.saleGlyph}>▤</Text></View>
                    <View style={styles.saleCopy}>
                      <Text style={styles.saleNumber}>{sale.sale_number}</Text>
                      <Text style={styles.meta}>{new Date(sale.created_at).toLocaleString()} · {sale.payment_method.replace(/_/g, " ")}</Text>
                    </View>
                    <View style={styles.saleAmount}>
                      <Text style={styles.amount}>{money(Number(sale.total), workspace?.currency ?? "USD")}</Text>
                      <Text style={styles.details}>{isExpanded ? "Hide receipt" : "Receipt details"}⌄</Text>
                    </View>
                  </Pressable>
                  {isExpanded ? (
                    <View style={styles.receipt}>
                      {lines.length ? lines.map((line) => (
                        <View key={line.id} style={styles.line}>
                          <Text numberOfLines={1} style={styles.itemName}>{line.product_name} × {Number(line.quantity)}</Text>
                          <Text style={styles.itemAmount}>{money(Number(line.line_total), workspace?.currency ?? "USD")}</Text>
                        </View>
                      )) : <Text style={styles.meta}>No item details are available for this receipt.</Text>}
                      <View style={[styles.line, styles.receiptTotal]}><Text style={styles.receiptTotalLabel}>Total</Text><Text style={styles.itemAmount}>{money(Number(sale.total), workspace?.currency ?? "USD")}</Text></View>
                    </View>
                  ) : null}
                </View>
              );
            }) : (
              <View style={styles.empty}>
                <View style={styles.emptyCrystal}><Text style={styles.emptyGlyph}>✦</Text></View>
                <Text style={styles.emptyTitle}>Your first sale will appear here</Text>
                <Text style={styles.emptyCopy}>Complete a checkout to create a secure, itemized sales record.</Text>
                <Button label="Open checkout" onPress={() => router.push("/checkout")} />
              </View>
            )}
          </CrystalCard>
        </>
      )}
    </CrystalPage>
  );
}
const styles = StyleSheet.create({
 summaryRow:{flexDirection:"row",flexWrap:"wrap",gap:12},summary:{flex:1,minWidth:220},summaryValue:{fontSize:22,fontWeight:"800",letterSpacing:-.7,color:"#302a3e",marginTop:6},summaryHint:{fontSize:9,color:"#a29bab",marginTop:5},
 header:{alignItems:"center",flexDirection:"row",justifyContent:"space-between",marginBottom:6},title:{fontSize:15,fontWeight:"800",color:"#352e45",marginTop:3},refresh:{paddingHorizontal:10,paddingVertical:8,borderRadius:8,backgroundColor:"#f2edfb"},refreshText:{fontSize:9,fontWeight:"800",color:"#7657d8"},
 sale:{borderBottomColor:"#f0edf5",borderBottomWidth:1},saleRow:{alignItems:"center",flexDirection:"row",gap:11,minHeight:65,paddingVertical:8},saleIcon:{width:37,height:37,borderRadius:12,backgroundColor:"#f0eaff",alignItems:"center",justifyContent:"center"},saleGlyph:{color:"#7657d8",fontSize:15},saleCopy:{flex:1,minWidth:0},saleNumber:{fontSize:11,fontWeight:"800",color:"#40384f"},meta:{fontSize:8,color:"#a39cad",marginTop:4},saleAmount:{alignItems:"flex-end"},amount:{fontSize:10,fontWeight:"800",color:"#423952"},details:{fontSize:8,color:"#8065c4",marginTop:5,fontWeight:"700"},
 receipt:{marginLeft:48,marginBottom:11,padding:11,borderRadius:10,backgroundColor:"#faf9fd"},line:{alignItems:"center",flexDirection:"row",justifyContent:"space-between",gap:12,paddingVertical:6},itemName:{flex:1,fontSize:9,color:"#645b74"},itemAmount:{fontSize:9,fontWeight:"700",color:"#514660"},receiptTotal:{borderTopColor:"#ece8f2",borderTopWidth:1,marginTop:4,paddingTop:10},receiptTotalLabel:{fontSize:9,color:"#8c8496",fontWeight:"800"},
 empty:{alignItems:"center",padding:36},emptyCrystal:{width:44,height:44,borderRadius:16,backgroundColor:"#f1ebfb",alignItems:"center",justifyContent:"center"},emptyGlyph:{fontSize:22,color:"#8f71d2"},emptyTitle:{fontSize:13,fontWeight:"800",color:"#423a50",marginTop:12},emptyCopy:{fontSize:10,color:"#a39cad",lineHeight:16,marginTop:5,textAlign:"center",maxWidth:300},
});

