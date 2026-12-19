import { createClient } from "npm:@supabase/supabase-js@2.49.8";

const base = Deno.env.get("SUPABASE_URL")!;
const secret = Deno.env.get("GOOGLE_DRIVE_CLIENT_SECRET")!;
const db = createClient(base, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false }
});
const cors = {
  "Access-Control-Allow-Origin": "https://mohammed3li2029-sys.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store"
};
const folderSections: Record<string,string> = {
  quotes:"sales", projects:"projects", "project-payments":"projects", inventory:"inventory",
  signatures:"users", profiles:"profiles", "delivery-notices":"documents"
};
function reply(data: unknown, status=200) {
  return new Response(JSON.stringify(data), {status, headers:{...cors, "Content-Type":"application/json"}});
}
async function actor(token: string) {
  const {data, error} = await db.auth.getUser(token);
  if(error || !data.user?.email) throw new Error("unauthorized");
  const email = data.user.email.toLowerCase();
  const emailPattern = email.replace(/[%_]/g, "\\$&");
  const {data: root, error: rootError} = await db.from("root_admins").select("email").ilike("email",emailPattern).maybeSingle();
  if(rootError) throw rootError;
  const {data: staff, error: staffError} = await db.from("users").select("data").ilike("id",emailPattern).maybeSingle();
  if(staffError) throw staffError;
  if(!root && !staff) throw new Error("forbidden");
  return {email, root:!!root, staff:staff?.data || {}};
}
function permitted(user: Awaited<ReturnType<typeof actor>>, section: string, write=false) {
  if(user.root) return true;
  if(section==="profiles") return true;
  const permissions = user.staff.permissions || [];
  if(section==="users" && !write) return permissions.includes("purchasing") || permissions.includes("users");
  return permissions.includes(section);
}
async function driveToken() {
  const {data, error} = await db.from("drive_connection").select("refresh_token_encrypted").eq("id","factory").single();
  if(error || !data) throw new Error("drive_not_connected");
  const encrypted = Uint8Array.from(atob(data.refresh_token_encrypted),c=>c.charCodeAt(0));
  const keyData = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret));
  const key = await crypto.subtle.importKey("raw",keyData,"AES-GCM",false,["decrypt"]);
  const raw = await crypto.subtle.decrypt({name:"AES-GCM",iv:encrypted.slice(0,12)},key,encrypted.slice(12));
  const response = await fetch("https://oauth2.googleapis.com/token",{
    method:"POST", body:new URLSearchParams({
      client_id:Deno.env.get("GOOGLE_DRIVE_CLIENT_ID")!, client_secret:secret,
      refresh_token:new TextDecoder().decode(raw), grant_type:"refresh_token"
    })
  });
  const result=await response.json();
  if(!response.ok || !result.access_token) throw new Error("drive_reconnect_required");
  return result.access_token as string;
}
async function folder(token: string, key: string, name: string, parent?: string) {
  const query = "trashed=false and mimeType='application/vnd.google-apps.folder' and appProperties has { key='stockflowFolder' and value='"+key+"' }";
  const search = new URL("https://www.googleapis.com/drive/v3/files");
  search.search = new URLSearchParams({q:query, fields:"files(id)",pageSize:"1"}).toString();
  const headers={Authorization:"Bearer "+token};
  const result=await fetch(search,{headers});
  if(!result.ok) throw new Error("drive_folder_failed");
  const found=await result.json();
  if(found.files?.length) return found.files[0].id;
  const created=await fetch("https://www.googleapis.com/drive/v3/files",{
    method:"POST",headers:{...headers,"Content-Type":"application/json"},
    body:JSON.stringify({name,mimeType:"application/vnd.google-apps.folder",appProperties:{stockflowFolder:key},...(parent?{parents:[parent]}:{})})
  });
  if(!created.ok) throw new Error("drive_folder_failed");
  return (await created.json()).id;
}
Deno.serve(async req=>{
  if(req.method==="OPTIONS") return new Response(null,{headers:cors});
  if(req.method!=="POST") return reply({error:"unauthorized"},401);
  try {
    const user=await actor((req.headers.get("Authorization")||"").replace(/^Bearer /i,""));
    const type=req.headers.get("Content-Type")||"";
    if(type.startsWith("multipart/form-data")) {
      const form=await req.formData();
      const file=form.get("file");
      const path=String(form.get("folder")||"");
      const category=path.split("/")[0];
      const section=folderSections[category];
      if(!(file instanceof File) || !section) return reply({error:"invalid_upload"},400);
      if(file.size>50*1024*1024) return reply({error:"file_exceeds_50mb"},413);
      if(!permitted(user,section,true)) return reply({error:"forbidden"},403);
      if(category==="profiles" && !user.root && path!=="profiles/"+user.email.replace(/[^a-z0-9._-]/g,"_")) {
        return reply({error:"forbidden"},403);
      }
      const token=await driveToken();
      const root=await folder(token,"factory","ملفات المصنع - StockFlow");
      const sectionFolder=await folder(token,category,category,root);
      const metadata=JSON.stringify({
        name:file.name, mimeType:file.type||"application/octet-stream", parents:[sectionFolder],
        appProperties:{stockflowSection:section,stockflowOwner:user.email}
      });
      const boundary="stockflow_"+crypto.randomUUID();
      const multipart=new Blob([
        "--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n",
        metadata,
        "\r\n--"+boundary+"\r\nContent-Type: application/octet-stream\r\n\r\n",
        file,
        "\r\n--"+boundary+"--"
      ],{type:"multipart/related; boundary="+boundary});
      const uploaded=await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",{
        method:"POST",headers:{Authorization:"Bearer "+token},body:multipart
      });
      if(!uploaded.ok) return reply({error:"drive_upload_failed"},502);
      const driveFile=await uploaded.json();
      const {error}=await db.from("drive_files").insert({
        id:driveFile.id,section,owner_email:user.email,name:file.name,mime:file.type||"application/octet-stream",size:file.size
      });
      if(error) {
        // A failed metadata save must not leave an inaccessible orphan file.
        await fetch("https://www.googleapis.com/drive/v3/files/"+driveFile.id,{
          method:"PATCH",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
          body:JSON.stringify({trashed:true})
        });
        throw error;
      }
      return reply({url:base+"/functions/v1/drive-files?file="+driveFile.id,path:"drive/"+driveFile.id});
    }
    const body=await req.json();
    if(body.action==="status") {
      const {data,error}=await db.from("drive_connection").select("id").eq("id","factory").maybeSingle();
      if(error) throw error;
      return reply({connected:!!data});
    }
    const {data:file,error}=await db.from("drive_files").select("*").eq("id",String(body.id||"")).maybeSingle();
    if(error) throw error;
    if(!file) return reply({error:"file_not_found"},404);
    if(!permitted(user,file.section)) return reply({error:"forbidden"},403);
    if(body.action!=="read") return reply({error:"unknown_action"},400);
    const token=await driveToken();
    const response=await fetch("https://www.googleapis.com/drive/v3/files/"+file.id+"?alt=media",{
      headers:{Authorization:"Bearer "+token}
    });
    if(!response.ok) return reply({error:"drive_read_failed"},502);
    return new Response(response.body,{headers:{
      ...cors,"Content-Type":file.mime,
      "Content-Disposition":"inline; filename*=UTF-8''"+encodeURIComponent(file.name),
      "X-Content-Type-Options":"nosniff"
    }});
  } catch(error) {
    const message=error instanceof Error?error.message:"";
    if(message==="unauthorized") return reply({error:message},401);
    if(message==="forbidden") return reply({error:message},403);
    if(message.startsWith("drive_")) return reply({error:message},503);
    return reply({error:"drive_operation_failed"},500);
  }
});

