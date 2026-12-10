import { DepartmentPage, departmentMetadata } from "@/components/catalog/departmentPage";

export async function generateMetadata(props: PageProps<"/mujer/[[...categoria]]">) {
  const { categoria } = await props.params;
  return departmentMetadata("mujer", categoria);
}

export default async function Page(props: PageProps<"/mujer/[[...categoria]]">) {
  const [{ categoria }, sp] = await Promise.all([props.params, props.searchParams]);
  return <DepartmentPage dept="mujer" categoria={categoria} searchParams={sp} />;
}
