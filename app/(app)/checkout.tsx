import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button, Choice, CrystalCard, CrystalPage, LoadingLine, Notice, SmallLabel } from "@/components/app/CrystalUI";
import { getActiveOrganizationId, getCurrentUserOrganizations, type OrganizationSummary } from "@/lib/organizations";
import { getSupabaseClient } from "@/lib/supabase";

type Product={id:string;name:string;category:string;unit_price:number;track_stock:boolean;stock_on_hand:number;is_active:boolean};
const METHODS=[["cash","Cash"],["card","Card"],["bank_transfer","Bank transfer"],["mobile_money","Mobile money"],["other","Other"]] as const;
function money(value:number,currency:string){try{return new Intl.NumberFormat(undefined,{style:"currency",currency,maximumFractionDigits:2}).format(value);}catch{return currency+" "+value.toFixed(2);}}

export default function CheckoutScreen(){
  const router=useRouter();
  const [workspace,setWorkspace]=useState<OrganizationSummary|null>(null);
  const [products,setProducts]=useState<Product[]>([]);
  const [cart,setCart]=useState<Record<string,number>>({});
  const [method,setMethod]=useState<"cash"|"card"|"bank_transfer"|"mobile_money"|"other">("cash");
  const [loading,setLoading]=useState(true);const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");const [receipt,setReceipt]=useState<{number:string;total:number}|null>(null);

  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const workspaces=await getCurrentUserOrganizations();const activeId=await getActiveOrganizationId();
      const current=workspaces.find(item=>item.id===activeId)??workspaces[0];
      if(!current){router.replace("/onboarding/create-organization");return;}
      if(current.workspaceType!=="small_retail"){router.replace("/dashboard");return;}
      setWorkspace(current);
      const {data,error:queryError}=await getSupabaseClient().from("retail_products")
        .select("id,name,category,unit_price,track_stock,stock_on_hand,is_active")
        .eq("business_id",current.id).eq("is_active",true).order("name",{ascending:true}).limit(250);
      if(queryError)throw new Error(queryError.message);
      setProducts((data??[]) as Product[]);
    }catch(caught){setError(caught instanceof Error?caught.message:"Couldn't load checkout.");}
    finally{setLoading(false);}
  },[router]);
  useFocusEffect(useCallback(()=>{void load();},[load]));

  function changeQuantity(product:Product,difference:number){
    setCart(current=>{
      const next=Math.max(0,(current[product.id]??0)+difference);
      return {...current,[product.id]:next};
    });
  }

  const selected=products.filter(product=>(cart[product.id]??0)>0);
  const total=selected.reduce((sum,product)=>sum+Number(product.unit_price)*(cart[product.id]??0),0);
  const quantity=selected.reduce((sum,product)=>sum+(cart[product.id]??0),0);

  async function completeSale(){
    if(!workspace)return;
    setError("");
    if(!selected.length){setError("Add a product to checkout first.");return;}
    for(const product of selected){
      if(product.track_stock&&(cart[product.id]??0)>Number(product.stock_on_hand)){
        setError("There isn't enough stock for "+product.name+".");
        return;
      }
    }
    setSaving(true);
    try{
      const {data,error:rpcError}=await getSupabaseClient().rpc("complete_retail_sale",{
        p_business_id:workspace.id,
        p_items:selected.map(product=>({product_id:product.id,quantity:cart[product.id]})),
        p_payment_method:method,
      });
      if(rpcError)throw new Error(rpcError.message);
      const sale=Array.isArray(data)?data[0]:data;
      if(!sale?.sale_number)throw new Error("The sale was saved, but the receipt number was not returned.");
      setReceipt({number:sale.sale_number,total:Number(sale.total)});
      setCart({});
      await load();
    }catch(caught){setError(caught instanceof Error?caught.message:"We couldn't complete this sale.");}
    finally{setSaving(false);}
  }

  return(
    <CrystalPage eyebrow="SMALL RETAIL · CHECKOUT" title="New sale" description="Add products to the basket, choose how the customer paid, and complete a stock-aware sale." actionLabel="Inventory" onAction={()=>router.push("/products")}>
      {error?<Notice>{error}</Notice>:null}
      {receipt?<Notice tone="success">Sale {receipt.number} completed · {money(receipt.total,workspace?.currency??"USD")}. Stock and sales totals are updated.</Notice>:null}
      <View style={styles.grid}>
        <CrystalCard style={styles.productsCard}>
          <View style={styles.listHeader}><View><SmallLabel>PRODUCTS</SmallLabel><Text style={styles.cardTitle}>Tap to add</Text></View><Text style={styles.count}>{products.length} active</Text></View>
          {loading?<LoadingLine label="Loading products…"/>:products.length?products.map(product=>{
            const inCart=cart[product.id]??0;
            const noStock=product.track_stock&&Number(product.stock_on_hand)<=0;
            return(
              <Pressable key={product.id} disabled={noStock} onPress={()=>changeQuantity(product,1)} style={({hovered,pressed}:any)=>[styles.productRow,hovered&&styles.productHover,pressed&&styles.productPressed,noStock&&styles.productDisabled]}>
                <View style={styles.productIcon}><Text style={styles.productIconText}>{product.name.charAt(0).toUpperCase()}</Text></View>
                <View style={styles.productCopy}><Text numberOfLines={1} style={styles.productName}>{product.name}</Text><Text style={styles.productMeta}>{product.category} · {product.track_stock?Number(product.stock_on_hand).toLocaleString()+" in stock":"no stock tracking"}</Text></View>
                <Text style={styles.productPrice}>{money(Number(product.unit_price),workspace?.currency??"USD")}</Text>
                {inCart>0?<Text style={styles.cartBadge}>{inCart}</Text>:<Text style={styles.addMark}>＋</Text>}
              </Pressable>
            );
          }):<Text style={styles.empty}>Add a product before starting your first sale.</Text>}
        </CrystalCard>
        <CrystalCard style={styles.cartCard}>
          <View style={styles.listHeader}><View><SmallLabel>SALE SUMMARY</SmallLabel><Text style={styles.cardTitle}>Current basket</Text></View><Text style={styles.count}>{quantity} items</Text></View>
          {selected.length?selected.map(product=>(
            <View key={product.id} style={styles.cartRow}>
              <View style={styles.cartCopy}><Text numberOfLines={1} style={styles.productName}>{product.name}</Text><Text style={styles.productMeta}>{money(Number(product.unit_price),workspace?.currency??"USD")} each</Text></View>
              <View style={styles.quantityControl}>
                <Pressable onPress={()=>changeQuantity(product,-1)} style={styles.qtyButton}><Text style={styles.qtyButtonText}>−</Text></Pressable>
                <Text style={styles.qtyValue}>{cart[product.id]}</Text>
                <Pressable onPress={()=>changeQuantity(product,1)} style={styles.qtyButton}><Text style={styles.qtyButtonText}>＋</Text></Pressable>
              </View>
              <Text style={styles.lineTotal}>{money(Number(product.unit_price)*(cart[product.id]??0),workspace?.currency??"USD")}</Text>
            </View>
          )):<Text style={styles.empty}>Choose a product to begin. Stock is checked again when you complete the sale.</Text>}
          <View style={styles.divider}/>
          <SmallLabel>PAYMENT METHOD</SmallLabel>
          <View style={styles.methods}>{METHODS.map(([value,label])=><Choice key={value} label={label} active={method===value} onPress={()=>setMethod(value)}/>)}</View>
          <View style={styles.totalRow}><Text style={styles.totalLabel}>Total</Text><Text style={styles.totalValue}>{money(total,workspace?.currency??"USD")}</Text></View>
          <Button label={"Complete sale · "+money(total,workspace?.currency??"USD")} onPress={()=>void completeSale()} busy={saving} disabled={!selected.length}/>
        </CrystalCard>
      </View>
    </CrystalPage>
  );
}

const styles=StyleSheet.create({
  grid:{alignItems:"flex-start",flexDirection:"row",flexWrap:"wrap",gap:15},
  productsCard:{flex:1.45,minWidth:300},
  cartCard:{flex:1,minWidth:300},
  listHeader:{alignItems:"center",flexDirection:"row",justifyContent:"space-between",marginBottom:9},
  cardTitle:{color:"#382f49",fontSize:15,fontWeight:"800",marginTop:5},
  count:{backgroundColor:"#f2edff",borderRadius:8,color:"#7657d8",fontSize:8,fontWeight:"800",overflow:"hidden",paddingHorizontal:8,paddingVertical:6},
  productRow:{alignItems:"center",borderBottomColor:"#f1edf6",borderBottomWidth:1,borderRadius:10,flexDirection:"row",gap:9,minHeight:56,paddingHorizontal:7},
  productHover:{backgroundColor:"#faf8ff"},
  productPressed:{opacity:.75},
  productDisabled:{opacity:.45},
  productIcon:{alignItems:"center",backgroundColor:"#f1edff",borderRadius:10,height:34,justifyContent:"center",width:34},
  productIconText:{color:"#7657d8",fontSize:11,fontWeight:"800"},
  productCopy:{flex:1,minWidth:0},
  productName:{color:"#453e53",fontSize:10,fontWeight:"800"},
  productMeta:{color:"#a49dad",fontSize:8,marginTop:4},
  productPrice:{color:"#514766",fontSize:9,fontWeight:"800"},
  addMark:{color:"#b2a4d2",fontSize:16},
  cartBadge:{backgroundColor:"#7657d8",borderRadius:10,color:"#fff",fontSize:8,fontWeight:"900",overflow:"hidden",paddingHorizontal:7,paddingVertical:5},
  empty:{color:"#a19aab",fontSize:10,lineHeight:16,paddingVertical:20},
  cartRow:{alignItems:"center",borderBottomColor:"#f1edf6",borderBottomWidth:1,flexDirection:"row",gap:7,minHeight:60},
  cartCopy:{flex:1,minWidth:0},
  quantityControl:{alignItems:"center",backgroundColor:"#faf9fd",borderColor:"#eeeaf5",borderRadius:9,borderWidth:1,flexDirection:"row",gap:8,padding:3},
  qtyButton:{alignItems:"center",backgroundColor:"#f0ebfb",borderRadius:6,height:24,justifyContent:"center",width:24},
  qtyButtonText:{color:"#7657d8",fontSize:13,fontWeight:"800"},
  qtyValue:{color:"#4c435e",fontSize:9,fontWeight:"800",minWidth:14,textAlign:"center"},
  lineTotal:{color:"#514766",fontSize:8,fontWeight:"800",minWidth:65,textAlign:"right"},
  divider:{backgroundColor:"#f0edf5",height:1,marginVertical:14},
  methods:{flexDirection:"row",flexWrap:"wrap",gap:6,marginTop:7},
  totalRow:{alignItems:"center",borderTopColor:"#eeeaf5",borderTopWidth:1,flexDirection:"row",justifyContent:"space-between",marginBottom:12,marginTop:17,paddingTop:13},
  totalLabel:{color:"#7e758f",fontSize:11,fontWeight:"700"},
  totalValue:{color:"#332a4a",fontSize:20,fontWeight:"900",letterSpacing:-.5},
});
