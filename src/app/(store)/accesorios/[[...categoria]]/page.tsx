import { DepartmentPage, departmentMetadata } from "@/components/catalog/departmentPage";

export async function generateMetadata(props: PageProps<"/accesorios/[[...categoria]]">) {
  const { categoria } = await props.params;
  return departmentMetadata("accesorios", categoria);
}

export default async function Page(props: PageProps<"/accesorios/[[...categoria]]">) {
  const [{ categoria }, sp] = await Promise.all([props.params, props.searchParams]);
  return <DepartmentPage dept="accesorios" categoria={categoria} searchParams={sp} />;
}
