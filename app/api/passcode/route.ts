/**
 * DEMO ONLY. This is a curtain, not a lock: the passcode is checked here, but the
 * admin pages themselves run in the browser and hold no secrets. Before real
 * launch, replace it with proper staff accounts (see "Before going live" in the README).
 */
export async function POST(request: Request) {
  const expected = process.env.ADMIN_PASSCODE;
  if (!expected)
    return Response.json(
      { error: "No passcode is set. Add ADMIN_PASSCODE to the .env values and restart." },
      { status: 500 },
    );
  const body: unknown = await request.json().catch(() => null);
  const given = typeof body === "object" && body !== null && "passcode" in body ? body.passcode : null;
  if (typeof given !== "string" || given.trim() !== expected)
    return Response.json({ error: "That passcode isn't right. Try again." }, { status: 401 });
  return Response.json({ ok: true });
}
