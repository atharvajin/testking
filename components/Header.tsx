import { getProfile, getUser } from "@/lib/supabase/server";
import SiteHeader from "@/components/SiteHeader";
import { isGuest } from "@/lib/guest-access";

export default async function Header() {
  const {
    data: { user },
  } = await getUser();
  let isAdmin = false;
  if (user) {
    const { data: profile } = await getProfile(user.id);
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
      guest={isGuest(user)}
    />
  );
}
