import { NextResponse } from 'next/server';
import { getEventList } from '@/lib/datagolf';

export async function GET() {
  try {
    const events = await getEventList();
    return NextResponse.json(events);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
