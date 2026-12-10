import { requireUser } from "@/lib/auth";
import { errorResponse,ServiceError } from "@/lib/http";
export async function GET(request:Request) {try {await requireUser(request);throw new ServiceError("Start a comparison from the verified case workspace.",410);}catch(error){return errorResponse(error);}}
