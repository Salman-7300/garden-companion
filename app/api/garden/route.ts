const message =
  "Die Netlify-Version speichert Gartendaten lokal im Browser. Nutze Export und Import für ein Backup.";
const headers = { "cache-control": "no-store" };

export async function GET() {
  return Response.json(
    { data: null, error: "local_storage_only", message },
    { status: 501, headers },
  );
}

export async function PUT() {
  return Response.json(
    { error: "local_storage_only", message },
    { status: 501, headers },
  );
}
