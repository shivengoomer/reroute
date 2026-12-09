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
    <section id="faq" className="mx-auto max-w-[1440px] px-4 py-16 md:px-12 md:py-24">
      <div className="mx-auto max-w-[768px]">
        <div className="text-center">
          <div className="mb-3 inline-flex items-center gap-2">
            <span className="size-2 rounded-full bg-[#00bbcb]" aria-hidden="true" />
            <span className="font-inter-label text-[13px] text-[#646567]">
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
    </section>
  );
}
