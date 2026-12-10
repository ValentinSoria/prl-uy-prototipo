import { InfoPage, infoMetadata } from "@/components/content/InfoPage";

export const generateMetadata = () => infoMetadata("envios-y-retiros");

export default function Page() {
  return <InfoPage slug="envios-y-retiros" />;
}
