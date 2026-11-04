import { LegalPage, legalMetadata } from "@/components/marketing/LegalPage";
import { LEGAL_DOCS } from "@/lib/data/legal";

export const metadata = legalMetadata(LEGAL_DOCS.terms);

export default function TermsPage() {
  return <LegalPage doc={LEGAL_DOCS.terms} />;
}
