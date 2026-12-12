import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Button, CrystalPage, Notice } from "@/components/app/CrystalUI";
import { acceptWorkspaceInvitation, clearPendingWorkspaceInvitation, getCurrentUser, savePendingWorkspaceInvitation } from "@/lib/workspaces";

export default function AcceptInvitationScreen(){
  const params=useLocalSearchParams<{token?:string}>();
  const token=Array.isArray(params.token)?params.token[0]:params.token;
  const router=useRouter();
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState("");
  const [needsSignIn,setNeedsSignIn]=useState(false);

  useEffect(()=>{
    let active=true;
    async function accept(){
      if(!token){setError("This invitation link is missing its secure token.");setBusy(false);return;}
      try{
        await savePendingWorkspaceInvitation(token);
        try{await getCurrentUser();}
        catch{
          if(active){setNeedsSignIn(true);setBusy(false);}
          return;
        }
        await acceptWorkspaceInvitation(token);
        await clearPendingWorkspaceInvitation();
        if(active)router.replace("/dashboard");
      }catch(caught){
        if(active)setError(caught instanceof Error?caught.message:"We couldn't accept this invitation.");
      }finally{if(active)setBusy(false);}
    }
    void accept();
    return()=>{active=false;};
  },[token,router]);

  function goToSignIn(){
    if(!token)return;
    router.push({pathname:"/auth/sign-in" as any,params:{inviteToken:token}} as any);
  }

  return(
    <CrystalPage eyebrow="WORKSPACE INVITATION" title={needsSignIn?"Sign in to join":"Accept invitation"} description="Join your team workspace with the email address that received this invitation.">
      <View style={styles.card}>
        {busy?<View style={styles.busy}><ActivityIndicator color="#7657d8"/><Text style={styles.copy}>Checking your invitation…</Text></View>:null}
        {error?<Notice>{error}</Notice>:null}
        {needsSignIn?(
          <>
            <Text style={styles.copy}>Sign in with the invited email address. If you need an account, create one with that same address, confirm it, then open this invitation again.</Text>
            <View style={styles.actions}><Button label="Sign in" onPress={goToSignIn}/><Button label="Create account" secondary onPress={()=>router.push("/auth/sign-up")}/></View>
          </>
        ):null}
        {!busy&&!error&&!needsSignIn?<Text style={styles.copy}>Opening the workspace…</Text>:null}
      </View>
    </CrystalPage>
  );
}
const styles=StyleSheet.create({
  card:{backgroundColor:"rgba(255,255,255,.92)",borderColor:"#ebe6f3",borderRadius:18,borderWidth:1,maxWidth:560,padding:22,shadowColor:"#7563a0",shadowOpacity:.06,shadowRadius:18},
  busy:{alignItems:"center",flexDirection:"row",gap:10},
  copy:{color:"#90899e",fontSize:11,lineHeight:18,marginTop:8},
  actions:{flexDirection:"row",flexWrap:"wrap",gap:9,marginTop:16},
});
