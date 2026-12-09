import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-[640px] flex-col items-start justify-center px-6 py-20">
      <p className="text-[13px] font-semibold text-[#646567]">404</p>
      <h1 className="mt-2 font-sora text-[36px] leading-[1.1] tracking-[-0.03em] text-[#151515]">
        Page not found.
      </h1>
      <p className="mt-3 text-[15px] leading-[1.6] text-[#646567]">
        The route you requested does not exist. Return to the shipment recovery
        dashboard or open the recovery console.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/dashboard"
          className="inline-flex h-11 items-center rounded-full bg-[#151515] px-6 text-[14px] font-semibold text-white hover:bg-black"
        >
          Back to dashboard
        </Link>
        <Link
          href="/console"
          className="inline-flex h-11 items-center rounded-full border border-[#dbdbdb] bg-white px-6 text-[14px] font-medium text-[#151515] hover:bg-[#f5f5f5]"
        >
          Recovery console
        </Link>
      </div>
    </main>
  );
}
