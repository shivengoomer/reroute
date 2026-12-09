export function ClosingAndFooter() {
  return (
    <>
      {/* Restrained Closing Band with dedicated truck arrival bay */}
      <section className="relative mx-auto max-w-[1408px] px-3 sm:px-4 pb-8">
        <div className="paper-band-frame px-5 pt-8 pb-12 sm:px-10 sm:pt-12 sm:pb-16">
          <div className="paper-band-fill" aria-hidden="true" />

          {/* Arrival pocket above the closing CTA panel */}
          <div
            aria-hidden="true"
            className="pointer-events-none relative mb-5 sm:mb-7 flex h-[124px] sm:h-[156px] w-full items-center justify-center"
          >
            <span className="absolute left-0 top-1 sm:left-2 sm:top-2 rounded-full border border-[#e5e5e5] bg-white/85 px-2.5 py-1 text-[11px] font-medium text-[#646567]">
              06 · Ready for your decision
            </span>
            <div data-route-waypoint="closing-dock" className="size-4" />
          </div>

          <div className="relative z-20 mx-auto max-w-[768px] rounded-[14px] border border-white/80 bg-white/85 px-6 py-10 text-center backdrop-blur-xs sm:px-10">
            <h2 className="font-sora text-[26px] sm:text-[34px] leading-[1.15] text-[#151515]">
              Inspect all six recovery scenarios in the workspace.
            </h2>
            <p className="mx-auto mt-3 max-w-[560px] text-[15px] sm:text-[16px] leading-[1.6] text-[#3a3b3c]">
              Compare arrival times and total costs, review a recommendation, and see where
              your approval fits into the process.
            </p>
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <a
                href="#workspace"
                className="cta-primary-pill inline-flex h-12 w-full sm:w-auto items-center justify-center px-6 text-[15px] font-semibold"
              >
                Jump to workspace
              </a>
              <a
                href="#story"
                className="inline-flex h-12 w-full sm:w-auto items-center justify-center rounded-full border border-[#dbdbdb] bg-white px-6 text-[15px] font-semibold text-[#151515] transition-colors hover:bg-[#f5f5f5]"
              >
                Back to route story
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Clean White Footer */}
      <footer className="relative z-20 border-t border-[#f0f0f0] bg-white pt-16 pb-12">
        <div className="mx-auto flex max-w-[1376px] flex-col gap-8 px-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-[360px]">
            <div className="flex items-center gap-2.5">
              <span className="flex size-7 items-center justify-center rounded-lg bg-[#151515]">
                <svg width="16" height="16" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                  <path
                    d="M6 22C11 22 11.5 10 17.5 10H24"
                    stroke="#ffffff"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M21 7L25 10L21 13"
                    stroke="#01d7e4"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="7" cy="22" r="2.4" fill="#eaa700" />
                </svg>
              </span>
              <span className="font-sora text-[16px] text-[#151515]">Reroute</span>
            </div>
            <p className="mt-3 text-[14px] leading-[1.6] text-[#646567]">
              A clearer view of delivery options, late penalties, and the next decision.
              Built to keep the final call with you.
            </p>
          </div>

          <nav aria-label="Footer navigation" className="grid grid-cols-2 gap-x-12 gap-y-2.5">
            <div>
              <div className="font-sora text-[14px] text-[#151515]">Sections</div>
              <ul className="mt-3 space-y-2 text-[14px] text-[#646567]">
                <li>
                  <a href="#top" className="hover:text-[#151515]">
                    Overview
                  </a>
                </li>
                <li>
                  <a href="#story" className="hover:text-[#151515]">
                    Route story
                  </a>
                </li>
                <li>
                  <a href="#policy" className="hover:text-[#151515]">
                    Recovery policy
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <div className="font-sora text-[14px] text-[#151515]">Operations</div>
              <ul className="mt-3 space-y-2 text-[14px] text-[#646567]">
                <li>
                  <a href="#workspace" className="hover:text-[#151515]">
                    Live workspace
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-[#151515]">
                    FAQ
                  </a>
                </li>
              </ul>
            </div>
          </nav>
        </div>

        <div className="mx-auto mt-10 max-w-[1376px] border-t border-[#f0f0f0] px-4 pt-6 text-[13px] text-[#646567]">
          Seeded carrier routes and simulated confirmations are for demonstration only; no live
          freight bookings occur.
        </div>
      </footer>
    </>
  );
}
