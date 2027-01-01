import { registryClient, tokenPattern, noStore } from "@/lib/certificate-registry";
export const dynamic="force-dynamic";export const runtime="nodejs";
export async function GET(_req:Request,{params}:{params:Promise<{token:string}>}){
 const {token}=await params;const db=registryClient();
 if(!tokenPattern.test(token)||!db)return new Response("Not available",{status:404,headers:noStore});
 const {data,error}=await db.from("gja_certificate_registry").select("number,pdf_base64").eq("token",token).eq("status","valid").eq("downloadable",true).maybeSingle();
 if(error||!data?.pdf_base64)return new Response("Not available",{status:404,headers:noStore});
 const bytes=Buffer.from(data.pdf_base64,"base64");
 return new Response(new Uint8Array(bytes),{headers:{...noStore,"Content-Type":"application/pdf","Content-Disposition":'attachment; filename="'+data.number+'.pdf"'}});
}
