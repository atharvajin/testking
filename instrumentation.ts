// Records unhandled server errors in the platform runtime log so error spikes are
// visible next to the security audit trail. No request bodies or secrets are written.
export async function onRequestError(
  error: unknown,
  request: { path: string; method: string },
  context: { routePath: string },
) {
  const value = error as { name?: string; message?: string; digest?: string } | null;
  console.error(
    JSON.stringify({
      event: "server_error",
      name: value?.name ?? "Error",
      message: (value?.message ?? "").slice(0, 300),
      digest: value?.digest ?? null,
      method: request.method,
      path: request.path.slice(0, 200),
      route: (context?.routePath ?? "").slice(0, 200),
    }),
  );
}
