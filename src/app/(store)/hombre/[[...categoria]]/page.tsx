import { DepartmentPage, departmentMetadata } from "@/components/catalog/departmentPage";

export async function generateMetadata(props: PageProps<"/hombre/[[...categoria]]">) {
  const { categoria } = await props.params;
  return departmentMetadata("hombre", categoria);
}

export default async function Page(props: PageProps<"/hombre/[[...categoria]]">) {
  const [{ categoria }, sp] = await Promise.all([props.params, props.searchParams]);
  return <DepartmentPage dept="hombre" categoria={categoria} searchParams={sp} />;
}
