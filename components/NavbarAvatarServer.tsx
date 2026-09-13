import { createClient } from "@/lib/supabase/server";
import { NavbarAvatar } from "@/components/NavbarAvatar";

export async function NavbarAvatarServer() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return <NavbarAvatar email={user?.email ?? ""} />;
}
