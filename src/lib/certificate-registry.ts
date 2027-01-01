import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createHash, timingSafeEqual } from "node:crypto";
export const VERIFY_ORIGIN = "https://www.goatjourney.online";
export const tokenPattern = /^[a-f0-9]{32}$/;
export const noStore = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
} as const;
export type Credential = {
  token: string; number: string; name: string; hours: number; issued_date: string;
  status: "valid" | "review" | "revoked"; honor: boolean; downloadable: boolean; updated_at: string; revision: number;
};
export function registryClient() {
  // Intentionally distinct variables; never fall back to a Lab or ordinary site credential.
  const url = process.env.GJA_CERT_REGISTRY_URL;
  const secret = process.env.GJA_CERT_REGISTRY_SECRET;
  if (process.env.GJA_CERT_PUBLISH_ENABLED !== "1" || !url || !secret) return null;
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => fetch(input,{...init,cache:"no-store"}) } });
}
export function authorized(req: Request) {
  const actual=req.headers.get("Authorization") || "";
  if(!actual.startsWith("Bearer "))return false;
  const hash=(v:string)=>createHash("sha256").update(v).digest();
  const digest=process.env.GJA_CERT_OWNER_TOKEN_SHA256;
  // Production can store only a one-way SHA-256 digest of a high-entropy owner token.
  // If present but malformed, fail closed rather than falling back to another key.
  if(digest!==undefined){
    if(!/^[a-f0-9]{64}$/.test(digest))return false;
    return timingSafeEqual(Buffer.from(digest,"hex"),hash(actual.slice(7)));
  }
  const token=process.env.GJA_CERT_OWNER_TOKEN;
  if(!token||token.length<32)return false;
  return timingSafeEqual(hash(token),hash(actual.slice(7)));
}
export function cors(req: Request) {
  const origin=req.headers.get("Origin");
  const allowed=!origin || origin==="https://appassets.androidplatform.net" || (process.env.NODE_ENV==="development" && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin));
  return {allowed, headers:{...noStore,...(origin&&allowed?{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"Authorization, Content-Type","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Vary":"Origin"}:{})}};
}
const fields="token,number,name,hours,issued_date,status,honor,downloadable,updated_at,revision";
export async function getCredential(token:string) {
  if(!tokenPattern.test(token))return {state:"missing" as const};
  const db=registryClient();if(!db)return {state:"unavailable" as const};
  const {data,error}=await db.from("gja_certificate_registry").select(fields).eq("token",token).maybeSingle();
  if(error)return {state:"unavailable" as const};
  if(!data)return {state:"missing" as const};
  return {state:"found" as const,row:data as Credential};
}
export async function getHonor(search:string,page:number) {
  const db=registryClient();if(!db)return {available:false,rows:[] as Credential[],total:0};
  let q=db.from("gja_certificate_registry").select("token,number,name,hours,issued_date,status,honor,downloadable,updated_at,revision",{count:"exact"}).eq("honor",true).eq("status","valid");
  if(search){q=/^GJA-/i.test(search)?q.ilike("number",search+"%"):q.ilike("name","%"+search+"%")}
  const {data,error,count}=await q.order("issued_date",{ascending:false}).order("number",{ascending:false}).range((page-1)*24,page*24-1);
  return {available:!error,rows:(data??[]) as Credential[],total:count??0}
}
export type Publication = {token:string;number:string;name:string;hours:number;date:string;status:Credential["status"];honor:boolean;downloadable:boolean;pdf:string|null;expectedRevision:number};
export function validatePublication(value:unknown):Publication|null{
  if(!value||typeof value!=="object"||Array.isArray(value))return null;
  const v=value as Record<string,unknown>;
  const {token,number,name,hours,date,status,honor,downloadable,expectedRevision}=v;
  if(typeof token!=="string"||!tokenPattern.test(token)||typeof number!=="string"||!/^GJA-\d{3,9}$/.test(number)||Number(number.slice(4))<17||number!=="GJA-"+String(Number(number.slice(4))).padStart(3,"0")||typeof name!=="string"||!/^[A-Za-zÀ-ÿ .'-]{2,70}$/.test(name.trim())||!/[A-Za-zÀ-ÿ]/.test(name)||typeof hours!=="number"||!Number.isFinite(hours)||hours<=0||hours>10000||typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date+"T00:00:00Z").toISOString().slice(0,10)!==date||!(status==="valid"||status==="review"||status==="revoked")||typeof honor!=="boolean"||typeof downloadable!=="boolean"||typeof expectedRevision!=="number"||!Number.isSafeInteger(expectedRevision)||expectedRevision<0||expectedRevision>2147483646)return null;
  let pdf:string|null=null;
  if(downloadable){
    if(typeof v.pdf!=="string"||v.pdf.length>1400000||!/^[A-Za-z0-9+/]+={0,2}$/.test(v.pdf)||!Buffer.from(v.pdf,"base64").subarray(0,5).equals(Buffer.from("%PDF-")))return null;
    pdf=v.pdf;
  }
  return {token,number,name:name.trim(),hours,date,status,honor,downloadable,pdf,expectedRevision};
}
