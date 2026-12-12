import * as Linking from "expo-linking";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Button, Choice, CrystalCard, CrystalPage, Field, LoadingLine, Notice, SmallLabel } from "@/components/app/CrystalUI";
import {
  createWorkspaceInvitation,
  getActiveOrganizationId,
  getCurrentUserOrganizations,
  getWorkspaceInvitations,
  getWorkspaceMembers,
  revokeWorkspaceInvitation,
  updateWorkspace,
  updateWorkspaceMemberJobTitle,
  type OrganizationSummary,
  type WorkspaceInvitationRecord,
  type WorkspaceMember,
} from "@/lib/organizations";
import { getSupabaseClient } from "@/lib/supabase";

type Role="admin"|"manager"|"staff";
const roles:Role[]=["staff","manager","admin"];
const canManage=(role:string)=>role==="owner"||role==="admin";

function makeInviteUrl(token:string){
  const configured=process.env.EXPO_PUBLIC_APP_URL?.trim().replace(/\/+$/,"");
  if(Platform.OS==="web"&&typeof window!=="undefined"){
    const base=configured||window.location.origin;
    return base+"/auth/accept-invitation?token="+encodeURIComponent(token);
  }
  return Linking.createURL("auth/accept-invitation",{queryParams:{token}});
}

function inviteStatus(item:WorkspaceInvitationRecord){
  if(item.acceptedAt)return "Accepted";
  if(item.revokedAt)return "Revoked";
  if(new Date(item.expiresAt).getTime()<Date.now())return "Expired";
  return "Pending";
}

export default function TeamScreen(){
  const router=useRouter();
  const [workspace,setWorkspace]=useState<OrganizationSummary|null>(null);
  const [members,setMembers]=useState<WorkspaceMember[]>([]);
  const [invitations,setInvitations]=useState<WorkspaceInvitationRecord[]>([]);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [email,setEmail]=useState("");
  const [title,setTitle]=useState("Team member");
  const [role,setRole]=useState<Role>("staff");
  const [memberLabel,setMemberLabel]=useState("team member");
  const [inviteUrl,setInviteUrl]=useState("");
  const [titleDrafts,setTitleDrafts]=useState<Record<string,string>>({});

  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const all=await getCurrentUserOrganizations();const activeId=await getActiveOrganizationId();
      const current=all.find(item=>item.id===activeId)??all[0];
      if(!current){router.replace("/onboarding/create-organization");return;}
      setWorkspace(current);setMemberLabel(current.memberLabel);
      const roster=await getWorkspaceMembers(current.id);
      const signed=await Promise.all(roster.map(async member=>{
        let avatarUrl=member.avatarUrl;
        if(avatarUrl&&!avatarUrl.startsWith("http")){
          const {data}=await getSupabaseClient().storage.from("avatars").createSignedUrl(avatarUrl,3600);
          avatarUrl=data?.signedUrl??null;
        }
        return {...member,avatarUrl};
      }));
      setMembers(signed);
      setTitleDrafts(Object.fromEntries(signed.map(member=>[member.userId,member.jobTitle])));
      if(canManage(current.role))setInvitations(await getWorkspaceInvitations(current.id));
      else setInvitations([]);
    }catch(caught){setError(caught instanceof Error?caught.message:"Couldn't load team information.");}
    finally{setLoading(false);}
  },[router]);
  useFocusEffect(useCallback(()=>{void load();},[load]));

  async function invite(){
    setError("");setNotice("");setInviteUrl("");
    if(!workspace)return;
    if(!email.trim()){setError("Enter the worker's email address.");return;}
    if(title.trim().length<2){setError("Add a job title such as Cashier or Store Manager.");return;}
    if(role==="admin"&&workspace.role!=="owner"){setError("Only the workspace owner can invite an administrator.");return;}
    const recipient=email.trim();
    setSaving(true);
    try{
      const created=await createWorkspaceInvitation({workspaceId:workspace.id,email,role,jobTitle:title});
      const url=makeInviteUrl(created.token);
      setInviteUrl(url);
      const localPreview = Platform.OS === "web" && (url.includes("localhost") || url.includes("127.0.0.1"));
      setNotice(localPreview ? "Invitation is ready, but this preview link points to your device. Set EXPO_PUBLIC_APP_URL to your published app address before sending it to someone elsewhere." : "Invitation link created. Your email app will open with the invitation ready to send.");
      setEmail("");
      await load();
      const subject=encodeURIComponent("You're invited to join "+workspace.name+" on Nexora One");
      const body=encodeURIComponent(
        "Hello,\n\nYou have been invited to join "+workspace.name+" as "+title.trim()+".\n\nAccept your invitation using this link:\n"+url+
        "\n\nSign in or create a Nexora One account with this same email address, then open the link to join the workspace."
      );
      try{await Linking.openURL("mailto:"+encodeURIComponent(recipient)+"?subject="+subject+"&body="+body);}
      catch{setNotice("Invitation link created. Select and copy the link below, then send it from your email app.");}
    }catch(caught){setError(caught instanceof Error?caught.message:"Couldn't create this invitation.");}
    finally{setSaving(false);}
  }

  async function saveLabel(){
    if(!workspace)return;
    setError("");setNotice("");setSaving(true);
    try{
      await updateWorkspace(workspace.id,{memberLabel});
      setNotice("Workspace people label updated.");
      await load();
    }catch(caught){setError(caught instanceof Error?caught.message:"Couldn't update this label.");}
    finally{setSaving(false);}
  }

  async function saveTitle(member:WorkspaceMember){
    if(!workspace)return;
    setError("");setNotice("");setSaving(true);
    try{
      await updateWorkspaceMemberJobTitle(workspace.id,member.userId,titleDrafts[member.userId]??member.jobTitle);
      setNotice("Job title updated. Access permissions are unchanged.");
      await load();
    }catch(caught){setError(caught instanceof Error?caught.message:"Couldn't update this job title.");}
    finally{setSaving(false);}
  }

  async function revoke(item:WorkspaceInvitationRecord){
    if(!workspace)return;
    setError("");setNotice("");setSaving(true);
    try{await revokeWorkspaceInvitation(item.id);setNotice("Invitation revoked.");await load();}
    catch(caught){setError(caught instanceof Error?caught.message:"Couldn't revoke this invitation.");}
    finally{setSaving(false);}
  }

  const manager=canManage(workspace?.role??"");
  return(
    <CrystalPage eyebrow="TEAM & ACCESS" title={"Your "+(workspace?.memberLabel??"team")} description="Invite people by email, give each person a job title, and keep access permissions clear." actionLabel="Profile" onAction={()=>router.push("/profile")}>
      {error?<Notice>{error}</Notice>:null}
      {notice?<Notice tone="success">{notice}</Notice>:null}
      <View style={styles.grid}>
        {manager?(
          <View style={styles.leftColumn}>
            <CrystalCard>
              <SmallLabel>INVITE SOMEONE</SmallLabel>
              <Text style={styles.cardTitle}>Add a teammate</Text>
              <Text style={styles.copy}>An invitation is tied to the email address you enter. The recipient must sign in with that same address.</Text>
              <Field label="Work email" value={email} onChangeText={setEmail} placeholder="person@business.com" autoCapitalize="none" keyboardType="email-address" maxLength={254}/>
              <Field label="Job title" value={title} onChangeText={setTitle} placeholder="Cashier, Store Manager, Accountant…" autoCapitalize="words" maxLength={80}/>
              <SmallLabel>ACCESS LEVEL</SmallLabel>
              <View style={styles.choices}>{roles.filter(item=>item!=="admin"||workspace?.role==="owner").map(item=><Choice key={item} label={item.toUpperCase()} active={role===item} onPress={()=>setRole(item)}/>)}</View>
              <Text style={styles.permissionHint}>Job title is a display name. Access level controls what this person can do.</Text>
              <Button label="Create email invitation" onPress={()=>void invite()} busy={saving}/>
              {inviteUrl?(
                <View style={styles.linkBox}>
                  <Text style={styles.linkLabel}>INVITATION LINK</Text>
                  <TextInput value={inviteUrl} editable={false} selectTextOnFocus style={styles.linkText}/>
                </View>
              ):null}
            </CrystalCard>
            <CrystalCard>
              <SmallLabel>YOUR WORKSPACE LANGUAGE</SmallLabel>
              <Text style={styles.cardTitle}>What do you call your people?</Text>
              <Text style={styles.copy}>This label appears in the dashboard. Each person keeps their own job title.</Text>
              <View style={styles.labelRow}><Field label="People label" value={memberLabel} onChangeText={setMemberLabel} placeholder="team member" maxLength={40}/><Button label="Save" onPress={()=>void saveLabel()} busy={saving}/></View>
            </CrystalCard>
          </View>
        ):null}
        <View style={styles.rightColumn}>
          <CrystalCard>
            <View style={styles.cardHeader}><View><SmallLabel>WORKSPACE MEMBERS</SmallLabel><Text style={styles.cardTitle}>{members.length} {workspace?.memberLabel??"people"}</Text></View><Text style={styles.count}>{workspace?.role.toUpperCase()}</Text></View>
            {loading?<LoadingLine label="Loading members…"/>:members.map(member=>(
              <View key={member.userId} style={styles.memberRow}>
                {member.avatarUrl?<Image source={{uri:member.avatarUrl}} style={styles.avatarPhoto}/>:<View style={styles.avatar}><Text style={styles.avatarText}>{(member.fullName||"N").trim().charAt(0).toUpperCase()}</Text></View>}
                <View style={styles.memberCopy}><Text style={styles.memberName}>{member.fullName||"Nexora member"}</Text><Text style={styles.memberMeta}>{member.role.toUpperCase()} · Joined {new Date(member.joinedAt).toLocaleDateString(undefined,{month:"short",year:"numeric"})}</Text></View>
                {manager?(
                  <View style={styles.titleEdit}>
                    <TextInput value={titleDrafts[member.userId]??member.jobTitle} onChangeText={value=>setTitleDrafts(current=>({...current,[member.userId]:value}))} style={styles.titleInput} accessibilityLabel={"Job title for "+(member.fullName||"member")}/>
                    <Pressable onPress={()=>void saveTitle(member)} style={styles.saveTitle}><Text style={styles.saveTitleText}>Save</Text></Pressable>
                  </View>
                ):<Text style={styles.jobTitle}>{member.jobTitle}</Text>}
              </View>
            ))}
          </CrystalCard>
          {manager?(
            <CrystalCard>
              <View style={styles.cardHeader}><View><SmallLabel>INVITATION STATUS</SmallLabel><Text style={styles.cardTitle}>Recent invitations</Text></View></View>
              {loading?<LoadingLine label="Loading invitations…"/>:invitations.length?invitations.slice(0,8).map(item=>(
                <View key={item.id} style={styles.inviteRow}>
                  <View style={styles.inviteCopy}><Text numberOfLines={1} style={styles.memberName}>{item.email}</Text><Text style={styles.memberMeta}>{item.jobTitle} · {item.role.toUpperCase()}</Text></View>
                  <Text style={[styles.status,inviteStatus(item)==="Accepted"&&styles.statusAccepted]}>{inviteStatus(item).toUpperCase()}</Text>
                  {inviteStatus(item)==="Pending"?<Pressable onPress={()=>void revoke(item)}><Text style={styles.revoke}>Revoke</Text></Pressable>:null}
                </View>
              )):<Text style={styles.empty}>No invitations yet.</Text>}
            </CrystalCard>
          ):null}
        </View>
      </View>
    </CrystalPage>
  );
}

const styles=StyleSheet.create({
  grid:{alignItems:"flex-start",flexDirection:"row",flexWrap:"wrap",gap:15},
  leftColumn:{flex:1,minWidth:290,maxWidth:440,gap:14},
  rightColumn:{flex:2,minWidth:320,gap:14},
  cardTitle:{color:"#382f49",fontSize:15,fontWeight:"800",marginTop:5},
  copy:{color:"#9992a6",fontSize:9,lineHeight:15,marginBottom:14,marginTop:5},
  choices:{flexDirection:"row",gap:6,marginBottom:8,marginTop:7},
  permissionHint:{color:"#a7a0af",fontSize:8,lineHeight:13,marginBottom:12},
  linkBox:{backgroundColor:"#faf9fd",borderColor:"#eeeaf5",borderRadius:9,borderWidth:1,marginTop:12,padding:10},
  linkLabel:{color:"#aaa2b4",fontSize:7,fontWeight:"800",letterSpacing:1},
  linkText:{color:"#6e58a1",fontSize:9,marginTop:6, minHeight:32},
  labelRow:{alignItems:"flex-end",flexDirection:"row",gap:9},
  cardHeader:{alignItems:"center",flexDirection:"row",justifyContent:"space-between",marginBottom:9},
  count:{backgroundColor:"#f1edfb",borderRadius:8,color:"#7657d8",fontSize:8,fontWeight:"800",overflow:"hidden",paddingHorizontal:8,paddingVertical:6},
  memberRow:{alignItems:"center",borderBottomColor:"#f0edf5",borderBottomWidth:1,flexDirection:"row",gap:10,minHeight:65,paddingVertical:8},
  avatar:{alignItems:"center",backgroundColor:"#f0eaff",borderRadius:20,height:38,justifyContent:"center",width:38},
  avatarText:{color:"#7657d8",fontSize:12,fontWeight:"800"},
  avatarPhoto:{backgroundColor:"#f0eaff",borderRadius:20,height:38,width:38},
  memberCopy:{flex:1,minWidth:100},
  memberName:{color:"#494156",fontSize:10,fontWeight:"800"},
  memberMeta:{color:"#a6a0af",fontSize:8,marginTop:4},
  jobTitle:{backgroundColor:"#f7f4fc",borderRadius:7,color:"#807493",fontSize:8,fontWeight:"700",overflow:"hidden",paddingHorizontal:7,paddingVertical:5},
  titleEdit:{alignItems:"center",flexDirection:"row",gap:4,maxWidth:220},
  titleInput:{backgroundColor:"#fbfaff",borderColor:"#eeeaf5",borderRadius:7,borderWidth:1,color:"#665b7b",fontSize:8,minHeight:31,paddingHorizontal:7,width:120},
  saveTitle:{backgroundColor:"#f0eaff",borderRadius:7,paddingHorizontal:7,paddingVertical:8},
  saveTitleText:{color:"#7358c2",fontSize:7,fontWeight:"800"},
  inviteRow:{alignItems:"center",borderBottomColor:"#f1edf5",borderBottomWidth:1,flexDirection:"row",gap:10,minHeight:48},
  inviteCopy:{flex:1,minWidth:0},
  status:{color:"#9b86c8",fontSize:7,fontWeight:"800",letterSpacing:.5},
  statusAccepted:{color:"#5eaa8a"},
  revoke:{color:"#b66e82",fontSize:8,fontWeight:"800"},
  empty:{color:"#a39cad",fontSize:9,paddingVertical:18},
});
