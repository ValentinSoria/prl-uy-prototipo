import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-ivory px-6 text-center">
      <div>
        <p className="font-display text-[22px] tracking-[0.18em]">POLO RALPH LAUREN</p>
        <h1 className="display-md mt-10">No encontramos esta página</h1>
        <Link href="/" className="btn btn-primary mt-8">Ir al inicio</Link>
      </div>
    </main>
  );
}
