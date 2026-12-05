import { createClient, getUser } from "@/lib/supabase/server";
import SiteHeader from "@/components/SiteHeader";

export default async function Header() {
  const {
    data: { user },
  } = await getUser();
  let isAdmin = false;
  if (user) {
    const supabase = await createClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_admin")
      .eq("id", user.id)
      .maybeSingle();
    isAdmin = profile?.is_admin === true;
  }
  return (
    <SiteHeader
      name={
        user
          ? (user.user_metadata?.full_name as string | undefined) ||
            user.email ||
            "Student"
          : null
      }
      isAdmin={isAdmin}
    />
  );
}
