import { PageHeading } from "@owalter/ui/components/Bits";
import { MODULES, ModuleGrid } from "@/components/Modules";

/**
 * Everything the public site shows that the practice edits itself (plan
 * §7.1). Changes reach the site within moments, with no developer or
 * redeploy (§7.3).
 */
export default function WebsitePage() {
  return (
    <>
      <PageHeading
        title="Website"
        subtitle="What the public site shows, edited here. Changes reach the website within moments, with no developer needed."
      />
      <ModuleGrid modules={MODULES.filter((m) => m.website)} />
    </>
  );
}
