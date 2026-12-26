import { Fragment } from "react";
import { isIosCapacitor } from "@/utils/capacitor";

// Carrd publishes both documents on one page. These IDs target their headings.
const documents = [
  { label: "Privacy Policy", href: "https://jotrea.carrd.co/#text03" },
  { label: "Terms of Service", href: "https://jotrea.carrd.co/#text05" },
];
const iosDocuments = [
  ...documents,
  { label: "Apple EULA", href: "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" },
];

export function LegalLinks({ className, separated = false }: { className: string; separated?: boolean }) {
  const links = isIosCapacitor() ? iosDocuments : documents;
  return links.map(({ label, href }, index) => (
    <Fragment key={href}>
      {separated && index > 0 && <span aria-hidden="true">·</span>}
      <a className={className} href={href} target="_blank" rel="noopener noreferrer">
        {label}
      </a>
    </Fragment>
  ));
}
