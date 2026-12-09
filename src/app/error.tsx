'use client';

import Link from 'next/link';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-[640px] flex-col items-start justify-center px-6 py-20">
      <p className="text-[13px] font-semibold text-[#8e0b29]">
        Application error
      </p>
      <h1 className="mt-2 font-sora text-[34px] leading-[1.12] tracking-[-0.03em] text-[#151515]">
        Something went wrong.
      </h1>
      <p className="mt-3 text-[15px] leading-[1.6] text-[#646567]">
        {error.message || 'An unexpected error interrupted this page.'}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-11 items-center rounded-full bg-[#151515] px-6 text-[14px] font-semibold text-white hover:bg-black"
        >
          Try again
        </button>
        <Link
          href="/dashboard"
          className="inline-flex h-11 items-center rounded-full border border-[#dbdbdb] bg-white px-6 text-[14px] font-medium text-[#151515] hover:bg-[#f5f5f5]"
        >
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}
