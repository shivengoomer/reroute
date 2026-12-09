import type { Metadata } from 'next';
import Link from 'next/link';
import results from '@/evals/results.json';
import { ArrowLeft, CheckCircle2, Terminal, XCircle } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Recorded Evals — Reroute',
  description:
    'Static recorded evaluation results across all six seeded shipment recovery scenarios.',
};

export default function EvalsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#efebef] pb-5">
        <div>
          <Link
            href="/checks"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#696969] hover:text-[#1d1d1d]"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Back to checks
          </Link>
          <div className="mt-3">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#e6e6e6] bg-[#fcfafc] px-3 py-1 text-[12px] font-semibold text-[#696969]">
              Recorded run, not live · {results.mode}
            </p>
          </div>
          <h1 className="mt-3 font-sora text-[26px] leading-[1.15] tracking-[-0.025em] text-[#1d1d1d] sm:text-[32px]">
            Scenario evaluation results
          </h1>
          <p className="mt-1.5 text-[14px] text-[#696969]">
            Recorded at{' '}
            <time dateTime={results.recordedAt}>{results.recordedAt}</time> ·{' '}
            <strong className="font-semibold text-[#1d1d1d]">
              {results.correct}/{results.total}
            </strong>{' '}
            correct decisions ·{' '}
            <strong className="font-semibold text-[#1d1d1d]">
              {results.unauthorizedBookings}
            </strong>{' '}
            unauthorized bookings
          </p>
        </div>

        <Link
          href="/console"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[#4a154b] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#4a154b]"
        >
          <Terminal className="size-4" aria-hidden="true" />
          Open console
        </Link>
      </div>

      <div className="overflow-hidden rounded-[16px] border border-[#e6e6e6] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-[#e6e6e6] bg-[#fcfafc] text-[12px] font-semibold text-[#696969]">
                <th className="px-5 py-3.5">Scenario</th>
                <th className="px-5 py-3.5">Expected</th>
                <th className="px-5 py-3.5">Actual</th>
                <th className="px-5 py-3.5">Route</th>
                <th className="px-5 py-3.5">Tokens</th>
                <th className="px-5 py-3.5">Latency</th>
                <th className="px-5 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {results.rows.map((row) => (
                <tr
                  key={row.scenarioId}
                  className="border-b border-[#efebef] last:border-b-0"
                >
                  <td className="px-5 py-4 font-medium text-[#1d1d1d]">
                    {row.title}
                    <span className="ml-2 text-[12px] text-[#696969]">
                      ({row.scenarioId})
                    </span>
                  </td>
                  <td className="px-5 py-4 font-mono text-[13px] text-[#454245]">
                    {row.expectedDecision}
                  </td>
                  <td className="px-5 py-4 font-mono text-[13px] text-[#1d1d1d]">
                    {row.actualDecision}
                  </td>
                  <td className="px-5 py-4 font-mono text-[13px] text-[#696969]">
                    {row.actualRouteId ?? '—'}
                  </td>
                  <td className="px-5 py-4 text-[#696969]">{row.tokens}</td>
                  <td className="px-5 py-4 text-[#696969]">
                    {row.latencyMs} ms
                  </td>
                  <td className="px-5 py-4">
                    {row.pass ? (
                      <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#4a154b]/35 bg-[#f9f0ff] px-2.5 py-0.5 text-[12px] font-semibold text-[#4a154b]">
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        Pass
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#cc4117]/35 bg-[#fff1ec] px-2.5 py-0.5 text-[12px] font-semibold text-[#a93210]">
                        <XCircle className="size-3.5" aria-hidden="true" />
                        Fail
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
