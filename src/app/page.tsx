import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-12 sm:py-20">
      <p className="text-sm tracking-widest text-lime">ATHLONIQ · PROTOTYPE</p>
      <h1 className="mt-4 text-4xl sm:text-5xl font-bold leading-tight">
        Train with experts.
        <br />
        <span className="text-lime">Improve with intelligence.</span>
      </h1>
      <p className="mt-6 max-w-2xl text-lg text-neutral-300">
        Live online coaching, with computer vision supporting the coach. The AI assists the
        coach. It does not replace one, and it is not medical advice.
      </p>
      <div className="mt-8 flex gap-4">
        <Link href="/squat" className="block w-full rounded-lg bg-lime px-6 py-4 text-center sm:w-auto font-semibold text-black hover:opacity-90">
          Try the live squat demo
        </Link>
      </div>
      <p className="mt-16 text-sm text-neutral-500">
        Demo sport: powerlifting squat, side-on camera. All analysis runs in your browser. No video is uploaded or stored.
      </p>
    </main>
  );
}
