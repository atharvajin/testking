import { getUser } from "@/lib/supabase/server";
import SiteHeader from "@/components/SiteHeader";
import { isGuest } from "@/lib/guest-access";

export default async function Header() {
  const {
    data: { user, profile },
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
      isAdmin={profile?.is_admin === true}
      guest={isGuest(user)}
    />
  );
}
