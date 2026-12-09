import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

const FAQ_ITEMS = [
  {
    id: 'cents-math',
    question: 'How does Reroute compare costs?',
    answer:
      'Each alternative combines its booking charge with any expected late-delivery penalty. That total is compared with staying on the current route. The approved budget applies to the new booking charge.',
  },
  {
    id: 'mcp-boundary',
    question: 'Can Reroute book something without me?',
    answer:
      'No. Analysis can only read shipment details and compare options. A simulated booking requires your explicit approval of the exact route and price, followed by confirmation.',
  },
  {
    id: 'approval-tokens',
    question: 'What happens when I click Approve and then Confirm simulated booking?',
    answer:
      'Approval authorizes only the route and price you reviewed. Confirmation creates the simulated booking. If the quote changes or approval expires, you must review it again.',
  },
  {
    id: 'mock-carrier',
    question: 'Are the carrier quotes and booking confirmations real freight transactions?',
    answer:
      'No. All six scenarios and carrier quotes are sample data. Bookings are simulated, with no carrier contract or payment. When configured, analysis uses a real Groq model and MCP tools.',
  },
  {
    id: 'injection-handling',
    question: 'What if a carrier note contains unsafe instructions?',
    answer:
      'Carrier notes are outside information, not permission to act. The included unsafe-note scenario quarantines a known instruction to book immediately. Booking checks still apply on the server; this fixture is not a general-purpose attack detector.',
  },
] as const;

export function FaqSection() {
  return (
    <section id="faq" className="relative mx-auto max-w-[1376px] px-4 py-12 sm:py-20">
      <div className="relative z-20 mx-auto max-w-[768px] rounded-[18px] bg-white/95 px-1 sm:px-4 py-2">
        <div className="text-center">
          <div className="mb-4 inline-flex items-center gap-2">
            <span className="size-2 rounded-full bg-[#00bbcb]" aria-hidden="true" />
            <span className="font-inter-label text-[14px] text-[#151515]">
              Before you try it
            </span>
          </div>
          <h2 className="font-sora text-[30px] sm:text-[38px] leading-[1.1] tracking-[-0.02em] text-[#151515]">
            Common operational questions
          </h2>
        </div>

        <Accordion type="single" collapsible className="mt-10 border-t border-[#e5e5e5]">
          {FAQ_ITEMS.map((item) => (
            <AccordionItem
              key={item.id}
              value={item.id}
              className="border-b border-[#e5e5e5]"
            >
              <AccordionTrigger className="min-h-[56px] py-4 font-sora text-[16px] leading-[1.5] text-[#151515] hover:no-underline">
                {item.question}
              </AccordionTrigger>
              <AccordionContent className="text-[14px] leading-[1.625] text-[#646567]">
                {item.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>

      {/* Open side pocket beside FAQ on desktop; dedicated pocket below FAQ on mobile */}
      <div
        aria-hidden="true"
        className="pointer-events-none mt-8 flex h-[84px] items-center justify-end pr-[24%] lg:mt-0 lg:h-12 lg:w-12 lg:justify-center lg:pr-0 lg:absolute lg:left-[12%] lg:top-1/2 lg:-translate-y-1/2"
      >
        <div data-route-waypoint="faq-pocket" className="size-4" />
      </div>
    </section>
  );
}
