import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
export const metadata: Metadata={title:"التحقق من الشهادات",robots:{index:false,follow:false}};
export default async function VerifyPage({searchParams}:{searchParams:Promise<{token?:string}>}){
 const {token}=await searchParams;const clean=String(token||"").trim().replace(/^GJA:/i,"");
 if(/^[a-f0-9]{32}$/.test(clean))redirect("/verify/"+clean);
 return <main className="mx-auto max-w-xl px-5 py-16"><div className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-9"><p className="text-sm font-semibold text-accent">GOAT JOURNEY ACADEMY</p><h1 className="mt-3 text-3xl font-bold">التحقق من الشهادات</h1><p className="mt-3 text-muted-foreground">امسح رمز QR المطبوع على الشهادة لفتح سجلها، أو ألصق رمز التحقق الخاص بها. الرقم المتسلسل وحده لا يكشف بيانات المتدرب.</p><form className="mt-6 space-y-3" method="get"><label htmlFor="token" className="font-semibold">رمز التحقق</label><input id="token" name="token" dir="ltr" className="w-full rounded-xl border bg-background px-4 py-3" required placeholder="32-character verification token"/><button className="w-full rounded-xl bg-accent py-3 font-semibold text-accent-foreground">تحقق</button>{token?<p className="text-sm text-destructive">رمز التحقق غير صحيح.</p>:null}</form><Link className="mt-5 block text-accent underline" href="/honor-roll">زيارة لوحة الشرف</Link></div></main>
}
