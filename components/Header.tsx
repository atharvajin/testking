import { createClient } from "@/lib/supabase/server";
import SiteHeader from "@/components/SiteHeader";

export default async function Header() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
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
