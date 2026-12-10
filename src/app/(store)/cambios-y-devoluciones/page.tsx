import { InfoPage, infoMetadata } from "@/components/content/InfoPage";

export const generateMetadata = () => infoMetadata("cambios-y-devoluciones");

export default function Page() {
  return <InfoPage slug="cambios-y-devoluciones" />;
}
