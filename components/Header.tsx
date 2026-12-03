import { getUser } from "@/lib/supabase/server";
import SiteHeader from "@/components/SiteHeader";

export default async function Header() {
  const {
    data: { user },
  } = await getUser();
  return (
    <SiteHeader
      name={
        user
          ? (user.user_metadata?.full_name as string | undefined) ||
            user.email ||
            "Student"
          : null
      }
    />
  );
}
