import { InfoPage, infoMetadata } from "@/components/content/InfoPage";

export const generateMetadata = () => infoMetadata("privacidad");

export default function Page() {
  return <InfoPage slug="privacidad" />;
}
