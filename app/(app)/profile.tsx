import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { Button, CrystalCard, CrystalPage, Field, LoadingLine, Notice, SmallLabel } from "@/components/app/CrystalUI";
import { getCurrentUser, getProfileAvatarDisplayUrl } from "@/lib/workspaces";
import { getSupabaseClient } from "@/lib/supabase";

export default function ProfileScreen(){
  const router=useRouter();
  const [userId,setUserId]=useState("");
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [avatarPath,setAvatarPath]=useState<string|null>(null);
  const [avatarUrl,setAvatarUrl]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");

  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const user=await getCurrentUser();setUserId(user.id);setEmail(user.email??"");
      const {data,error:queryError}=await getSupabaseClient().from("profiles").select("full_name,avatar_url").eq("id",user.id).maybeSingle();
      if(queryError)throw new Error(queryError.message);
      setName(data?.full_name??String(user.user_metadata?.full_name??""));
      setAvatarPath(data?.avatar_url??null);
      setAvatarUrl(await getProfileAvatarDisplayUrl(data?.avatar_url??null));
    }catch(caught){setError(caught instanceof Error?caught.message:"Couldn't load your profile.");}
    finally{setLoading(false);}
  },[]);
  useFocusEffect(useCallback(()=>{void load();},[load]));

  async function saveName(){
    setError("");setSuccess("");
    if(name.trim().length<2){setError("Enter a name with at least two characters.");return;}
    setSaving(true);
    try{
      const {error:updateError}=await getSupabaseClient().from("profiles").update({full_name:name.trim(),updated_at:new Date().toISOString()}).eq("id",userId);
      if(updateError)throw new Error(updateError.message);
      setSuccess("Profile name saved.");
    }catch(caught){setError(caught instanceof Error?caught.message:"Couldn't save your profile.");}
    finally{setSaving(false);}
  }

  async function choosePhoto(){
    setError("");setSuccess("");
    try{
      const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:["images"],allowsEditing:true,aspect:[1,1],quality:0.82});
      if(result.canceled||!result.assets[0])return;
      const asset=result.assets[0];
      if(asset.fileSize&&asset.fileSize>5*1024*1024){setError("Choose an image smaller than 5 MB.");return;}
      setSaving(true);
      const response=await fetch(asset.uri);
      const blob=await response.blob();
      const mimeType=asset.mimeType&&["image/jpeg","image/png","image/webp"].includes(asset.mimeType)?asset.mimeType:"image/jpeg";
      const extension=mimeType==="image/png"?"png":mimeType==="image/webp"?"webp":"jpg";
      const path=userId+"/"+Date.now()+"."+extension;
      const {error:uploadError}=await getSupabaseClient().storage.from("avatars").upload(path,blob,{contentType:mimeType,upsert:false});
      if(uploadError)throw new Error(uploadError.message);
      const {error:updateError}=await getSupabaseClient().from("profiles").update({avatar_url:path,updated_at:new Date().toISOString()}).eq("id",userId);
      if(updateError){
        await getSupabaseClient().storage.from("avatars").remove([path]);
        throw new Error(updateError.message);
      }
      if(avatarPath&&!avatarPath.startsWith("http")&&avatarPath.split("/")[0]===userId){
        await getSupabaseClient().storage.from("avatars").remove([avatarPath]);
      }
      setAvatarPath(path);
      setAvatarUrl(await getProfileAvatarDisplayUrl(path));
      setSuccess("Profile picture updated.");
    }catch(caught){setError(caught instanceof Error?caught.message:"Couldn't upload that picture.");}
    finally{setSaving(false);}
  }

  return(
    <CrystalPage eyebrow="YOUR ACCOUNT" title="Profile & photo" description="Set the name and picture your teammates see around Nexora One.">
      {error?<Notice>{error}</Notice>:null}{success?<Notice tone="success">{success}</Notice>:null}
      {loading?<LoadingLine label="Loading your profile…"/>:(
        <View style={styles.grid}>
          <CrystalCard style={styles.photoCard}>
            <SmallLabel>PROFILE PICTURE</SmallLabel>
            <View style={styles.photoWrap}>
              {avatarUrl?<Image source={{uri:avatarUrl}} style={styles.photo}/>:<View style={styles.photoEmpty}><Text style={styles.photoLetter}>{name.trim().charAt(0).toUpperCase()||"N"}</Text></View>}
            </View>
            <Text style={styles.photoCaption}>A square image looks best. Only people in your workspace can view it.</Text>
            <Button label="Choose a picture" onPress={()=>void choosePhoto()} busy={saving}/>
          </CrystalCard>
          <CrystalCard style={styles.detailsCard}>
            <SmallLabel>PERSONAL DETAILS</SmallLabel>
            <Text style={styles.cardTitle}>Your profile</Text>
            <Field label="Full name" value={name} onChangeText={setName} placeholder="Your name" autoCapitalize="words" maxLength={120}/>
            <Field label="Account email" value={email} editable={false}/>
            <Button label="Save profile" onPress={()=>void saveName()} busy={saving}/>
            <Text style={styles.privacy}>Your profile picture is stored in a private bucket and shown to your workspace colleagues.</Text>
          </CrystalCard>
        </View>
      )}
    </CrystalPage>
  );
}

const styles=StyleSheet.create({
  grid:{alignItems:"flex-start",flexDirection:"row",flexWrap:"wrap",gap:15},
  photoCard:{alignItems:"center",maxWidth:340,minWidth:260,flex:1},
  detailsCard:{flex:2,minWidth:290,maxWidth:620},
  photoWrap:{alignItems:"center",justifyContent:"center",marginVertical:17},
  photo:{borderColor:"#e6def6",borderRadius:56,borderWidth:3,height:112,width:112},
  photoEmpty:{alignItems:"center",backgroundColor:"#f0eaff",borderColor:"#e6def6",borderRadius:56,borderWidth:3,height:112,justifyContent:"center",width:112},
  photoLetter:{color:"#7657d8",fontSize:36,fontWeight:"800"},
  photoCaption:{color:"#9c95a8",fontSize:9,lineHeight:15,marginBottom:13,maxWidth:250,textAlign:"center"},
  cardTitle:{color:"#382f49",fontSize:15,fontWeight:"800",marginBottom:14,marginTop:5},
  privacy:{color:"#aaa3b1",fontSize:8,lineHeight:13,marginTop:13},
});
