import { pageMetadata } from "@/lib/seo";
export const metadata = pageMetadata(
  "استشارات المقاهي وتدريب فرق الباريستا في فلسطين",
  "خدمات Goat Journey مع وائل أرزيقات: تأسيس وتطوير المقاهي، تدريب الطاقم داخل المقهى وتطوير منيو القهوة في فلسطين.",
  "/services",
);
export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
