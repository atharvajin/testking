import { createClient } from "@/lib/supabase/server";

export default async function CreateAdminPage() {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({
    email: "anmolahuja51@gmail.com",
    password: "12345678",
    options: {
      data: { full_name: "Anmol Ahuja" },
    },
  });

  if (error) {
    return <div style={{ padding: 20, color: "red" }}>Error creating user: {error.message}</div>;
  }

  if (data.user) {
    const { error: profileError } = await supabase
      .from("profiles")
      .update({ is_admin: true })
      .eq("id", data.user.id);

    if (profileError) {
      return <div style={{ padding: 20, color: "red" }}>Error setting admin: {profileError.message}</div>;
    }

    return <div style={{ padding: 20, color: "green" }}>
      <h1>Admin user created successfully!</h1>
      <p>Email: anmolahuja51@gmail.com</p>
      <p>Password: 12345678</p>
      <p>Role: Admin</p>
      <p><a href="/login">Go to login</a></p>
    </div>;
  }

  return <div style={{ padding: 20, color: "red" }}>Unknown error</div>;
}
