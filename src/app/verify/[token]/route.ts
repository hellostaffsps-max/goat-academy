import { getCredential, noStore } from "@/lib/certificate-registry";
import { certificateHTML } from "@/lib/certificate-public";
export const dynamic="force-dynamic";export const runtime="nodejs";
export async function GET(_req:Request,{params}:{params:Promise<{token:string}>}){
 const {token}=await params,result=await getCredential(token);
 const code=result.state==="found"?200:result.state==="missing"?404:503;
 return new Response(certificateHTML(result.state==="found"?result.row:null,code),{status:code,headers:{...noStore,"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'"}});
}
