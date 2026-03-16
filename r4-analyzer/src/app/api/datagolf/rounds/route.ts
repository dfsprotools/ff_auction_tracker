import { NextRequest, NextResponse } from 'next/server';
import { getRoundData } from '@/lib/datagolf';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const eventId = searchParams.get('event_id');
  const year = searchParams.get('year');

  if (!eventId || !year) {
    return NextResponse.json({ error: 'event_id and year are required' }, { status: 400 });
  }

  try {
    const data = await getRoundData(eventId, year);
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
