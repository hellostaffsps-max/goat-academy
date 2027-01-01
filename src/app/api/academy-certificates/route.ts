import { authorized, cors, registryClient, validatePublication, VERIFY_ORIGIN } from "@/lib/certificate-registry";
export const runtime="nodejs";export const dynamic="force-dynamic";
function response(req:Request,body:unknown,status=200){return Response.json(body,{status,headers:cors(req).headers});}
export async function OPTIONS(req:Request){const {allowed,headers}=cors(req);return new Response(null,{status:allowed?204:403,headers});}
export async function GET(req:Request){
 if(!cors(req).allowed)return response(req,{error:"origin"},403);
 if(!authorized(req))return response(req,{error:"unauthorized"},401);
 const db=registryClient();if(!db)return response(req,{error:"not_configured"},503);
 const {error}=await db.from("gja_certificate_registry").select("token",{head:true,count:"exact"}).limit(1);
 return error?response(req,{error:"registry_unavailable"},503):response(req,{ready:true,verifyBase:VERIFY_ORIGIN+"/verify/",honorRoll:VERIFY_ORIGIN+"/honor-roll"});
}
export async function POST(req:Request){
 if(!cors(req).allowed)return response(req,{error:"origin"},403);
 if(!authorized(req))return response(req,{error:"unauthorized"},401);
 const db=registryClient();if(!db)return response(req,{error:"not_configured"},503);
 const len=Number(req.headers.get("content-length")||0);if(len>1500000)return response(req,{error:"too_large"},413);
 let v;try{const reader=req.body?.getReader();if(!reader)return response(req,{error:"invalid"},400);let length=0;const chunks:Uint8Array[]=[];for(;;){const r=await reader.read();if(r.done)break;length+=r.value.length;if(length>1500000){await reader.cancel();return response(req,{error:"too_large"},413)}chunks.push(r.value)}v=validatePublication(JSON.parse(Buffer.concat(chunks).toString("utf8")));}catch{return response(req,{error:"invalid"},400)}
 if(!v)return response(req,{error:"invalid_record"},400);
 const {expectedRevision,...payload}=v;
 const {data,error}=await db.rpc("gja_publish_certificate",{payload,expected_revision:expectedRevision});
 if(error)return response(req,{error:"registry_unavailable"},503);
 if(data?.error)return response(req,{error:data.error,revision:data.revision},409);
 return response(req,data);
}
