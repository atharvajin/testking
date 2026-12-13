import { diagnosticFailure, diagnosticRoute } from "@/lib/diagnostics";
// Do not log raw errors, query strings, request bodies, tokens or student IDs.
export async function onRequestError(error:unknown,request:{path:string;method:string},context:{routePath:string}) {
  console.error(JSON.stringify({event:'server_error',...diagnosticFailure(error),method:/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/.test(request.method)?request.method:'OTHER',route:diagnosticRoute(context?.routePath||request.path)}));
}
