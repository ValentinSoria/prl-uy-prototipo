import { InfoPage, infoMetadata } from "@/components/content/InfoPage";

export const generateMetadata = () => infoMetadata("terminos");

export default function Page() {
  return <InfoPage slug="terminos" />;
}
