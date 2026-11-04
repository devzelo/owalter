import { LegalPage, legalMetadata } from "@/components/marketing/LegalPage";
import { LEGAL_DOCS } from "@/lib/data/legal";

export const metadata = legalMetadata(LEGAL_DOCS.privacy);

export default function PrivacyPage() {
  return <LegalPage doc={LEGAL_DOCS.privacy} />;
}
