import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { useWindowDimensions } from "react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button, CrystalCard, CrystalPage, Field, LoadingLine, Notice, SmallLabel } from "@/components/app/CrystalUI";
import { getActiveOrganizationId, getCurrentUserOrganizations, type OrganizationSummary } from "@/lib/organizations";
import { getSupabaseClient } from "@/lib/supabase";

type Product = {
  id: string; name: string; sku: string | null; category: string; description: string | null;
  unit_price: number; cost_price: number; track_stock: boolean; stock_on_hand: number; reorder_level: number; is_active: boolean;
};

const canManage = (role: string) => ["owner","admin","manager"].includes(role);
const amount = (value: number, currency: string) => {
  try { return new Intl.NumberFormat(undefined,{style:"currency",currency,maximumFractionDigits:2}).format(value); }
  catch { return currency+" "+Number(value).toFixed(2); }
};

export default function ProductsScreen() {
  const router=useRouter();
  const compact=useWindowDimensions().width<680;
  const [workspace,setWorkspace]=useState<OrganizationSummary|null>(null);
  const [products,setProducts]=useState<Product[]>([]);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  const [formOpen,setFormOpen]=useState(false);
  const [name,setName]=useState(""); const [sku,setSku]=useState(""); const [category,setCategory]=useState("General");
  const [price,setPrice]=useState(""); const [cost,setCost]=useState(""); const [stock,setStock]=useState(""); const [reorder,setReorder]=useState("");
  const [adjustments,setAdjustments]=useState<Record<string,string>>({});

  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const workspaces=await getCurrentUserOrganizations();const activeId=await getActiveOrganizationId();
      const current=workspaces.find(item=>item.id===activeId)??workspaces[0];
      if(!current){router.replace("/onboarding/create-organization");return;}
      if(current.workspaceType!=="small_retail"){router.replace("/dashboard");return;}
      setWorkspace(current);
      const {data,error:queryError}=await getSupabaseClient().from("retail_products")
        .select("id,name,sku,category,description,unit_price,cost_price,track_stock,stock_on_hand,reorder_level,is_active")
        .eq("business_id",current.id).order("name",{ascending:true}).limit(250);
      if(queryError)throw new Error(queryError.message);
      setProducts((data??[]) as Product[]);
    }catch(caught){setError(caught instanceof Error?caught.message:"We couldn't load inventory.");}
    finally{setLoading(false);}
  },[router]);
  useFocusEffect(useCallback(()=>{void load();},[load]));

  async function addProduct(){
    setError("");setSuccess("");
    if(!workspace)return;
    const unitPrice=Number(price);const costPrice=Number(cost||0);const openingStock=Number(stock||0);const reorderLevel=Number(reorder||0);
    if(name.trim().length<2||!Number.isFinite(unitPrice)||unitPrice<0||!Number.isFinite(openingStock)||openingStock<0){setError("Add a product name, valid price, and valid opening stock.");return;}
    setSaving(true);
    try{
      const {error:rpcError}=await getSupabaseClient().rpc("create_retail_product",{
        p_business_id:workspace.id,p_name:name.trim(),p_sku:sku.trim()||null,p_category:category.trim()||"General",
        p_description:null,p_unit_price:unitPrice,p_cost_price:costPrice,p_stock_on_hand:openingStock,p_reorder_level:reorderLevel,p_track_stock:true,
      });
      if(rpcError)throw new Error(rpcError.message);
      setName("");setSku("");setCategory("General");setPrice("");setCost("");setStock("");setReorder("");
      setFormOpen(false);setSuccess("Product added and opening stock recorded.");await load();
    }catch(caught){setError(caught instanceof Error?caught.message:"Couldn't add this product.");}
    finally{setSaving(false);}
  }

  async function adjustStock(product:Product){
    setError("");setSuccess("");
    if(!workspace)return;
    const delta=Number(adjustments[product.id]);
    if(!Number.isFinite(delta)||delta===0){setError("Enter a non-zero stock change for "+product.name+".");return;}
    setSaving(true);
    try{
      const {error:rpcError}=await getSupabaseClient().rpc("adjust_retail_stock",{
        p_business_id:workspace.id,
        p_product_id:product.id,p_quantity_delta:delta,p_movement_type:"adjustment",p_note:"Manual inventory adjustment",
      } as any);
      if(rpcError)throw new Error(rpcError.message);
      setAdjustments((current)=>({...current,[product.id]:""}));setSuccess("Stock updated for "+product.name+".");await load();
    }catch(caught){setError(caught instanceof Error?caught.message:"Couldn't update stock.");}
    finally{setSaving(false);}
  }

  const lowStock=products.filter(product=>product.is_active&&product.track_stock&&Number(product.stock_on_hand)<=Number(product.reorder_level)).length;
  const manager=canManage(workspace?.role??"staff");
  return(
    <CrystalPage eyebrow="SMALL RETAIL · INVENTORY" title="Products & stock" description="Keep your catalog current and know when an item needs a restock." actionLabel="Open checkout" onAction={()=>router.push("/checkout")}>
      <View style={styles.statsRow}>
        <CrystalCard style={styles.stat}><SmallLabel>ACTIVE PRODUCTS</SmallLabel><Text style={styles.statValue}>{products.filter(p=>p.is_active).length}</Text></CrystalCard>
        <CrystalCard style={styles.stat}><SmallLabel>LOW STOCK</SmallLabel><Text style={[styles.statValue,lowStock>0&&styles.alertValue]}>{lowStock}</Text></CrystalCard>
        <CrystalCard style={styles.stat}><SmallLabel>CATALOG CURRENCY</SmallLabel><Text style={styles.currencyValue}>{workspace?.currency??"—"}</Text></CrystalCard>
      </View>
      {error?<Notice>{error}</Notice>:null}{success?<Notice tone="success">{success}</Notice>:null}
      {manager?(
        <CrystalCard>
          <View style={styles.formHeader}>
            <View><SmallLabel>PRODUCT CATALOG</SmallLabel><Text style={styles.cardTitle}>{formOpen?"Add a product":"Manage your catalog"}</Text></View>
            <Button label={formOpen?"Close":"＋ Add product"} secondary={!formOpen} onPress={()=>setFormOpen(!formOpen)} />
          </View>
          {formOpen?(
            <View style={styles.formGrid}>
              <Field label="Product name" value={name} onChangeText={setName} placeholder="e.g. Bottled water" autoCapitalize="words" />
              <Field label="SKU (optional)" value={sku} onChangeText={setSku} placeholder="e.g. WTR-500" autoCapitalize="characters" />
              <Field label="Category" value={category} onChangeText={setCategory} placeholder="General" autoCapitalize="words" />
              <Field label={"Selling price · "+(workspace?.currency??"")} value={price} onChangeText={setPrice} placeholder="0.00" keyboardType="decimal-pad" />
              <Field label="Cost price (optional)" value={cost} onChangeText={setCost} placeholder="0.00" keyboardType="decimal-pad" />
              <Field label="Opening stock" value={stock} onChangeText={setStock} placeholder="0" keyboardType="decimal-pad" />
              <Field label="Restock alert at" value={reorder} onChangeText={setReorder} placeholder="0" keyboardType="decimal-pad" />
              <View style={styles.formActions}><Button label="Save product" onPress={()=>void addProduct()} busy={saving} /></View>
            </View>
          ):<Text style={styles.cardCopy}>Add products, prices, and opening quantities. Each stock change is recorded for audit.</Text>}
        </CrystalCard>
      ):null}
      <CrystalCard>
        <View style={styles.listHeader}>
          <View><SmallLabel>INVENTORY</SmallLabel><Text style={styles.cardTitle}>Product list</Text></View>
          <Text style={styles.totalCount}>{products.length} items</Text>
        </View>
        {loading?<LoadingLine label="Loading products…"/>:products.length?products.map(product=>(
          <View key={product.id} style={[styles.productRow,compact&&styles.productRowCompact]}>
            <View style={styles.productMark}><Text style={styles.productMarkText}>{product.name.trim().charAt(0).toUpperCase()}</Text></View>
            <View style={styles.productCopy}>
              <View style={styles.productTitleRow}><Text numberOfLines={1} style={styles.productName}>{product.name}</Text>{!product.is_active?<Text style={styles.inactive}>PAUSED</Text>:null}</View>
              <Text numberOfLines={1} style={styles.productMeta}>{product.category}{product.sku?" · "+product.sku:""}</Text>
            </View>
            <View style={styles.priceCell}><Text style={styles.price}>{amount(Number(product.unit_price),workspace?.currency??"USD")}</Text><Text style={styles.stockCaption}>PRICE</Text></View>
            <View style={styles.stockCell}><Text style={[styles.stock,product.track_stock&&Number(product.stock_on_hand)<=Number(product.reorder_level)&&styles.alertValue]}>{product.track_stock?Number(product.stock_on_hand).toLocaleString():"—"}</Text><Text style={styles.stockCaption}>{product.track_stock?"IN STOCK":"UNTRACKED"}</Text></View>
            {manager&&product.track_stock?<View style={styles.adjustCell}><Field label="Stock +/-" value={adjustments[product.id]??""} onChangeText={value=>setAdjustments(current=>({...current,[product.id]:value}))} placeholder="+5 or -1" keyboardType="numbers-and-punctuation"/><Pressable onPress={()=>void adjustStock(product)} style={styles.adjustButton}><Text style={styles.adjustButtonText}>Update</Text></Pressable></View>:null}
          </View>
        )):<Text style={styles.empty}>{manager?"Add your first product to start tracking stock and ringing up sales.":"There are no products in this workspace yet."}</Text>}
      </CrystalCard>
    </CrystalPage>
  );
}

const styles=StyleSheet.create({
  statsRow:{flexDirection:"row",flexWrap:"wrap",gap:12},
  stat:{flex:1,minWidth:150,padding:15},
  statValue:{color:"#352d46",fontSize:24,fontWeight:"800",marginTop:8},
  currencyValue:{color:"#7657d8",fontSize:18,fontWeight:"800",marginTop:10},
  alertValue:{color:"#c1764c"},
  formHeader:{alignItems:"center",flexDirection:"row",justifyContent:"space-between"},
  cardTitle:{color:"#382f49",fontSize:15,fontWeight:"800",marginTop:5},
  cardCopy:{color:"#9891a4",fontSize:10,lineHeight:16,marginTop:9},
  formGrid:{gap:6,marginTop:17},
  formActions:{alignSelf:"flex-end",justifyContent:"flex-end",minWidth:130,marginTop:15},
  listHeader:{alignItems:"center",flexDirection:"row",justifyContent:"space-between",marginBottom:10},
  totalCount:{color:"#92899f",fontSize:9,fontWeight:"700"},
  productRow:{alignItems:"center",borderBottomColor:"#f0edf5",borderBottomWidth:1,flexDirection:"row",gap:12,minHeight:72,paddingVertical:8},
  productRowCompact:{alignItems:"flex-start",flexWrap:"wrap"},
  productMark:{alignItems:"center",backgroundColor:"#f2edff",borderRadius:11,height:38,justifyContent:"center",width:38},
  productMarkText:{color:"#7657d8",fontSize:13,fontWeight:"800"},
  productCopy:{flex:1,minWidth:90},
  productTitleRow:{alignItems:"center",flexDirection:"row",gap:6},
  productName:{color:"#463e54",fontSize:11,fontWeight:"800",maxWidth:190},
  productMeta:{color:"#aaa3b2",fontSize:8,marginTop:4},
  inactive:{color:"#ab91b2",fontSize:7,fontWeight:"800"},
  priceCell:{minWidth:84},
  price:{color:"#413950",fontSize:10,fontWeight:"800"},
  stockCell:{alignItems:"center",minWidth:70},
  stock:{color:"#534a63",fontSize:12,fontWeight:"800"},
  stockCaption:{color:"#aaa3b2",fontSize:7,fontWeight:"800",letterSpacing:.6,marginTop:3},
  adjustCell:{flexDirection:"row",alignItems:"center",gap:5,maxWidth:185},
  adjustButton:{backgroundColor:"#f0eaff",borderRadius:8,paddingHorizontal:8,paddingVertical:9},
  adjustButtonText:{color:"#7055c2",fontSize:8,fontWeight:"800"},
  empty:{color:"#9d96a8",fontSize:10,lineHeight:17,paddingVertical:20},
});
