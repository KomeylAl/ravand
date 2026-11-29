import type { Metadata } from "next";
import { can, getMemberships, requireOrgContext } from "@/server/auth/context";
import { unreadNotificationCount } from "@/server/services/notifications";
import { AppShell } from "@/components/app/shell";
import { NAV_SECTIONS } from "@/lib/navigation";

export const metadata: Metadata = {
  title: { default: "روند", template: "%s · روند" },
};

// Authenticated layouts read cookies(); opt out of cache-component prerendering.
export const instant = false;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireOrgContext();
  const [memberships, unread] = await Promise.all([getMemberships(), unreadNotificationCount(ctx)]);

  const sections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.permission || can(ctx, item.permission)),
  })).filter((section) => section.items.length > 0);

  return (
    <AppShell
      user={{ name: ctx.user.name, email: ctx.user.email, avatarColor: ctx.user.avatarColor }}
      organization={{
        id: ctx.organization.id,
        name: ctx.organization.name,
        role: ctx.role,
        demo: ctx.organization.demo,
      }}
      memberships={memberships.map((membership) => ({
        organizationId: membership.organizationId,
        name: membership.name,
        role: membership.role,
        demo: membership.demo,
      }))}
      sections={sections}
      unread={unread}
      canCreateProject={can(ctx, "project.create")}
      canInvite={can(ctx, "member.invite")}
    >
      {children}
    </AppShell>
  );
}
