import { InfoPage, infoMetadata } from "@/components/content/InfoPage";

export const generateMetadata = () => infoMetadata("preguntas-frecuentes");

export default function Page() {
  return <InfoPage slug="preguntas-frecuentes" />;
}
