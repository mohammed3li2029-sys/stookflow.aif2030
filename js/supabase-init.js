/* ============================================================================
   StockFlow — Supabase Bootstrap (Auth + Database)
   ============================================================================
   This module:
     - Initializes Supabase only if js/supabase-config.js has been filled in.
     - Exposes a small, safe API on window.StockFlowBackend that the rest
       of the app (js/app.js) uses. If Supabase isn't configured, every
       method degrades gracefully so the app keeps working in demo mode.
     - Provides generic table helpers (loadCollection / syncCollection)
       used to back the Inventory and Warehouses modules with real,
       persistent data (see supabase-schema.sql for the table definitions).
   ============================================================================ */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cfg = window.STOCKFLOW_SUPABASE_CONFIG || {};
const isConfigured = !!(cfg.url && cfg.anonKey &&
  !String(cfg.url).includes("REPLACE_ME") && !String(cfg.anonKey).includes("REPLACE_ME"));

let supabase = null;
/* A collection is only safe to write after it has been read successfully in
   this browser session. This prevents a transient read/RLS failure from
   letting a partial in-memory list overwrite real server records. */
const successfullyLoadedTables = new Set();

if (isConfigured) {
  try {
    supabase = createClient(cfg.url, cfg.anonKey);
  } catch (err) {
    console.error("[StockFlow] Supabase failed to initialize:", err);
  }
} else {
  console.info("[StockFlow] js/supabase-config.js not found or incomplete — running in demo mode (local sample data only).");
}

const enabled = !!supabase;

/** Sign in with email + password. Rejects if Supabase isn't configured. */
async function signInWithEmail(email, password) {
  if (!supabase) throw new Error("supabase-not-configured");
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

async function signOutUser() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

function onAuthChange(cb) {
  if (!supabase) return () => {};
  const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => cb(session));
  return () => sub.subscription.unsubscribe();
}

/** Returns the current session (if the browser already has a valid,
    non-expired Supabase login), or null if there isn't one / not configured. */
async function getSession() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) { console.error('[StockFlow] getSession failed:', error); return null; }
  return data.session || null;
}

function safeKey(raw) {
  return String(raw).trim();
}

/** Load every row from a table as a plain array of the original item objects.
 *  Returns an array (possibly empty) whenever the table was read successfully —
 *  an empty table is a valid, authoritative result (the user deleted
 *  everything), so callers should clear their local data. It only returns
 *  `null` when the backend is unavailable or the read failed, which tells the
 *  caller to keep whatever demo/local data it already has. */
async function loadCollection(table) {
  if (!supabase) return null; // backend off -> null = "keep demo data"
  try {
    const { data, error } = await supabase.from(table).select("data");
    if (error) throw error;
    successfullyLoadedTables.add(table);
    return (data || []).map(row => row.data);
  } catch (err) {
    console.error(`[StockFlow] Failed to load Supabase table "${table}":`, err);
    return null;
  }
}

async function loadSystemActivityLogs() {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('system_activity_logs')
      .select('id, occurred_at, actor_name, actor_email, section, operation, entity_table, entity_id, entity_name, before_data, after_data')
      .order('occurred_at', { ascending: false })
      .limit(1000);
    if (error) throw error;
    return data || [];
  } catch (err) {
    console.error('[StockFlow] Failed to load system activity logs:', err);
    return null;
  }
}

/**
 * Upsert the current collection contents. Deliberately does not remove rows
 * that are absent from the browser array: a browser cache, a partial load or
 * an interrupted edit must never be able to erase unrelated live records.
 * Deletion is handled only by deleteRows(), which is called for an explicit
 * user deletion detected by the array wrapper in app.js.
 */
const _timers = {};
const _pendingSyncs = {};
async function _doSyncTable(table, items, idField) {
  const rows = items.map((item, i) => ({
    id: safeKey(item[idField] ?? i),
    data: item
  }));
  // Guard against duplicate ids within the same batch (Postgres
  // rejects an upsert where two rows in one command share an id).
  // If a duplicate slips through, keep the last occurrence, which
  // reflects the most recent state of that item.
  const deduped = Array.from(
    rows.reduce((map, row) => map.set(row.id, row), new Map()).values()
  );
  if (!deduped.length) return;
  try {
    const { error: upsertErr } = await supabase.from(table).upsert(deduped);
    if (upsertErr) throw upsertErr;
  } catch (err) {
    console.error(`[StockFlow] Failed to upsert Supabase table "${table}":`, err);
  }
}
function syncCollection(table, items, idField) {
  if (!supabase) return; // demo mode: nothing to sync
  if (!successfullyLoadedTables.has(table)) {
    console.warn(`[StockFlow] Blocked unsafe sync for "${table}" because its current server data was not loaded successfully.`);
    return;
  }
  clearTimeout(_timers[table]);
  _pendingSyncs[table] = () => _doSyncTable(table, items, idField);
  _timers[table] = setTimeout(() => {
    delete _timers[table];
    const run = _pendingSyncs[table];
    delete _pendingSyncs[table];
    if (run) run();
  }, 500);
}

/** Delete only the exact IDs removed by a user action. This is intentionally
 * separate from syncCollection() so a stale or incomplete local list can
 * never be interpreted as an instruction to delete server data. */
async function _doDeleteRows(table, ids) {
  const safeIds = [...new Set((ids || []).map(safeKey).filter(Boolean))];
  if (!safeIds.length) return;
  try {
    const { error } = await supabase.from(table).delete().in('id', safeIds);
    if (error) throw error;
  } catch (err) {
    console.error(`[StockFlow] Failed to delete selected rows from Supabase table "${table}":`, err);
  }
}
function deleteRows(table, ids) {
  if (!supabase || !successfullyLoadedTables.has(table)) {
    console.warn(`[StockFlow] Blocked unsafe delete for "${table}" because its current server data was not loaded successfully.`);
    return;
  }
  _doDeleteRows(table, ids);
}

/**
 * Single-row upsert (no pruning of other rows). Used for per-item edits
 * (e.g. one project's phases) where rewriting the whole collection on
 * every keystroke is wasteful and — on a busy/free-tier Supabase — can
 * blow past the server's statement timeout (57014). A transient timeout
 * is retried once after a short delay; the localStorage safety net in
 * app.js covers the worst case regardless.
 */
async function _doSyncOne(table, row) {
  try {
    const { error } = await supabase.from(table).upsert(row);
    if (error) throw error;
  } catch (err) {
    console.error(`[StockFlow] Failed to write one row to Supabase table "${table}":`, err);
    setTimeout(async () => {
      try {
        const { error } = await supabase.from(table).upsert(row);
        if (error) throw error;
      } catch (err2) {
        console.error(`[StockFlow] Retry failed for Supabase table "${table}":`, err2);
      }
    }, 2500);
  }
}
function syncRow(table, item, idField) {
  if (!supabase) return; // demo mode: nothing to sync
  if (!successfullyLoadedTables.has(table)) {
    console.warn(`[StockFlow] Blocked unsafe row sync for "${table}" because its current server data was not loaded successfully.`);
    return;
  }
  const id = safeKey(item && item[idField] !== undefined ? item[idField] : '');
  if (!id) return; // nothing identifiable to write
  // Row writes get their own timer slot ("table#row"). Sharing the slot with
  // syncCollection() meant a queued single-row write and a queued full-array
  // write cancelled each other, so the last one scheduled silently dropped
  // the other's change — a deleted record could survive on the server that way.
  const key = table + '#row';
  clearTimeout(_timers[key]);
  const row = { id, data: item };
  _pendingSyncs[key] = () => _doSyncOne(table, row);
  _timers[key] = setTimeout(() => {
    delete _timers[key];
    const run = _pendingSyncs[key];
    delete _pendingSyncs[key];
    if (run) run();
  }, 500);
}

/* Update the signed-in person's existing directory row directly. This avoids
 * relying on the JSON row id (whose letter casing can differ from an email)
 * and returns a real success/failure result for profile-photo saving. */
async function updateOwnUserProfile(item) {
  if (!supabase) return { ok: true, data: item };
  const email = String(item && item.email || '').trim();
  if (!email) return { ok: false, error: new Error('Missing profile email') };
  const { data, error } = await supabase
    .from('users')
    .update({ data: item })
    .eq('data->>email', email)
    .select('data')
    .maybeSingle();
  if (error) {
    console.error('[StockFlow] Failed to save own profile:', error);
    return { ok: false, error };
  }
  if (!data) return { ok: false, error: new Error('Profile row was not found') };
  return { ok: true, data: data.data };
}

/** Confirm a committed attachment update without rewriting other quote fields. */
async function saveQuoteAttachments(quoteId, attachments) {
  if (!supabase || !successfullyLoadedTables.has("quotations")) {
    throw new Error("Quotation data has not loaded");
  }
  const {data, error} = await supabase.rpc("save_quote_attachments", {
    quote_id:safeKey(quoteId), attachments
  });
  if (error) throw error;
  if (!data) throw new Error("Quotation attachment was not saved");
  return data;
}
/** Save one notice's attachments and preserve concurrent edits to its data. */
async function saveDeliveryNoticeAttachments(noticeId, attachments) {
  if (!supabase || !successfullyLoadedTables.has('delivery_notices')) {
    throw new Error('Delivery notices have not loaded');
  }
  if (!Array.isArray(attachments)) throw new Error('Invalid attachments');
  const id=safeKey(noticeId);
  for(let attempt=0;attempt<3;attempt++){
    const {data:row,error:readError}=await supabase.from('delivery_notices').select('data').eq('id',id).maybeSingle();
    if(readError)throw readError;
    if(!row)throw new Error('Delivery notice unavailable or access denied');
    const next={...row.data,attachments};
    const {data:saved,error}=await supabase.from('delivery_notices')
      .update({data:next}).eq('id',id).eq('data',JSON.stringify(row.data)).select('data').maybeSingle();
    if(error)throw error;
    if(saved)return saved.data;
  }
  throw new Error('Delivery notice changed while saving. Please try again.');
}
/** Run every pending debounced write immediately. Called when the page is
    being hidden/unloaded so a refresh or navigation that happens inside
    the debounce window doesn't silently drop the last edit. */
function flushPendingSyncs() {
  Object.keys(_timers).forEach(table => {
    clearTimeout(_timers[table]);
    delete _timers[table];
    const run = _pendingSyncs[table];
    delete _pendingSyncs[table];
    if (run) { try { run(); } catch (err) { console.error('[StockFlow] Failed to flush sync:', err); } }
  });
}
window.addEventListener('pagehide', flushPendingSyncs);
window.addEventListener('beforeunload', flushPendingSyncs);

/**
 * Subscribe to realtime changes (insert/update/delete) on a table.
 * Calls `onChange` with no arguments whenever anything changes — callers
 * are expected to just re-fetch that table's current state (simpler and
 * safer than trying to patch individual rows from the change payload).
 * Returns an unsubscribe function; safe to call even if not configured
 * (returns a no-op unsubscribe in that case).
 */
function subscribeToTable(table, onChange) {
  if (!supabase) return () => {};
  const channel = supabase
    .channel(`stockflow-${table}-changes`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table },
      payload => onChange(payload)
    )
    .subscribe();
  return () => { try { supabase.removeChannel(channel); } catch (e) {} };
}

const STORAGE_BUCKET = "stockflow-files";

async function driveRequest(body, onProgress) {
  const session = await getSession();
  if (!session?.access_token) throw new Error("Sign in required");
  const headers = {Authorization:"Bearer "+session.access_token, apikey:cfg.anonKey};
  if (!(body instanceof FormData)) headers["Content-Type"] = "application/json";
  if(body instanceof FormData && onProgress){
    return new Promise((resolve,reject)=>{
      const xhr=new XMLHttpRequest();
      xhr.open("POST",cfg.url+"/functions/v1/drive-files");
      Object.entries(headers).forEach(([key,value])=>xhr.setRequestHeader(key,value));
      xhr.upload.onprogress=event=>onProgress({
        phase:"uploading", fraction:event.lengthComputable ? event.loaded/event.total : null
      });
      xhr.upload.onload=()=>onProgress({phase:"saving"});
      xhr.onload=()=>{
        if(xhr.status>=200 && xhr.status<300){
          resolve(new Response(xhr.responseText,{status:xhr.status,headers:{"Content-Type":"application/json"}}));
        }else reject(new Error("Drive upload failed"));
      };
      xhr.onerror=()=>reject(new Error("Drive upload failed"));
      xhr.onabort=()=>reject(new Error("Drive upload interrupted"));
      xhr.send(body);
    });
  }
  const response = await fetch(cfg.url+"/functions/v1/drive-files", {
    method:"POST", headers,
    body:body instanceof FormData ? body : JSON.stringify(body)
  });
  if (!response.ok) {
    const result = await response.json().catch(()=>({}));
    throw new Error(result.error || "Drive operation failed");
  }
  return response;
}

function driveFileId(url) {
  try {
    const parsed = new URL(url);
    const endpoint = new URL(cfg.url+"/functions/v1/drive-files");
    return parsed.origin===endpoint.origin && parsed.pathname===endpoint.pathname
      ? parsed.searchParams.get("file") : null;
  } catch { return null; }
}

const driveBlobs = new Map();
async function driveFileBlob(url) {
  const id = driveFileId(url);
  if (!id) throw new Error("Invalid Drive file");
  if (!driveBlobs.has(id)) {
    const pending = driveRequest({action:"read",id})
      .then(response=>response.blob())
      .then(blob=>({url:URL.createObjectURL(blob),type:blob.type}));
    driveBlobs.set(id,pending);
    pending.catch(()=>driveBlobs.delete(id));
  }
  return driveBlobs.get(id);
}

function releaseDriveBlobs() {
  driveBlobs.forEach(promise=>promise.then(file=>URL.revokeObjectURL(file.url)).catch(()=>{}));
  driveBlobs.clear();
}

async function getAttachmentBlob(url) {
  const resolved=driveFileId(url) ? (await driveFileBlob(url)).url : url;
  const response=await fetch(resolved);
  if(!response.ok) throw new Error("Unable to read attachment");
  return response.blob();
}
if (supabase) supabase.auth.onAuthStateChange(()=>releaseDriveBlobs());

// Images and download links keep stable, private references in saved records.
// Their bytes are fetched with the current user's session only when displayed.
const driveImages = new WeakMap();
function loadDriveImages(root) {
  const images = root instanceof HTMLImageElement ? [root] : root.querySelectorAll?.("img") || [];
  for (const image of images) {
    const url=image.getAttribute("src");
    if (!driveFileId(url) || driveImages.get(image)===url) continue;
    driveImages.set(image,url);
    const placeholder="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";
    image.src=placeholder;
    driveFileBlob(url).then(file=>{
      if(image.getAttribute("src")===placeholder && driveImages.get(image)===url) image.src=file.url;
    }).catch(()=>{ image.alt="تعذر تحميل الصورة / Unable to load image"; });
  }
}
const driveObserver = new MutationObserver(records=>{
  for (const record of records) {
    if(record.type==="attributes") loadDriveImages(record.target);
    else record.addedNodes.forEach(node=>{ if(node instanceof Element) loadDriveImages(node); });
  }
});
driveObserver.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["src"]});
loadDriveImages(document.body);

document.addEventListener("click",async event=>{
  const link=event.target.closest?.("a");
  if(!link || !driveFileId(link.href)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const preview=!link.hasAttribute("download");
  const popup=preview ? window.open("about:blank","_blank") : null;
  if(popup) popup.opener=null;
  try {
    const file=await driveFileBlob(link.href);
    const previewable=/^(application\/pdf|image\/(png|jpeg|gif|webp|bmp|avif))$/i.test(file.type);
    if(popup && previewable) popup.location.replace(file.url);
    else {
      popup?.close();
      const download=document.createElement("a");
      download.href=file.url;
      download.download=link.getAttribute("download")||link.textContent.trim()||"file";
      download.click();
    }
  } catch {
    popup?.close();
    window.alert("تعذر فتح الملف. تحقق من صلاحية القسم والاتصال.\nUnable to open file. Check section access and connection.");
  }
},true);

/**
 * Upload a File (from an <input type="file">) to Supabase Storage under
 * `folder/` (e.g. "inventory", "profile", "quotes", "projects"), using a
 * collision-proof filename. Returns the public URL on success, or null
 * if Supabase isn't configured (caller should fall back to demo/local
 * behavior in that case).
 */
async function uploadFile(folder, file, onProgress) {
  if (!supabase) return null;
  onProgress?.({phase:"preparing"});
  const statusResponse = await driveRequest({action:"status"});
  const driveStatus = await statusResponse.json();
  if (driveStatus.connected) {
    const form = new FormData();
    form.append("folder", folder);
    form.append("file", file);
    const response = await driveRequest(form,onProgress);
    return response.json();
  }
  const safeName = String(file.name || "file").replace(/[^\w.\-]+/g, "_");
  onProgress?.({phase:"saving"});
  const path = `${folder}/${Date.now()}_${Math.random().toString(36).slice(2,8)}_${safeName}`;
  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false
  });
  if (error) {
    console.error(`[StockFlow] File upload failed (${folder}):`, error);
    throw error;
  }
  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path };
}

/** Delete a previously-uploaded file by its storage path (not its public URL). */
async function deleteFile(path) {
  if (!supabase || !path) return;
  try {
    await supabase.storage.from(STORAGE_BUCKET).remove([path]);
  } catch (err) {
    console.error("[StockFlow] File delete failed:", err);
  }
}

/** True if a string looks like base64 image/file data (old format) rather
    than a Storage URL (new format) — used to keep old records displaying
    correctly without forcing a one-time migration. */
function isLegacyDataUrl(value) {
  return typeof value === "string" && value.startsWith("data:");
}

window.StockFlowBackend = {
  enabled,
  signInWithEmail,
  signOutUser,
  onAuthChange,
  getSession,
  loadCollection,
  loadSystemActivityLogs,
  syncCollection,
  deleteRows,
  syncRow,
  updateOwnUserProfile,
  saveQuoteAttachments,
  saveDeliveryNoticeAttachments,
  uploadFile,
  getAttachmentBlob,
  deleteFile,
  isLegacyDataUrl,
  subscribeToTable
};

// Let the rest of the app know the backend is ready to use (or confirmed demo-only).
window.dispatchEvent(new CustomEvent("stockflow-backend-ready", { detail: { enabled } }));
