import { Link } from "react-router-dom";
import Logo from "@/components/Logo";

const NotFound = () => (
  <div className="flex min-h-screen flex-col bg-paper text-ink">
    <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-6">
      <Logo />
    </header>
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 pb-24">
      <p className="font-mono text-xs text-ink-3">404</p>
      <h1 className="mt-3 font-serif text-5xl font-normal leading-[1.1] tracking-[-0.02em]">This page isn't here</h1>
      <p className="mt-4 max-w-md text-base leading-[1.6] text-ink-2">
        The link may be old or mistyped. The rest of Feedbite is one click away.
      </p>
      <Link
        to="/"
        className="mt-8 inline-flex h-10 w-fit items-center rounded-lg bg-ink px-4 text-sm font-medium text-sheet transition-colors hover:bg-ink/90"
      >
        Back to Feedbite
      </Link>
    </main>
  </div>
);

export default NotFound;
