import { LegalPage, legalMetadata } from "@/components/marketing/LegalPage";
import { LEGAL_DOCS } from "@/lib/data/legal";

export const metadata = legalMetadata(LEGAL_DOCS.notice);

export default function NoticeOfPrivacyPracticesPage() {
  return <LegalPage doc={LEGAL_DOCS.notice} />;
}
