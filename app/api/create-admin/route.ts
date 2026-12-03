import { createClient } from "@supabase/supabase-js";

export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data, error } = await supabase.auth.signUp({
    email: "anmolahuja51@gmail.com",
    password: "12345678",
    options: {
      data: { full_name: "Anmol Ahuja" },
    },
  });

  if (error) {
    return Response.json({ error: error.message, errorDetails: error }, { status: 500 });
  }

  if (data.user) {
    const { error: profileError } = await supabase
      .from("profiles")
      .update({ is_admin: true })
      .eq("id", data.user.id);

    if (profileError) {
      return Response.json({ error: profileError.message }, { status: 500 });
    }

    return Response.json({ success: true, user: data.user });
  }

  return Response.json({ error: "Unknown error" }, { status: 500 });
}
