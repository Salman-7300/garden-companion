const message = "Die Netlify-Version speichert Gartendaten lokal im Browser. Nutze Export und Import für ein Backup.";

export async function GET() {
  return Response.json({ data: null, error: "local_storage_only", message }, { status: 501 });
}

export async function PUT() {
  return Response.json({ error: "local_storage_only", message }, { status: 501 });
}
