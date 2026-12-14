import { AppShell } from "@/components/AppShell";
import { NavbarAvatarServer } from "@/components/NavbarAvatarServer";
import { StoryBank } from "@/components/stories/StoryBank";
import { themeFromParam } from "@/types/story";

export const metadata = { title: "Story bank" };

export default async function StoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { theme } = await searchParams;
  return (
    <AppShell activeLabel="stories" navSlot={<NavbarAvatarServer />}>
      <StoryBank initialTheme={themeFromParam(theme)} />
    </AppShell>
  );
}
