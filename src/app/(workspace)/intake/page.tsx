import { IntakeView } from '@/components/workspace/IntakeView';
export const metadata={title:'Shipment Intake — Reroute'};
export default async function IntakePage({searchParams}:{searchParams:Promise<{id?:string}>}){return <IntakeView initialId={(await searchParams).id} />;}
